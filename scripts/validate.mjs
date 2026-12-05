#!/usr/bin/env node
// Checks the repo before a release or a directory submission: the marketplace, the plugin manifest, the connector,
// the icon, the listing README, skill and command frontmatter, the tool names the wording uses, Perplexity's limits
// for a plugin package, the root copies Perplexity imports from the repo's own address, the Gemini CLI extension
// manifest at the root, the Antigravity plugin, and no em or en dashes (or the HTML entities that render as them) in
// any text file.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './is-main.mjs';
import { MCP_SERVER_KEY, MCP_URL, TOOLS } from './tools.mjs';

const SKIPPED_DIRS = new Set(['.git', 'node_modules']);
// Built from character codes and parts, so this file never holds the characters or entities it looks for.
const DASHES = [
  [String.fromCharCode(0x2014), 'em dash (U+2014)'],
  [String.fromCharCode(0x2013), 'en dash (U+2013)'],
];
const AMP = '&';
const DASH_ENTITIES = [
  [new RegExp(`${AMP}mdash;|${AMP}#8212;|${AMP}#x2014;`, 'i'), 'em dash entity'],
  [new RegExp(`${AMP}ndash;|${AMP}#8211;|${AMP}#x2013;`, 'i'), 'en dash entity'],
];
// Claude apps accept 200 characters in a skill description.
const MAX_SKILL_DESCRIPTION = 200;
// The Claude directory's limits for a listing.
const MIN_README_WORDS = 40;
const ICON_MIN = 512;
const ICON_MAX = 2048;
const ICON_MAX_BYTES = 2 * 1024 * 1024;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
// Perplexity's limits for a plugin package. Its help center gives 20 MB uncompressed, read here as the smaller 20,000,000 bytes.
const PERPLEXITY_MAX_DESCRIPTION = 1024;
const PERPLEXITY_MAX_SKILLS = 32;
const PERPLEXITY_MAX_FILES = 1000;
const PERPLEXITY_MAX_BYTES = 20 * 1000 * 1000;
// Antigravity's plugin schema and its Marketplace's rules: the fields the schema allows, the description length it
// recommends, how many prompts it shows, and the logo's types and smallest size.
const ANTIGRAVITY_FIELDS = new Set([
  '$schema', 'name', 'displayName', 'description', 'version', 'disabled', 'logo', 'suggestedPrompts', 'skills',
  'author', 'homepage', 'repository', 'license', 'keywords', 'extensions',
]);
const ANTIGRAVITY_DESCRIPTION_MIN = 120;
const ANTIGRAVITY_DESCRIPTION_MAX = 160;
const ANTIGRAVITY_MAX_PROMPTS = 3;
const ANTIGRAVITY_LOGO_MIN = 128;
const LOGO_TYPES = ['svg', 'png', 'jpg', 'jpeg', 'webp'];
// A tool name in backticks: lower case words joined by underscores, with or without a connector prefix that ends in "__".
const TOOL_MENTION = /`(?:[A-Za-z0-9_-]+__)?([a-z]+(?:_[a-z]+)+)`/g;

const rel = (rootDir, path) => relative(rootDir, path).split(sep).join('/');
const splitLines = (text) => text.split(/\r?\n/);
const isText = (value) => typeof value === 'string' && value.trim().length > 0;

function isHttps(value) {
  if (typeof value !== 'string') return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name)) walk(join(dir, entry.name), out);
    } else if (entry.isFile()) {
      out.push(join(dir, entry.name));
    }
  }
  return out;
}

/** A file's text, or null for a binary file. */
function readText(path) {
  const buffer = readFileSync(path);
  return buffer.includes(0) ? null : buffer.toString('utf8');
}

/** A PNG's width and height from its IHDR chunk, or null when the bytes are not a PNG. */
function pngSize(bytes) {
  if (bytes.length < 24 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE) || bytes.toString('latin1', 12, 16) !== 'IHDR') return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

/**
 * Reports another app's manifest whose version differs from the plugin's, so one bump updates every app. Skipped when
 * the plugin's manifest cannot be read, which checkManifest reports.
 */
