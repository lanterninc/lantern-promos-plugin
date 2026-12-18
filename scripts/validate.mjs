#!/usr/bin/env node
// Checks the repo before a release or a directory submission: the marketplace, the plugin manifest, the connector,
// the icon, the listing README, skill and command frontmatter, the tool names the wording uses, Perplexity's limits
// for a plugin package, the root copies Perplexity imports from the repo's own address, the Gemini CLI extension
// manifest at the root, the Antigravity plugin, the OpenAI plugin that ChatGPT and Codex share, and no em or en dashes
// (or the HTML entities that render as them) in any text file.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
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
const LANTERN_IS_LINK = /https?:\/\/(?:[\w-]+\.)*lantern\.is\b/i;
// Anthropic's Software Directory Policy asks for at least three working example prompts. The README is the listing's text.
const MIN_EXAMPLE_PROMPTS = 3;
// Claude's directory review refused the publisher name "Lantern": another listing, at asklantern.com, has that name.
const TAKEN_DIRECTORY_NAME = /^lantern$/i;
// Claude's directory review asks the README to say when links can earn a commission, which affiliate links can.
const COMMISSION_SECTION = 'Affiliate commissions';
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
// OpenAI's rules for a plugin in the directory ChatGPT and Codex share: the most characters each listing field takes,
// the categories its package check accepts, how many capabilities, prompts and review cases it takes, the icon's
// smallest size and largest file, and the install policies a Codex marketplace entry takes.
const OPENAI_MAX_DESCRIPTION = 1024;
const OPENAI_LISTING_TEXT = { displayName: 30, shortDescription: 30, longDescription: 4000, developerName: 80 };
const OPENAI_LISTING_URLS = ['websiteURL', 'supportURL', 'privacyPolicyURL', 'termsOfServiceURL'];
const OPENAI_CATEGORIES = [
  'Productivity', 'Creativity', 'Developer Tools', 'Business & Operations', 'Data & Analytics', 'Communication',
  'Education & Research', 'Security', 'Finance', 'Healthcare', 'Travel', 'Entertainment', 'Other',
];
const OPENAI_MAX_CAPABILITIES = 20;
const OPENAI_MAX_CAPABILITY = 120;
const OPENAI_MAX_PROMPTS = 3;
const OPENAI_MAX_PROMPT = 128;
const OPENAI_MIN_CONTRAST = 2;
const OPENAI_ICON_MIN = 48;
const OPENAI_ICON_MAX_BYTES = 5 * 1024 * 1024;
const OPENAI_POSITIVE_CASES = 5;
const OPENAI_NEGATIVE_CASES = 3;
const OPENAI_INSTALLATION = ['AVAILABLE', 'INSTALLED_BY_DEFAULT', 'NOT_AVAILABLE'];
const OPENAI_AUTHENTICATION = ['ON_INSTALL', 'ON_USE'];
// Search needs no sign-in and the deal alert tools need OAuth, so the connector declares mixed sign-in. ChatGPT never
// signs anyone in to a server added with none. lanternshopping.com offers dynamic client registration, and does not offer
// client ID metadata documents, so client.mode is dcr. OpenAI wants the three endpoints in the ZIP even though the
// server's OAuth discovery names them, and reports mcp_auth_incomplete without them.
const OPENAI_CONNECTOR_EXTENSIONS = {
  'com.openai': {
    auth: {
      type: 'mixed',
      authorizationUrl: 'https://lanternshopping.com/oauth/authorize',
      tokenUrl: 'https://lanternshopping.com/oauth/token',
      registrationUrl: 'https://lanternshopping.com/oauth/register',
      client: { mode: 'dcr' },
    },
  },
};
// OpenAI's directory created the plugin with its server named lanternpromos, and it refuses an upload that adds, removes
// or renames a server: "Adding, removing, or replacing an MCP server isn't supported for existing plugins" (December 9,
// 2026). So the OpenAI connector keeps that name, while the other apps' connectors keep MCP_SERVER_KEY.
const OPENAI_MCP_SERVER_KEY = 'lanternpromos';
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
  else if (TAKEN_DIRECTORY_NAME.test(marketplace.owner.name.trim())) problem('owner.name must not be only "Lantern", the name of another listing in Claude\'s directory');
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
  else if (TAKEN_DIRECTORY_NAME.test(manifest.author.name.trim())) problem('author.name must not be only "Lantern", the name of another listing in Claude\'s directory');
  if (typeof manifest.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(manifest.version)) {
    problem('version must be three numbers, for example 0.1.0');
  }
  for (const key of ['homepage', 'privacyPolicyUrl']) {
    if (!isHttps(manifest[key])) problem(`${key} must be an https address`);
  }
  // Claude's directory review flagged a listing whose links were on lantern.is while its homepage was lanternshopping.com.
  if (isHttps(manifest.homepage)) {
    const { host } = new URL(manifest.homepage);
    for (const [key, value] of [['author.url', manifest.author?.url], ['privacyPolicyUrl', manifest.privacyPolicyUrl]]) {
      if (isHttps(value) && new URL(value).host !== host) problem(`${key} must be on the homepage's domain, ${host}`);
    }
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
    checkImage(rootDir, manifest.logo, { field: 'logo', minPixels: ANTIGRAVITY_LOGO_MIN }, problem);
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

/**
 * Checks a listing image: a square SVG, PNG, JPEG or WebP in the repo. field names it in each message. minPixels is the
 * smallest a PNG may be, minSvg the smallest an SVG's viewBox may be, and maxBytes the largest the file may be.
 */
function checkImage(rootDir, image, { field, minPixels, minSvg = 0, maxBytes = Infinity }, problem) {
  if (!isText(image)) {
    problem(`${field} is missing`);
    return;
  }
  const path = join(rootDir, image);
  if (rel(rootDir, path).startsWith('..') || !existsSync(path) || !statSync(path).isFile()) {
    problem(`${field} ${image} is not a file in the repo`);
    return;
  }
  const type = image.slice(image.lastIndexOf('.') + 1).toLowerCase();
  if (!LOGO_TYPES.includes(type)) {
    problem(`${field} must be one of ${LOGO_TYPES.join(', ')}`);
    return;
  }
  if (statSync(path).size > maxBytes) problem(`${field} must be ${maxBytes} bytes or smaller`);
  if (type === 'svg') {
    const box = /<svg\b[^>]*\bviewBox="([^"]+)"/.exec(readFileSync(path, 'utf8'))?.[1].trim().split(/[\s,]+/).map(Number);
    if (!box || box.length !== 4 || box[2] <= 0 || box[2] !== box[3]) problem(`${field} must have a square viewBox`);
    else if (box[2] < minSvg) problem(`${field} must have a viewBox at least ${minSvg} wide, found ${box[2]}`);
  } else if (type === 'png') {
    const size = pngSize(readFileSync(path));
    if (!size) problem(`${field} is not a PNG`);
    else if (size.width !== size.height) problem(`${field} must be square, found ${size.width} by ${size.height}`);
    else if (size.width < minPixels) problem(`${field} must be at least ${minPixels} pixels wide, found ${size.width}`);
  }
}