function checkVersionFollows(rootDir, plugin, manifest, problem) {
  const source = join(plugin.dir, '.claude-plugin/plugin.json');
  let version;
  try {
    version = JSON.parse(readFileSync(source, 'utf8'))?.version;
  } catch {
    return;
  }
  if (manifest.version !== version) problem(`version must equal the version in ${rel(rootDir, source)}`);
}

/** A JSON object read from a file, or null after reporting why it could not be read. */
function readJson(rootDir, file, problems) {
  const path = join(rootDir, file);
  if (!existsSync(path)) {
    problems.push({ file, line: 0, message: 'file is missing' });
    return null;
  }
  try {
    const value = JSON.parse(readFileSync(path, 'utf8'));
    if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('not an object');
    return value;
  } catch {
    problems.push({ file, line: 1, message: 'not a valid JSON object' });
    return null;
  }
}

/** A Markdown file's frontmatter fields, each with its value, whether it was quoted, and its line. Null when there is none. */
function frontmatter(lines) {
  if (lines[0] !== '---') return null;
  const fields = {};
  for (let i = 1; i < lines.length; i++) {
    if (lines[i] === '---') return fields;
    const match = /^([A-Za-z_-]+):\s*(.*)$/.exec(lines[i]);
    if (!match) continue;
    const quoted = /^(["']).*\1$/.test(match[2]);
    fields[match[1]] = { value: quoted ? match[2].slice(1, -1) : match[2], quoted, line: i + 1 };
  }
  return null;
}

/** Checks the marketplace and returns each plugin it lists whose folder exists. */
function checkMarketplace(rootDir, problems) {
  const file = '.claude-plugin/marketplace.json';
  const marketplace = readJson(rootDir, file, problems);
  if (!marketplace) return [];
  const problem = (message) => problems.push({ file, line: 1, message });
  for (const key of ['name', 'description']) {
    if (!isText(marketplace[key])) problem(`${key} is missing`);
  }
  if (!isText(marketplace.owner?.name)) problem('owner.name is missing');
  if (!isHttps(marketplace.owner?.url)) problem('owner.url must be an https address');
  if (!Array.isArray(marketplace.plugins) || marketplace.plugins.length === 0) {
    problem('plugins is empty');
    return [];
  }
  const plugins = [];
  for (const entry of marketplace.plugins) {
    if (!isText(entry?.name) || !isText(entry?.source) || !isText(entry?.description)) {
      problem('every plugin needs a name, a source and a description');
      continue;
    }
    const dir = join(rootDir, entry.source);
    if (!existsSync(dir) || !statSync(dir).isDirectory()) {
      problem(`plugin source ${entry.source} is not a folder`);
      continue;
    }
    plugins.push({ dir, name: entry.name });
  }
  return plugins;
}

function checkManifest(rootDir, plugin, problems) {
  const file = rel(rootDir, join(plugin.dir, '.claude-plugin/plugin.json'));
  const manifest = readJson(rootDir, file, problems);
  if (!manifest) return;
  const problem = (message) => problems.push({ file, line: 1, message });
  for (const key of ['name', 'displayName', 'description', 'license']) {
    if (!isText(manifest[key])) problem(`${key} is missing`);
  }
  // Perplexity reads this same file when a package has no plugin.json at its root.
  if (isText(manifest.description) && manifest.description.length > PERPLEXITY_MAX_DESCRIPTION) {
    problem(`description exceeds ${PERPLEXITY_MAX_DESCRIPTION} characters, the most Perplexity accepts`);
  }
  if (isText(manifest.name) && manifest.name !== plugin.name) problem('name must equal the marketplace entry name');
  if (!isText(manifest.author?.name)) problem('author.name is missing');
  if (typeof manifest.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(manifest.version)) {
    problem('version must be three numbers, for example 0.1.0');
  }
  for (const key of ['homepage', 'privacyPolicyUrl']) {
    if (!isHttps(manifest[key])) problem(`${key} must be an https address`);
  }
  // Claude Code also loads connectors declared in the manifest, where checkConnector would never see them.
  if (manifest.mcpServers !== undefined) problem('mcpServers must not be set here, the connector lives in .mcp.json');
}

function checkConnector(rootDir, plugin, problems) {
  const file = rel(rootDir, join(plugin.dir, '.mcp.json'));
  const config = readJson(rootDir, file, problems);
  if (!config) return;
  const problem = (message) => problems.push({ file, line: 1, message });
  const servers = config.mcpServers !== null && typeof config.mcpServers === 'object' ? config.mcpServers : {};
  const keys = Object.keys(servers);
  if (keys.length !== 1 || keys[0] !== MCP_SERVER_KEY) {
    problem(`mcpServers must hold exactly one server, named ${MCP_SERVER_KEY}`);
    return;
  }
  const server = servers[MCP_SERVER_KEY];
  if (server?.type !== 'http') problem('the server type must be http');
  // An exact match, so an address with a variable, a user name or another host can never reach the directory.
  // It also meets Perplexity's rules: a remote https server with a type, no fixed headers and no variable placeholders.
  if (server?.url !== MCP_URL) problem(`the server url must be ${MCP_URL}`);
}

/**
 * Checks what Perplexity needs to install the plugin folder as it is. Perplexity reads plugin.json and mcp.json at the
 * package root first, so either file there would stand in for the Claude Code files this repo checks and keeps.
 */
function checkPerplexity(rootDir, plugin, problems) {
  const shadows = [
    ['plugin.json', 'must not exist, Perplexity would read it in place of .claude-plugin/plugin.json'],
    ['mcp.json', 'must not exist, the connector lives in .mcp.json'],
  ];
  for (const [name, message] of shadows) {
    if (existsSync(join(plugin.dir, name))) problems.push({ file: rel(rootDir, join(plugin.dir, name)), line: 0, message });
  }

  const folder = rel(rootDir, plugin.dir);
  const problem = (message) => problems.push({ file: folder, line: 0, message });
  const skillsDir = join(plugin.dir, 'skills');
  const skills = existsSync(skillsDir) ? readdirSync(skillsDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).length : 0;
  if (skills > PERPLEXITY_MAX_SKILLS) problem(`holds ${skills} skills, Perplexity accepts up to ${PERPLEXITY_MAX_SKILLS}`);
  const files = walk(plugin.dir);
  if (files.length > PERPLEXITY_MAX_FILES) problem(`holds ${files.length} files, Perplexity accepts up to ${PERPLEXITY_MAX_FILES}`);
  const bytes = files.reduce((total, path) => total + statSync(path).size, 0);
  if (bytes > PERPLEXITY_MAX_BYTES) problem(`is over ${PERPLEXITY_MAX_BYTES} bytes, more than Perplexity accepts`);
}

/**
 * Checks the copies at the repo root that let Perplexity import the repo's own address. Perplexity reads only real files
 * at the root: it ignores manifest fields that point into another folder, and it does not follow symbolic links.
 * So the root holds copies of the plugin's manifest, connector and skills, and each must match its source exactly.
 */
function checkRootCopies(rootDir, plugin, problems) {
  const fix = 'run npm run sync:root';
  const same = (a, b) => existsSync(a) && existsSync(b) && readFileSync(a).equals(readFileSync(b));
  const copies = [
    ['plugin.json', join(plugin.dir, '.claude-plugin/plugin.json')],
    ['mcp.json', join(plugin.dir, '.mcp.json')],
  ];
  for (const [copy, source] of copies) {
    if (!same(join(rootDir, copy), source)) problems.push({ file: copy, line: 0, message: `must be a copy of ${rel(rootDir, source)}, ${fix}` });
  }

  const sourceDir = join(plugin.dir, 'skills');
  const copyDir = join(rootDir, 'skills');
  const sources = existsSync(sourceDir) ? walk(sourceDir).map((path) => rel(sourceDir, path)) : [];
  const copied = existsSync(copyDir) ? walk(copyDir).map((path) => rel(copyDir, path)) : [];
  for (const path of sources) {
    if (!same(join(copyDir, path), join(sourceDir, path))) {
      problems.push({ file: `skills/${path}`, line: 0, message: `must be a copy of ${rel(rootDir, join(sourceDir, path))}, ${fix}` });
    }
  }
  for (const path of copied.filter((path) => !sources.includes(path))) {
    problems.push({ file: `skills/${path}`, line: 0, message: `is not in ${rel(rootDir, sourceDir)}, ${fix}` });
  }
}

/**
 * Checks the Gemini CLI extension manifest. Gemini CLI installs the repo's root as the extension, so the manifest sits
 * there and the extension's skill is the root copy in skills/. Its gallery and update checks read the version, which
 * follows the plugin's.
 */
function checkGemini(rootDir, plugin, problems) {
  const file = 'gemini-extension.json';
  const extension = readJson(rootDir, file, problems);
  if (!extension) return;
  const problem = (message) => problems.push({ file, line: 1, message });
  if (extension.name !== plugin.name) problem('name must equal the marketplace entry name');
  if (!isText(extension.description)) problem('description is missing');
  checkVersionFollows(rootDir, plugin, extension, problem);
  const servers = extension.mcpServers !== null && typeof extension.mcpServers === 'object' ? extension.mcpServers : {};
  const keys = Object.keys(servers);
  if (keys.length !== 1 || keys[0] !== MCP_SERVER_KEY) {
    problem(`mcpServers must hold exactly one server, named ${MCP_SERVER_KEY}`);
    return;
  }
  // The same two fields as the Claude Code connector. Gemini CLI 0.72 reads them as Streamable HTTP and warns that its
  // older httpUrl field is deprecated. Nothing else, so the extension has no headers or settings of its own.
  const server = servers[MCP_SERVER_KEY];
  const fields = server !== null && typeof server === 'object' ? Object.keys(server).sort().join(',') : '';
  if (fields !== 'type,url' || server.type !== 'http' || server.url !== MCP_URL) {
    problem(`the server must set only type, to http, and url, to ${MCP_URL}`);
  }
}

/**
 * Checks the Antigravity plugin. Antigravity also installs the repo's root, and reads .antigravity-plugin/plugin.json
 * ahead of the root plugin.json, which is Perplexity's copy of the Claude Code manifest. It takes the connector from
 * mcp_config.json and the skill from the root copy in skills/. Its Marketplace needs every field checked here.
 */
function checkAntigravity(rootDir, plugin, problems) {
  const file = '.antigravity-plugin/plugin.json';
  const manifest = readJson(rootDir, file, problems);
  if (manifest) {
    const problem = (message) => problems.push({ file, line: 1, message });
    // Antigravity's schema allows no other fields.
    for (const key of Object.keys(manifest)) {
      if (!ANTIGRAVITY_FIELDS.has(key)) problem(`${key} is not a field Antigravity accepts`);
    }
    if (manifest.name !== plugin.name) problem('name must equal the marketplace entry name');
    if (!isText(manifest.displayName)) problem('displayName is missing');
    if (!isText(manifest.description)) problem('description is missing');
    else if (manifest.description.length < ANTIGRAVITY_DESCRIPTION_MIN || manifest.description.length > ANTIGRAVITY_DESCRIPTION_MAX) {
      problem(`description must be ${ANTIGRAVITY_DESCRIPTION_MIN} to ${ANTIGRAVITY_DESCRIPTION_MAX} characters, found ${manifest.description.length}`);
    }
    checkVersionFollows(rootDir, plugin, manifest, problem);
    if (!isText(manifest.author?.name)) problem('author.name is missing');
    for (const [key, value] of [['author.url', manifest.author?.url], ['homepage', manifest.homepage], ['repository', manifest.repository]]) {
      if (!isHttps(value)) problem(`${key} must be an https address`);
    }
    const prompts = manifest.suggestedPrompts;
    if (!Array.isArray(prompts) || prompts.length === 0 || prompts.length > ANTIGRAVITY_MAX_PROMPTS || !prompts.every(isText)) {
      problem(`suggestedPrompts must hold 1 to ${ANTIGRAVITY_MAX_PROMPTS} prompts`);
    }
    checkLogo(rootDir, manifest.logo, problem);
  }

  const configFile = 'mcp_config.json';
  const config = readJson(rootDir, configFile, problems);
  if (!config) return;
  const problem = (message) => problems.push({ file: configFile, line: 1, message });
  const servers = config.mcpServers !== null && typeof config.mcpServers === 'object' ? config.mcpServers : {};
  const keys = Object.keys(servers);
  if (keys.length !== 1 || keys[0] !== MCP_SERVER_KEY) {
    problem(`mcpServers must hold exactly one server, named ${MCP_SERVER_KEY}`);
    return;
  }
  // Antigravity reads url as a remote HTTPS server. Only that field, so the plugin has no headers, variables or sign-in of its own.
  const server = servers[MCP_SERVER_KEY];
  const fields = server !== null && typeof server === 'object' ? Object.keys(server).join(',') : '';
  if (fields !== 'url' || server.url !== MCP_URL) problem(`the server must set only url, to ${MCP_URL}`);
}

/** Checks the Antigravity logo: a square SVG, PNG, JPEG or WebP in the repo, at least 128 pixels wide when it is a PNG. */
function checkLogo(rootDir, logo, problem) {
  if (!isText(logo)) {
    problem('logo is missing');
    return;
  }
  const path = join(rootDir, logo);
  if (rel(rootDir, path).startsWith('..') || !existsSync(path) || !statSync(path).isFile()) {
    problem(`logo ${logo} is not a file in the repo`);
    return;
  }
  const type = logo.slice(logo.lastIndexOf('.') + 1).toLowerCase();
  if (!LOGO_TYPES.includes(type)) {
    problem(`logo must be one of ${LOGO_TYPES.join(', ')}`);
    return;
  }
  if (type === 'svg') {
    const box = /<svg\b[^>]*\bviewBox="([^"]+)"/.exec(readFileSync(path, 'utf8'))?.[1].trim().split(/[\s,]+/).map(Number);
    if (!box || box.length !== 4 || box[2] <= 0 || box[2] !== box[3]) problem('logo must have a square viewBox');
  } else if (type === 'png') {
    const size = pngSize(readFileSync(path));
    if (!size) problem('logo is not a PNG');
    else if (size.width !== size.height) problem(`logo must be square, found ${size.width} by ${size.height}`);
    else if (size.width < ANTIGRAVITY_LOGO_MIN) problem(`logo must be at least ${ANTIGRAVITY_LOGO_MIN} pixels wide, found ${size.width}`);
  }
}

function checkIcon(rootDir, plugin, problems) {
  const path = join(plugin.dir, '.claude-plugin/icon.png');
  const file = rel(rootDir, path);
  const problem = (message) => problems.push({ file, line: 0, message });
  if (!existsSync(path)) {
    problem('file is missing');
    return;
  }
  const bytes = readFileSync(path);
  const size = pngSize(bytes);
  if (!size) {
    problem('not a PNG');
    return;
  }
  const { width, height } = size;
  if (width !== height) problem(`must be square, found ${width} by ${height}`);
  else if (width < ICON_MIN || width > ICON_MAX) problem(`must be ${ICON_MIN} to ${ICON_MAX} pixels wide, found ${width}`);
  if (bytes.length >= ICON_MAX_BYTES) problem('must be under 2 MB');
}

function checkListingReadme(rootDir, plugin, problems) {
  const path = join(plugin.dir, 'README.md');
  const file = rel(rootDir, path);
  if (!existsSync(path)) {
    problems.push({ file, line: 0, message: 'file is missing' });
    return;
  }
  const words = readFileSync(path, 'utf8').split(/\s+/).filter((word) => /[A-Za-z0-9]/.test(word));
  if (words.length < MIN_README_WORDS) {
    problems.push({ file, line: 1, message: `needs at least ${MIN_README_WORDS} words, found ${words.length}` });
  }
}