/** The WCAG contrast ratio between two #RRGGBB colors. */
function contrast(a, b) {
  const luminance = (hex) => {
    const [r, g, bl] = [1, 3, 5].map((start) => {
      const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * Checks the OpenAI plugin, which ChatGPT and Codex share. The repo's root is the plugin, in OpenAI's Codex layout.
 * Codex reads .codex-plugin/plugin.json ahead of the root plugin.json, which is Perplexity's copy of the Claude Code
 * manifest. The manifest names the root .mcp.json as the connector and the root copy in skills/ as the skills.
 * .agents/plugins/marketplace.json lists the root, so Codex can install the plugin from the repo.
 */
function checkOpenAI(rootDir, plugin, problems) {
  checkOpenAIManifest(rootDir, plugin, problems);
  checkOpenAIConnector(rootDir, problems);
  checkOpenAIMarketplace(rootDir, plugin, problems);
}

/** Checks the manifest, with every field OpenAI's directory needs for a plugin with a tool server. */
function checkOpenAIManifest(rootDir, plugin, problems) {
  const file = '.codex-plugin/plugin.json';
  // OpenAI keeps only the manifest in .codex-plugin/. Everything it names sits at the plugin's root.
  const dir = join(rootDir, '.codex-plugin');
  if (existsSync(dir) && statSync(dir).isDirectory()) {
    for (const name of readdirSync(dir).filter((name) => name !== 'plugin.json')) {
      problems.push({ file: `.codex-plugin/${name}`, line: 0, message: 'must not be here, .codex-plugin/ holds only plugin.json' });
    }
  }
  const manifest = readJson(rootDir, file, problems);
  if (!manifest) return;
  const problem = (message) => problems.push({ file, line: 1, message });
  if (manifest.name !== plugin.name) problem('name must equal the marketplace entry name');
  checkVersionFollows(rootDir, plugin, manifest, problem);
  if (!isText(manifest.description)) problem('description is missing');
  else if (manifest.description.length > OPENAI_MAX_DESCRIPTION) problem(`description exceeds ${OPENAI_MAX_DESCRIPTION} characters`);
  if (!isText(manifest.author?.name)) problem('author.name is missing');
  for (const [key, value] of [['author.url', manifest.author?.url], ['homepage', manifest.homepage]]) {
    if (!isHttps(value)) problem(`${key} must be an https address`);
  }
  // One domain across the listing, as Claude's review asked. Support stays out: the contact page is only on lantern.is.
  if (isHttps(manifest.homepage)) {
    const { host } = new URL(manifest.homepage);
    const listing = manifest.interface;
    for (const [key, value] of [['author.url', manifest.author?.url], ['interface.privacyPolicyURL', listing?.privacyPolicyURL], ['interface.termsOfServiceURL', listing?.termsOfServiceURL]]) {
      if (isHttps(value) && new URL(value).host !== host) problem(`${key} must be on the homepage's domain, ${host}`);
    }
  }
  // OpenAI accepts only these: the root skills/ folder and the root .mcp.json.
  if (manifest.skills !== './skills/') problem('skills must be ./skills/');
  if (manifest.mcpServers !== './.mcp.json') problem('mcpServers must be ./.mcp.json');
  // OpenAI asks for text that does not name another company's assistant.
  if (/\bClaude\b/.test(JSON.stringify(manifest))) problem('must not name Claude, OpenAI asks for provider-neutral text');
  checkOpenAIListing(rootDir, manifest.interface, problem);
  checkOpenAIReview(manifest.extensions?.['com.openai']?.review, problem);
}

/** Checks the listing the directory shows, with the limits it sets for a public submission. */
function checkOpenAIListing(rootDir, listing, problem) {
  if (listing === null || typeof listing !== 'object' || Array.isArray(listing)) {
    problem('interface is missing');
    return;
  }
  for (const [key, max] of Object.entries(OPENAI_LISTING_TEXT)) {
    if (!isText(listing[key])) problem(`interface.${key} is missing`);
    else if (listing[key].length > max) problem(`interface.${key} exceeds ${max} characters, found ${listing[key].length}`);
  }
  if (isText(listing.shortDescription) && /[\r\n]/.test(listing.shortDescription)) problem('interface.shortDescription must fit on one line');
  if (!OPENAI_CATEGORIES.includes(listing.category)) problem(`interface.category must be one of ${OPENAI_CATEGORIES.join(', ')}`);
  const capabilities = listing.capabilities;
  if (!Array.isArray(capabilities) || capabilities.length === 0 || capabilities.length > OPENAI_MAX_CAPABILITIES
    || !capabilities.every((label) => isText(label) && label.length <= OPENAI_MAX_CAPABILITY)) {
    problem(`interface.capabilities must hold 1 to ${OPENAI_MAX_CAPABILITIES} labels of up to ${OPENAI_MAX_CAPABILITY} characters`);
  }
  // A tool server's review needs all four addresses.
  for (const key of OPENAI_LISTING_URLS) {
    if (!isHttps(listing[key])) problem(`interface.${key} must be an https address`);
  }
  const prompts = listing.defaultPrompt;
  if (!Array.isArray(prompts) || prompts.length === 0 || prompts.length > OPENAI_MAX_PROMPTS
    || !prompts.every((prompt) => isText(prompt) && prompt.length <= OPENAI_MAX_PROMPT && !/[\r\n@]/.test(prompt))) {
    problem(`interface.defaultPrompt must hold 1 to ${OPENAI_MAX_PROMPTS} one-line prompts of up to ${OPENAI_MAX_PROMPT} characters, with no @ mention`);
  }
  if (listing.brandColor !== undefined
    && (typeof listing.brandColor !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(listing.brandColor) || contrast(listing.brandColor, '#FFFFFF') < OPENAI_MIN_CONTRAST)) {
    problem(`interface.brandColor must be a #RRGGBB color with at least ${OPENAI_MIN_CONTRAST}:1 contrast against white`);
  }
  for (const key of ['logo', 'composerIcon']) {
    const field = `interface.${key}`;
    if (isText(listing[key]) && !listing[key].startsWith('./')) problem(`${field} must start with ./`);
    checkImage(rootDir, listing[key], { field, minPixels: OPENAI_ICON_MIN, minSvg: OPENAI_ICON_MIN, maxBytes: OPENAI_ICON_MAX_BYTES }, problem);
  }
}

/**
 * Checks the review cases the directory imports from the manifest: five requests that should use the tools, each naming
 * the pinned tools it expects, and three that should not.
 */
function checkOpenAIReview(review, problem) {
  const at = 'extensions.com.openai.review.test_cases';
  const positive = review?.test_cases?.positive;
  const negative = review?.test_cases?.negative;
  if (!Array.isArray(positive) || positive.length !== OPENAI_POSITIVE_CASES
    || !positive.every((item) => ['description', 'prompt', 'tools_triggered', 'expected_behavior'].every((key) => isText(item?.[key])))) {
    problem(`${at}.positive must hold ${OPENAI_POSITIVE_CASES} cases, each with a description, prompt, tools_triggered and expected_behavior`);
  }
  if (!Array.isArray(negative) || negative.length !== OPENAI_NEGATIVE_CASES || !negative.every((item) => isText(item?.description) && isText(item?.prompt))) {
    problem(`${at}.negative must hold ${OPENAI_NEGATIVE_CASES} cases, each with a description and prompt`);
  }
  for (const item of Array.isArray(positive) ? positive : []) {
    if (!isText(item?.tools_triggered)) continue;
    for (const tool of item.tools_triggered.split(',').map((name) => name.trim())) {
      if (!TOOLS.includes(tool)) problem(`${at}.positive names ${tool}, which is not a tool in scripts/tools.mjs`);
    }
  }
}

/**
 * Checks the connector at the root. type keeps the file valid for Claude Code, which reads a root .mcp.json as the
 * repo's own servers. Codex reads url. The extension tells OpenAI's directory how to sign in: mixed, with dynamic
 * client registration and the OAuth endpoints.
 */
function checkOpenAIConnector(rootDir, problems) {
  const file = '.mcp.json';
  const config = readJson(rootDir, file, problems);
  if (!config) return;
  const problem = (message) => problems.push({ file, line: 1, message });
  const servers = config.mcpServers !== null && typeof config.mcpServers === 'object' ? config.mcpServers : {};
  const keys = Object.keys(servers);
  if (keys.length !== 1 || keys[0] !== OPENAI_MCP_SERVER_KEY) {
    problem(`mcpServers must hold exactly one server, named ${OPENAI_MCP_SERVER_KEY}`);
    return;
  }
  const server = servers[OPENAI_MCP_SERVER_KEY];
  const fields = server !== null && typeof server === 'object' ? Object.keys(server).sort().join(',') : '';
  if (fields !== 'extensions,type,url' || server.type !== 'http' || server.url !== MCP_URL) {
    problem(`the server must set only type, to http, url, to ${MCP_URL}, and extensions`);
  } else if (!isDeepStrictEqual(server.extensions, OPENAI_CONNECTOR_EXTENSIONS)) {
    problem("extensions must hold only com.openai.auth, with type mixed, client.mode dcr and lanternshopping.com's authorizationUrl, tokenUrl and registrationUrl");
  }
}

/** Checks the Codex marketplace that lists the repo's root as the plugin. */
function checkOpenAIMarketplace(rootDir, plugin, problems) {
  const file = '.agents/plugins/marketplace.json';
  const marketplace = readJson(rootDir, file, problems);
  if (!marketplace) return;
  const problem = (message) => problems.push({ file, line: 1, message });
  if (!isText(marketplace.name)) problem('name is missing');
  const entry = (Array.isArray(marketplace.plugins) ? marketplace.plugins : []).find((item) => item?.name === plugin.name);
  if (entry?.source?.source !== 'local' || entry.source.path !== './') {
    problem(`plugins must list ${plugin.name} with a local source at ./, the repo root`);
    return;
  }
  if (!OPENAI_INSTALLATION.includes(entry.policy?.installation)) problem(`policy.installation must be one of ${OPENAI_INSTALLATION.join(', ')}`);
  if (!OPENAI_AUTHENTICATION.includes(entry.policy?.authentication)) problem(`policy.authentication must be one of ${OPENAI_AUTHENTICATION.join(', ')}`);
  if (!OPENAI_CATEGORIES.includes(entry.category)) problem(`category must be one of ${OPENAI_CATEGORIES.join(', ')}`);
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
  const text = readFileSync(path, 'utf8');
  const words = text.split(/\s+/).filter((word) => /[A-Za-z0-9]/.test(word));
  if (words.length < MIN_README_WORDS) {
    problems.push({ file, line: 1, message: `needs at least ${MIN_README_WORDS} words, found ${words.length}` });
    return;
  }
  const section = text.split(/^## /m).find((part) => part.startsWith('Example prompts\n')) ?? '';
  const prompts = section.match(/"[^"\n]+"/g) ?? [];
  if (prompts.length < MIN_EXAMPLE_PROMPTS) {
    problems.push({ file, line: 1, message: `needs an "Example prompts" section with at least ${MIN_EXAMPLE_PROMPTS} quoted prompts, found ${prompts.length}` });
  }
  const commissions = text.split(/^## /m).find((part) => part.startsWith(`${COMMISSION_SECTION}\n`)) ?? '';
  if (!/\bcommission\b/i.test(commissions.slice(COMMISSION_SECTION.length))) {
    problems.push({ file, line: 1, message: `needs an "${COMMISSION_SECTION}" section that says links can earn a commission` });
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

  // Claude's directory review flagged links on lantern.is in a lanternshopping.com listing. The skills are part of that listing.
  const checkLinks = (file, lines) => {
    lines.forEach((content, index) => {
      if (LANTERN_IS_LINK.test(content)) problems.push({ file, line: index + 1, message: 'links to lantern.is, use lanternshopping.com like the rest of the listing' });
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
    checkLinks(file, lines);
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
    checkOpenAI(rootDir, plugins[0], problems);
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