function checkSkill(file, folder, lines, problems) {
  const fields = frontmatter(lines);
  if (!fields) {
    problems.push({ file, line: 1, message: 'missing frontmatter' });
    return;
  }
  const { name, description } = fields;
  if (!name || name.value !== folder) problems.push({ file, line: name?.line ?? 1, message: 'name must equal folder name' });
  if (!description || !description.value.trim()) {
    problems.push({ file, line: description?.line ?? 1, message: 'missing description' });
    return;
  }
  const problem = (message) => problems.push({ file, line: description.line, message });
  if (!description.value.startsWith('Use when')) problem('description must start with "Use when"');
  if (!description.quoted && description.value.includes(': ')) problem('an unquoted description must not contain a colon followed by a space');
  if (description.value.length > MAX_SKILL_DESCRIPTION) problem(`description exceeds ${MAX_SKILL_DESCRIPTION} characters`);
}

function checkCommand(file, lines, problems) {
  const fields = frontmatter(lines);
  if (!fields) {
    problems.push({ file, line: 1, message: 'missing frontmatter' });
    return;
  }
  if (!fields.description || !fields.description.value.trim()) {
    problems.push({ file, line: fields.description?.line ?? 1, message: 'missing description' });
  }
}

/** Checks a plugin's skills and commands, and that the tools they name are the pinned ones. */
function checkWording(rootDir, plugin, problems) {
  const namedBySkills = new Set();
  const checkTools = (file, lines, fromSkill) => {
    lines.forEach((content, index) => {
      for (const match of content.matchAll(TOOL_MENTION)) {
        if (!TOOLS.includes(match[1])) problems.push({ file, line: index + 1, message: `${match[1]} is not a tool in scripts/tools.mjs` });
        else if (fromSkill) namedBySkills.add(match[1]);
      }
    });
  };

  const skillsDir = join(plugin.dir, 'skills');
  const skillFolders = existsSync(skillsDir) ? readdirSync(skillsDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()) : [];
  for (const entry of skillFolders) {
    const path = join(skillsDir, entry.name, 'SKILL.md');
    if (!existsSync(path)) {
      problems.push({ file: rel(rootDir, join(skillsDir, entry.name)), line: 0, message: 'skill folder has no SKILL.md' });
      continue;
    }
    const file = rel(rootDir, path);
    const lines = splitLines(readFileSync(path, 'utf8'));
    checkSkill(file, entry.name, lines, problems);
    checkTools(file, lines, true);
  }

  const commandsDir = join(plugin.dir, 'commands');
  const commandFiles = existsSync(commandsDir) ? readdirSync(commandsDir).filter((name) => name.endsWith('.md')) : [];
  for (const name of commandFiles) {
    const path = join(commandsDir, name);
    const file = rel(rootDir, path);
    const lines = splitLines(readFileSync(path, 'utf8'));
    checkCommand(file, lines, problems);
    checkTools(file, lines, false);
  }

  for (const tool of TOOLS) {
    if (!namedBySkills.has(tool)) problems.push({ file: rel(rootDir, skillsDir), line: 0, message: `no skill names the tool ${tool}` });
  }
}

function checkDashes(rootDir, problems) {
  for (const path of walk(rootDir)) {
    const text = readText(path);
    if (text === null) continue;
    const file = rel(rootDir, path);
    splitLines(text).forEach((content, index) => {
      for (const [character, message] of DASHES) {
        if (content.includes(character)) problems.push({ file, line: index + 1, message });
      }
      for (const [pattern, message] of DASH_ENTITIES) {
        if (pattern.test(content)) problems.push({ file, line: index + 1, message });
      }
    });
  }
}

/** @returns {{ file: string, line: number, message: string }[]} */
export function validate(rootDir) {
  const problems = [];
  const plugins = checkMarketplace(rootDir, problems);
  for (const plugin of plugins) {
    checkManifest(rootDir, plugin, problems);
    checkConnector(rootDir, plugin, problems);
    checkIcon(rootDir, plugin, problems);
    checkListingReadme(rootDir, plugin, problems);
    checkWording(rootDir, plugin, problems);
    checkPerplexity(rootDir, plugin, problems);
  }
  // The repo root can stand in for one plugin only: the first the marketplace lists.
  if (plugins.length > 0) {
    checkRootCopies(rootDir, plugins[0], problems);
    checkGemini(rootDir, plugins[0], problems);
    checkAntigravity(rootDir, plugins[0], problems);
  }
  checkDashes(rootDir, problems);
  return problems;
}

function main() {
  // The repo this script lives in, so the check does not depend on the folder it is run from.
  const root = process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url));
  if (!statSync(root).isDirectory()) throw new Error(`not a directory: ${root}`);
  const problems = validate(root);
  for (const problem of problems) console.log(`${problem.file}:${problem.line}: ${problem.message}`);
  if (problems.length === 0) console.log('No problems found.');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main();
