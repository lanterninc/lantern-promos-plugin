// Fixtures are written to temp folders at run time, so this repo never commits the dash characters it checks for.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MCP_URL, TOOLS } from '../scripts/tools.mjs';
import { validate } from '../scripts/validate.mjs';

const SCRIPT = fileURLToPath(new URL('../scripts/validate.mjs', import.meta.url));
const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const PLUGIN = 'plugins/lantern-promos';
const EM = String.fromCharCode(0x2014);
const EN = String.fromCharCode(0x2013);
const EN_ENTITY = '&' + 'ndash;';
const EN_ENTITY_HEX = '&' + '#x2013;';
const EM_ENTITY = '&' + 'mdash;';
const EM_ENTITY_NUMBERED = '&' + '#8212;';
const callTools = (names) => `Call ${names.map((name) => `\`${name}\``).join(', ')}.`;
const ALL_TOOLS = callTools(TOOLS);
const roots = [];

afterEach(() => {
  while (roots.length) rmSync(roots.pop(), { recursive: true, force: true });
});

/** The first 33 bytes of a PNG: the signature and an IHDR chunk of the given size. Enough for the icon check. */
function pngHeader(width, height) {
  const bytes = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(bytes, 0);
  bytes.writeUInt32BE(13, 8);
  bytes.write('IHDR', 12, 'latin1');
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return bytes;
}

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const skill = (name, description, body = ALL_TOOLS) => `---\nname: ${name}\ndescription: ${description}\n---\n\n# Title\n\n${body}\n`;
const command = (body) => `---\ndescription: "Find deals. Usage: /lantern-promos:deals <product>"\n---\n\n${body}\n`;
const WORDS = `${Array.from({ length: 40 }, (_, index) => `word${index}`).join(' ')}\n`;
const EXAMPLES = '\n## Example prompts\n\n- "Prompt one?"\n- "Prompt two."\n- "Prompt three."\n';
const COMMISSIONS = '\n## Affiliate commissions\n\nSome links can earn a commission.\n';
const README = `${WORDS}${EXAMPLES}${COMMISSIONS}`;
const MARKETPLACE = {
  name: 'lantern-promos',
  description: 'A marketplace.',
  owner: { name: 'Lantern Shopping', url: 'https://lantern.is' },
  plugins: [{ name: 'lantern-promos', source: `./${PLUGIN}`, description: 'A plugin.' }],
};
const MANIFEST = {
  name: 'lantern-promos',
  displayName: 'Lantern Shopping',
  description: 'A plugin.',
  version: '0.1.0',
  author: { name: 'Lantern Shopping', url: 'https://lanternshopping.com' },
  homepage: 'https://lanternshopping.com',
  privacyPolicyUrl: 'https://lanternshopping.com/privacy',
  license: 'MIT',
};
const CONNECTOR = { mcpServers: { 'lantern-promos': { type: 'http', url: MCP_URL } } };
const GEMINI = { name: 'lantern-promos', version: '0.1.0', description: 'An extension.', mcpServers: { 'lantern-promos': { type: 'http', url: MCP_URL } } };
// 139 characters, inside Antigravity's recommended 120 to 160.
const AG_DESCRIPTION = 'A plugin that finds things. '.repeat(5).trim();
const ANTIGRAVITY = {
  $schema: 'https://antigravity.google/schemas/v1/plugin.json',
  name: 'lantern-promos',
  displayName: 'Lantern Shopping',
  description: AG_DESCRIPTION,
  version: '0.1.0',
  logo: 'assets/logo.svg',
  suggestedPrompts: ['Find a code.', 'Find a deal.'],
  author: { name: 'Lantern', url: 'https://lantern.is' },
  homepage: 'https://lanternshopping.com',
  repository: 'https://github.com/lanterninc/lantern-promos-plugin',
  license: 'MIT',
};
const AG_CONNECTOR = { mcpServers: { 'lantern-promos': { url: MCP_URL } } };
const SQUARE_SVG = '<svg width="512" height="512" viewBox="-12 -12 148 148" xmlns="http://www.w3.org/2000/svg"></svg>\n';
const positiveCase = (tools = 'find_deals') => ({ description: 'Finds deals', prompt: 'Find a deal.', tools_triggered: tools, expected_behavior: 'Lists deals.' });
const NEGATIVE_CASE = { description: 'Not shopping', prompt: 'Write a poem.' };
const REVIEW = { test_cases: { positive: Array.from({ length: 5 }, () => positiveCase()), negative: Array.from({ length: 3 }, () => NEGATIVE_CASE) } };
const OPENAI = {
  name: 'lantern-promos',
  version: '0.1.0',
  description: 'A plugin.',
  author: { name: 'Lantern', url: 'https://lanternshopping.com' },
  homepage: 'https://lanternshopping.com',
  skills: './skills/',
  mcpServers: './.mcp.json',
  interface: {
    displayName: 'Lantern Shopping',
    shortDescription: 'Codes and deals',
    longDescription: 'Finds codes and deals.',
    developerName: 'Lantern',
    category: 'Other',
    capabilities: ['Find codes'],
    websiteURL: 'https://lanternshopping.com',
    supportURL: 'https://lantern.is/contact',
    privacyPolicyURL: 'https://lanternshopping.com/privacy',
    termsOfServiceURL: 'https://lanternshopping.com/terms',
    defaultPrompt: ['Find a code.'],
    brandColor: '#E76024',
    composerIcon: './assets/logo.svg',
    logo: './assets/logo.svg',
  },
  extensions: { 'com.openai': { review: REVIEW } },
};
/** The OpenAI manifest with some listing fields changed, and optionally some top-level ones. */
const openai = (listing = {}, rest = {}) => json({ ...OPENAI, ...rest, interface: { ...OPENAI.interface, ...listing } });
/** The OpenAI manifest with other review cases. */
const openaiReview = (testCases) => openai({}, { extensions: { 'com.openai': { review: { test_cases: { ...REVIEW.test_cases, ...testCases } } } } });
const OPENAI_AUTH = {
  type: 'mixed',
  authorizationUrl: 'https://lanternshopping.com/oauth/authorize',
  tokenUrl: 'https://lanternshopping.com/oauth/token',
  registrationUrl: 'https://lanternshopping.com/oauth/register',
  client: { mode: 'dcr' },
};
const OPENAI_CONNECTOR = { mcpServers: { lanternpromos: { type: 'http', url: MCP_URL, extensions: { 'com.openai': { auth: OPENAI_AUTH } } } } };
const openaiServer = (server) => json({ mcpServers: { lanternpromos: server } });
/** The OpenAI connector with other sign-in settings. */
const openaiAuth = (auth) => openaiServer({ type: 'http', url: MCP_URL, extensions: { 'com.openai': { auth } } });
const OPENAI_ENTRY = { name: 'lantern-promos', source: { source: 'local', path: './' }, policy: { installation: 'AVAILABLE', authentication: 'ON_USE' }, category: 'Other' };
const OPENAI_MARKETPLACE = { name: 'lantern-promos', plugins: [OPENAI_ENTRY] };
const openaiEntry = (changes) => json({ ...OPENAI_MARKETPLACE, plugins: [{ ...OPENAI_ENTRY, ...changes }] });

const MARKETPLACE_FILE = '.claude-plugin/marketplace.json';
const MANIFEST_FILE = `${PLUGIN}/.claude-plugin/plugin.json`;
const ICON_FILE = `${PLUGIN}/.claude-plugin/icon.png`;
const CONNECTOR_FILE = `${PLUGIN}/.mcp.json`;
const README_FILE = `${PLUGIN}/README.md`;
const SKILL_FILE = `${PLUGIN}/skills/find-things/SKILL.md`;
const COMMAND_FILE = `${PLUGIN}/commands/deals.md`;
const GEMINI_FILE = 'gemini-extension.json';
const AG_FILE = '.antigravity-plugin/plugin.json';
const AG_CONNECTOR_FILE = 'mcp_config.json';
const LOGO_FILE = 'assets/logo.svg';
const OPENAI_FILE = '.codex-plugin/plugin.json';
const OPENAI_CONNECTOR_FILE = '.mcp.json';
const OPENAI_AUTH_PROBLEM = `${OPENAI_CONNECTOR_FILE}: extensions must hold only com.openai.auth, with type mixed, client.mode dcr and lanternshopping.com's authorizationUrl, tokenUrl and registrationUrl`;
const OPENAI_MARKETPLACE_FILE = '.agents/plugins/marketplace.json';
const OPENAI_CATEGORIES = 'Productivity, Creativity, Developer Tools, Business & Operations, Data & Analytics, Communication, Education & Research, Security, Finance, Healthcare, Travel, Entertainment, Other';

const isRootCopy = (path) => path === 'plugin.json' || path === 'mcp.json' || path.startsWith('skills/');
/** The root copies of the good repo's plugin files, for tests that set the root copies themselves. */
const ROOT_COPIES = {
  'plugin.json': json(MANIFEST),
  'mcp.json': json(CONNECTOR),
  'skills/find-things/SKILL.md': skill('find-things', 'Use when someone is buying something online.'),
};

/** A small repo that passes every check. A test changes one file to break one rule; null removes a file. */
function makeRepo(changes = {}) {
  const root = mkdtempSync(join(tmpdir(), 'promos-plugin-validate-'));
  roots.push(root);
  const files = {
    [MARKETPLACE_FILE]: json(MARKETPLACE),
    [MANIFEST_FILE]: json(MANIFEST),
    [ICON_FILE]: pngHeader(1024, 1024),
    [CONNECTOR_FILE]: json(CONNECTOR),
    [README_FILE]: README,
    [SKILL_FILE]: skill('find-things', 'Use when someone is buying something online.'),
    [COMMAND_FILE]: command('Call `find_deals`.'),
    [AG_CONNECTOR_FILE]: json(AG_CONNECTOR),
    [LOGO_FILE]: SQUARE_SVG,
    [OPENAI_CONNECTOR_FILE]: json(OPENAI_CONNECTOR),
    [OPENAI_MARKETPLACE_FILE]: json(OPENAI_MARKETPLACE),
    ...changes,
  };
  // The root copies follow the plugin's files, so a test that breaks a plugin file breaks one rule, not two.
  // A test that sets any root copy itself gets no automatic copies at all.
  if (!Object.keys(changes).some(isRootCopy)) {
    files['plugin.json'] = files[MANIFEST_FILE];
    files['mcp.json'] = files[CONNECTOR_FILE];
    for (const [path, content] of Object.entries(files)) {
      if (path.startsWith(`${PLUGIN}/skills/`)) files[path.slice(PLUGIN.length + 1)] = content;
    }
  }
  // The Gemini, Antigravity and OpenAI manifests' versions follow the plugin manifest's, for the same reason, unless a test sets them.
  let version = GEMINI.version;
  try {
    version = JSON.parse(files[MANIFEST_FILE]).version;
  } catch {
    // A test that breaks the manifest keeps the default.
  }
  if (!(GEMINI_FILE in changes)) files[GEMINI_FILE] = json({ ...GEMINI, version });
  if (!(AG_FILE in changes)) files[AG_FILE] = json({ ...ANTIGRAVITY, version });
  if (!(OPENAI_FILE in changes)) files[OPENAI_FILE] = json({ ...OPENAI, version });
  for (const [path, content] of Object.entries(files)) {
    if (content === null) continue;
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

const messages = (root) => validate(root).map((problem) => `${problem.file}: ${problem.message}`);

/** Extra skill folders beside the one the good repo has. */
const manySkills = (count) => Object.fromEntries(
  Array.from({ length: count }, (_, index) => [`${PLUGIN}/skills/skill-${index}/SKILL.md`, skill(`skill-${index}`, 'Use when someone is buying something online.')]),
);
/** Extra files beside the six the good repo's plugin folder has. */
const manyFiles = (count) => Object.fromEntries(Array.from({ length: count }, (_, index) => [`${PLUGIN}/assets/file-${index}.txt`, 'x\n']));

// Each case: what it proves, the one change that breaks the good repo, and every problem expected, in order.
const CASES = [
  ['a well-formed repo has no problems', {}, []],

  ['a missing marketplace is reported', { [MARKETPLACE_FILE]: null }, [`${MARKETPLACE_FILE}: file is missing`]],
  ['a marketplace that is not valid JSON is a problem, not a crash', { [MARKETPLACE_FILE]: '{ "name": ' }, [`${MARKETPLACE_FILE}: not a valid JSON object`]],
  ['a marketplace with no owner address is reported', { [MARKETPLACE_FILE]: json({ ...MARKETPLACE, owner: { name: 'Lantern Shopping' } }) }, [`${MARKETPLACE_FILE}: owner.url must be an https address`]],
  ['a marketplace with no name is reported', { [MARKETPLACE_FILE]: json({ ...MARKETPLACE, name: undefined }) }, [`${MARKETPLACE_FILE}: name is missing`]],
  ['a marketplace with no description is reported', { [MARKETPLACE_FILE]: json({ ...MARKETPLACE, description: undefined }) }, [`${MARKETPLACE_FILE}: description is missing`]],
  ['a marketplace with no owner name is reported', { [MARKETPLACE_FILE]: json({ ...MARKETPLACE, owner: { url: 'https://lantern.is' } }) }, [`${MARKETPLACE_FILE}: owner.name is missing`]],
  ['a marketplace owner named only Lantern is reported', { [MARKETPLACE_FILE]: json({ ...MARKETPLACE, owner: { ...MARKETPLACE.owner, name: ' lantern ' } }) }, [`${MARKETPLACE_FILE}: owner.name must not be only "Lantern", the name of another listing in Claude's directory`]],
  ['a marketplace that lists no plugins is reported', { [MARKETPLACE_FILE]: json({ ...MARKETPLACE, plugins: [] }) }, [`${MARKETPLACE_FILE}: plugins is empty`]],
  ['a plugin entry with no description is reported', { [MARKETPLACE_FILE]: json({ ...MARKETPLACE, plugins: [{ name: 'lantern-promos', source: `./${PLUGIN}` }] }) }, [`${MARKETPLACE_FILE}: every plugin needs a name, a source and a description`]],
  ['a plugin source that is not a folder is reported', { [MARKETPLACE_FILE]: json({ ...MARKETPLACE, plugins: [{ ...MARKETPLACE.plugins[0], source: './plugins/missing' }] }) }, [`${MARKETPLACE_FILE}: plugin source ./plugins/missing is not a folder`]],

  ['a manifest that is not valid JSON is a problem, not a crash', { [MANIFEST_FILE]: '{ "name": ' }, [`${MANIFEST_FILE}: not a valid JSON object`]],
  ['a manifest name that differs from the marketplace entry is reported', { [MANIFEST_FILE]: json({ ...MANIFEST, name: 'other' }) }, [`${MANIFEST_FILE}: name must equal the marketplace entry name`]],
  ['a manifest with no displayName is reported', { [MANIFEST_FILE]: json({ ...MANIFEST, displayName: undefined }) }, [`${MANIFEST_FILE}: displayName is missing`]],
  ['a version that is not three numbers is reported', { [MANIFEST_FILE]: json({ ...MANIFEST, version: '1.0' }) }, [`${MANIFEST_FILE}: version must be three numbers, for example 0.1.0`]],
  ['a privacy link that is not https is reported', { [MANIFEST_FILE]: json({ ...MANIFEST, privacyPolicyUrl: 'http://lantern.is/shopper-privacy' }) }, [`${MANIFEST_FILE}: privacyPolicyUrl must be an https address`]],
  ['a manifest with no description is reported', { [MANIFEST_FILE]: json({ ...MANIFEST, description: undefined }) }, [`${MANIFEST_FILE}: description is missing`]],
  ['a manifest with no license is reported', { [MANIFEST_FILE]: json({ ...MANIFEST, license: undefined }) }, [`${MANIFEST_FILE}: license is missing`]],
  ['a privacy link on another domain than the homepage is reported', { [MANIFEST_FILE]: json({ ...MANIFEST, privacyPolicyUrl: 'https://lantern.is/shopper-privacy' }) }, [`${MANIFEST_FILE}: privacyPolicyUrl must be on the homepage's domain, lanternshopping.com`]],
  ['an author address on another domain than the homepage is reported', { [MANIFEST_FILE]: json({ ...MANIFEST, author: { name: 'Lantern Shopping', url: 'https://lantern.is' } }) }, [`${MANIFEST_FILE}: author.url must be on the homepage's domain, lanternshopping.com`]],
  ['a manifest with no author name is reported', { [MANIFEST_FILE]: json({ ...MANIFEST, author: { url: 'https://lanternshopping.com' } }) }, [`${MANIFEST_FILE}: author.name is missing`]],
  ['a manifest author named only Lantern is reported', { [MANIFEST_FILE]: json({ ...MANIFEST, author: { ...MANIFEST.author, name: 'Lantern' } }) }, [`${MANIFEST_FILE}: author.name must not be only "Lantern", the name of another listing in Claude's directory`]],
  ['a homepage that is not https is reported', { [MANIFEST_FILE]: json({ ...MANIFEST, homepage: 'http://lanternshopping.com' }) }, [`${MANIFEST_FILE}: homepage must be an https address`]],
  ['a connector declared in the manifest is reported', { [MANIFEST_FILE]: json({ ...MANIFEST, mcpServers: { other: { type: 'http', url: 'https://example.com/mcp' } } }) }, [`${MANIFEST_FILE}: mcpServers must not be set here, the connector lives in .mcp.json`]],
  ['a description over Perplexity\'s 1024 characters is reported', { [MANIFEST_FILE]: json({ ...MANIFEST, description: 'x'.repeat(1025) }) }, [`${MANIFEST_FILE}: description exceeds 1024 characters, the most Perplexity accepts`]],
  ['a description of exactly 1024 characters passes', { [MANIFEST_FILE]: json({ ...MANIFEST, description: 'x'.repeat(1024) }) }, []],

  ['a second connector is reported', { [CONNECTOR_FILE]: json({ mcpServers: { ...CONNECTOR.mcpServers, other: { type: 'http', url: 'https://example.com/mcp' } } }) }, [`${CONNECTOR_FILE}: mcpServers must hold exactly one server, named lantern-promos`]],
  ['a connector address with a variable is reported', { [CONNECTOR_FILE]: json({ mcpServers: { 'lantern-promos': { type: 'http', url: '${PROMOS_MCP_URL:-https://mcp.lanternshopping.com/mcp}' } } }) }, [`${CONNECTOR_FILE}: the server url must be ${MCP_URL}`]],
  ['a connector that is not http is reported', { [CONNECTOR_FILE]: json({ mcpServers: { 'lantern-promos': { type: 'sse', url: MCP_URL } } }) }, [`${CONNECTOR_FILE}: the server type must be http`]],
  ['a connector under another name is reported', { [CONNECTOR_FILE]: json({ mcpServers: { promos: { type: 'http', url: MCP_URL } } }) }, [`${CONNECTOR_FILE}: mcpServers must hold exactly one server, named lantern-promos`]],

  ['a missing icon is reported', { [ICON_FILE]: null }, [`${ICON_FILE}: file is missing`]],
  ['an icon that is not a PNG is reported', { [ICON_FILE]: 'this is not a png file at all, only some text' }, [`${ICON_FILE}: not a PNG`]],
  ['an icon that is not square is reported', { [ICON_FILE]: pngHeader(1024, 512) }, [`${ICON_FILE}: must be square, found 1024 by 512`]],
  ['an icon under 512 pixels is reported', { [ICON_FILE]: pngHeader(256, 256) }, [`${ICON_FILE}: must be 512 to 2048 pixels wide, found 256`]],
  ['an icon over 2048 pixels is reported', { [ICON_FILE]: pngHeader(4096, 4096) }, [`${ICON_FILE}: must be 512 to 2048 pixels wide, found 4096`]],
  ['an icon of 2 MB or more is reported', { [ICON_FILE]: Buffer.concat([pngHeader(1024, 1024), Buffer.alloc(2 * 1024 * 1024)]) }, [`${ICON_FILE}: must be under 2 MB`]],

  ['a listing README under 40 words is reported', { [README_FILE]: 'Too short.\n' }, [`${README_FILE}: needs at least 40 words, found 2`]],
  ['a listing README with two example prompts is reported', { [README_FILE]: `${WORDS}${EXAMPLES.replace('- "Prompt three."\n', '')}${COMMISSIONS}` }, [`${README_FILE}: needs an "Example prompts" section with at least 3 quoted prompts, found 2`]],
  ['a listing README with no example prompts section is reported', { [README_FILE]: `${WORDS}${COMMISSIONS}` }, [`${README_FILE}: needs an "Example prompts" section with at least 3 quoted prompts, found 0`]],
  ['quoted text outside the example prompts section does not count', { [README_FILE]: `${WORDS}\n## Example prompts\n\n- "One."\n\n## Other\n\n- "Two."\n- "Three."\n${COMMISSIONS}` }, [`${README_FILE}: needs an "Example prompts" section with at least 3 quoted prompts, found 1`]],
  ['a listing README with no affiliate commissions section is reported', { [README_FILE]: `${WORDS}${EXAMPLES}` }, [`${README_FILE}: needs an "Affiliate commissions" section that says links can earn a commission`]],
  ['an affiliate commissions section that never mentions a commission is reported', { [README_FILE]: `${WORDS}${EXAMPLES}\n## Affiliate commissions\n\nNothing here.\n` }, [`${README_FILE}: needs an "Affiliate commissions" section that says links can earn a commission`]],
  ['a missing listing README is reported', { [README_FILE]: null }, [`${README_FILE}: file is missing`]],

  ['a skill folder with no SKILL.md is reported, and its tools count as unnamed', { [SKILL_FILE]: null, [`${PLUGIN}/skills/find-things/notes.md`]: 'x\n' }, [
    `${PLUGIN}/skills/find-things: skill folder has no SKILL.md`,
    ...TOOLS.map((tool) => `${PLUGIN}/skills: no skill names the tool ${tool}`),
  ]],
  ['a skill with no frontmatter is reported', { [SKILL_FILE]: `# Title\n\n${ALL_TOOLS}\n` }, [`${SKILL_FILE}: missing frontmatter`]],
  ['a skill whose name differs from its folder is reported', { [SKILL_FILE]: skill('other-name', 'Use when someone is buying something online.') }, [`${SKILL_FILE}: name must equal folder name`]],
  ['a skill description that does not start with Use when is reported', { [SKILL_FILE]: skill('find-things', 'Helps with shopping.') }, [`${SKILL_FILE}: description must start with "Use when"`]],
  ['an unquoted skill description with a colon and a space is reported', { [SKILL_FILE]: skill('find-things', 'Use when shopping online: buying things.') }, [`${SKILL_FILE}: an unquoted description must not contain a colon followed by a space`]],
  ['a skill description over 200 characters is reported', { [SKILL_FILE]: skill('find-things', `Use when ${'x'.repeat(200)}`) }, [`${SKILL_FILE}: description exceeds 200 characters`]],
  ['a skill with no description is reported', { [SKILL_FILE]: `---\nname: find-things\n---\n\n# Title\n\n${ALL_TOOLS}\n` }, [`${SKILL_FILE}: missing description`]],
  ['a quoted skill description may hold a colon and a space', { [SKILL_FILE]: skill('find-things', '"Use when shopping online: buying things."') }, []],
  ['a skill link to lantern.is is reported, because the listing is on another domain', { [SKILL_FILE]: skill('find-things', 'Use when someone is buying something online.', `Show the Terms (https://lantern.is/shopper-terms). ${ALL_TOOLS}`) }, [`${SKILL_FILE}: links to lantern.is, use lanternshopping.com like the rest of the listing`]],
  ['a skill link to lanternshopping.com passes', { [SKILL_FILE]: skill('find-things', 'Use when someone is buying something online.', `Show the Terms (https://lanternshopping.com/terms). ${ALL_TOOLS}`) }, []],
  ['a skill saved with Windows line endings is read like any other', { [SKILL_FILE]: skill('find-things', 'Use when someone is buying something online.').replaceAll('\n', '\r\n') }, []],

  ['a command with no frontmatter is reported', { [COMMAND_FILE]: 'Call `find_deals`.\n' }, [`${COMMAND_FILE}: missing frontmatter`]],
  ['a command with an empty description is reported', { [COMMAND_FILE]: '---\ndescription:\n---\n\nCall `find_deals`.\n' }, [`${COMMAND_FILE}: missing description`]],

  ['a tool the pinned list does not have is reported', { [COMMAND_FILE]: command('Call `find_coupon_codes`.') }, [`${COMMAND_FILE}: find_coupon_codes is not a tool in scripts/tools.mjs`]],
  ['a tool named with its connector prefix is still checked', { [COMMAND_FILE]: command('Call `mcp__plugin_lantern-promos_lantern-promos__find_everything`.') }, [`${COMMAND_FILE}: find_everything is not a tool in scripts/tools.mjs`]],
  ['a pinned tool named with its connector prefix passes', { [COMMAND_FILE]: command('Call `mcp__plugin_lantern-promos_lantern-promos__find_deals`.') }, []],
  ['a pinned tool that no skill names is reported', { [SKILL_FILE]: skill('find-things', 'Use when someone is buying something online.', callTools(TOOLS.filter((tool) => tool !== 'get_apply_link'))) }, [`${PLUGIN}/skills: no skill names the tool get_apply_link`]],
  ['a card tool is not a tool the wording may name', { [COMMAND_FILE]: command('Call `send_offer_feedback`.') }, [`${COMMAND_FILE}: send_offer_feedback is not a tool in scripts/tools.mjs`]],

  ['a plugin.json at the plugin root is reported, since Perplexity would read it first', { [`${PLUGIN}/plugin.json`]: json(MANIFEST) }, [`${PLUGIN}/plugin.json: must not exist, Perplexity would read it in place of .claude-plugin/plugin.json`]],
  ['an mcp.json at the plugin root is reported', { [`${PLUGIN}/mcp.json`]: json(CONNECTOR) }, [`${PLUGIN}/mcp.json: must not exist, the connector lives in .mcp.json`]],
  ['more skills than Perplexity accepts is reported', manySkills(32), [`${PLUGIN}: holds 33 skills, Perplexity accepts up to 32`]],
  ['as many skills as Perplexity accepts passes', manySkills(31), []],
  ['more files than Perplexity accepts is reported', manyFiles(995), [`${PLUGIN}: holds 1001 files, Perplexity accepts up to 1000`]],
  ['as many files as Perplexity accepts passes', manyFiles(994), []],
  ['a plugin larger than Perplexity accepts is reported', { [`${PLUGIN}/assets/large.bin`]: Buffer.alloc(20 * 1000 * 1000) }, [`${PLUGIN}: is over 20000000 bytes, more than Perplexity accepts`]],

  ['the root copies set by hand pass when they match', ROOT_COPIES, []],
  ['a missing root plugin.json is reported', { ...ROOT_COPIES, 'plugin.json': null }, [`plugin.json: must be a copy of ${MANIFEST_FILE}, run npm run sync:root`]],
  ['a root plugin.json that differs is reported', { ...ROOT_COPIES, 'plugin.json': json({ ...MANIFEST, version: '0.2.0' }) }, [`plugin.json: must be a copy of ${MANIFEST_FILE}, run npm run sync:root`]],
  ['a root mcp.json that differs is reported', { ...ROOT_COPIES, 'mcp.json': json({ mcpServers: {} }) }, [`mcp.json: must be a copy of ${CONNECTOR_FILE}, run npm run sync:root`]],
  ['a missing root skill is reported', { ...ROOT_COPIES, 'skills/find-things/SKILL.md': null }, [`skills/find-things/SKILL.md: must be a copy of ${SKILL_FILE}, run npm run sync:root`]],
  ['a root skill that differs is reported', { ...ROOT_COPIES, 'skills/find-things/SKILL.md': skill('find-things', 'Use when shopping.') }, [`skills/find-things/SKILL.md: must be a copy of ${SKILL_FILE}, run npm run sync:root`]],
  ['a root skill file the plugin does not have is reported', { ...ROOT_COPIES, 'skills/old-skill/SKILL.md': 'x\n' }, [`skills/old-skill/SKILL.md: is not in ${PLUGIN}/skills, run npm run sync:root`]],

  ['a missing gemini-extension.json is reported', { [GEMINI_FILE]: null }, [`${GEMINI_FILE}: file is missing`]],
  ['a gemini-extension.json that is not valid JSON is a problem, not a crash', { [GEMINI_FILE]: '{ "name": ' }, [`${GEMINI_FILE}: not a valid JSON object`]],
  ['a Gemini extension name that differs from the marketplace entry is reported', { [GEMINI_FILE]: json({ ...GEMINI, name: 'promos' }) }, [`${GEMINI_FILE}: name must equal the marketplace entry name`]],
  ['a Gemini extension with no description is reported', { [GEMINI_FILE]: json({ ...GEMINI, description: undefined }) }, [`${GEMINI_FILE}: description is missing`]],
  ['a Gemini extension version that differs from the plugin is reported', { [GEMINI_FILE]: json({ ...GEMINI, version: '0.2.0' }) }, [`${GEMINI_FILE}: version must equal the version in ${MANIFEST_FILE}`]],
  ['a Gemini extension with a second server is reported', { [GEMINI_FILE]: json({ ...GEMINI, mcpServers: { ...GEMINI.mcpServers, other: { type: 'http', url: 'https://example.com/mcp' } } }) }, [`${GEMINI_FILE}: mcpServers must hold exactly one server, named lantern-promos`]],
  ['a Gemini extension with no servers is reported', { [GEMINI_FILE]: json({ ...GEMINI, mcpServers: undefined }) }, [`${GEMINI_FILE}: mcpServers must hold exactly one server, named lantern-promos`]],
  ['a Gemini server on the deprecated httpUrl field is reported', { [GEMINI_FILE]: json({ ...GEMINI, mcpServers: { 'lantern-promos': { httpUrl: MCP_URL } } }) }, [`${GEMINI_FILE}: the server must set only type, to http, and url, to ${MCP_URL}`]],
  ['a Gemini server with no type is reported', { [GEMINI_FILE]: json({ ...GEMINI, mcpServers: { 'lantern-promos': { url: MCP_URL } } }) }, [`${GEMINI_FILE}: the server must set only type, to http, and url, to ${MCP_URL}`]],
  ['a Gemini server that is not http is reported', { [GEMINI_FILE]: json({ ...GEMINI, mcpServers: { 'lantern-promos': { type: 'sse', url: MCP_URL } } }) }, [`${GEMINI_FILE}: the server must set only type, to http, and url, to ${MCP_URL}`]],
  ['a Gemini server at another address is reported', { [GEMINI_FILE]: json({ ...GEMINI, mcpServers: { 'lantern-promos': { type: 'http', url: 'https://example.com/mcp' } } }) }, [`${GEMINI_FILE}: the server must set only type, to http, and url, to ${MCP_URL}`]],
  ['a Gemini server with a field beside type and url is reported', { [GEMINI_FILE]: json({ ...GEMINI, mcpServers: { 'lantern-promos': { type: 'http', url: MCP_URL, headers: { 'x-source': 'gemini' } } } }) }, [`${GEMINI_FILE}: the server must set only type, to http, and url, to ${MCP_URL}`]],
  ['a Gemini server that is not an object is reported', { [GEMINI_FILE]: json({ ...GEMINI, mcpServers: { 'lantern-promos': MCP_URL } }) }, [`${GEMINI_FILE}: the server must set only type, to http, and url, to ${MCP_URL}`]],

  ['a missing Antigravity manifest is reported', { [AG_FILE]: null }, [`${AG_FILE}: file is missing`]],
  ['an Antigravity manifest that is not valid JSON is a problem, not a crash', { [AG_FILE]: '{ "name": ' }, [`${AG_FILE}: not a valid JSON object`]],
  ['a field Antigravity does not accept is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, privacyPolicyUrl: 'https://lantern.is/shopper-privacy' }) }, [`${AG_FILE}: privacyPolicyUrl is not a field Antigravity accepts`]],
  ['an Antigravity name that differs from the marketplace entry is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, name: 'promos' }) }, [`${AG_FILE}: name must equal the marketplace entry name`]],
  ['an Antigravity manifest with no displayName is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, displayName: undefined }) }, [`${AG_FILE}: displayName is missing`]],
  ['an Antigravity manifest with no description is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, description: undefined }) }, [`${AG_FILE}: description is missing`]],
  ['an Antigravity description under 120 characters is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, description: 'x'.repeat(119) }) }, [`${AG_FILE}: description must be 120 to 160 characters, found 119`]],
  ['an Antigravity description over 160 characters is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, description: 'x'.repeat(161) }) }, [`${AG_FILE}: description must be 120 to 160 characters, found 161`]],
  ['an Antigravity description of exactly 120 characters passes', { [AG_FILE]: json({ ...ANTIGRAVITY, description: 'x'.repeat(120) }) }, []],
  ['an Antigravity description of exactly 160 characters passes', { [AG_FILE]: json({ ...ANTIGRAVITY, description: 'x'.repeat(160) }) }, []],
  ['an Antigravity version that differs from the plugin is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, version: '0.2.0' }) }, [`${AG_FILE}: version must equal the version in ${MANIFEST_FILE}`]],
  ['an Antigravity manifest with no author name is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, author: { url: 'https://lantern.is' } }) }, [`${AG_FILE}: author.name is missing`]],
  ['an Antigravity author address that is not https is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, author: { name: 'Lantern', url: 'http://lantern.is' } }) }, [`${AG_FILE}: author.url must be an https address`]],
  ['an Antigravity homepage that is not https is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, homepage: undefined }) }, [`${AG_FILE}: homepage must be an https address`]],
  ['an Antigravity repository that is not https is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, repository: 'git@github.com:lanterninc/lantern-promos-plugin.git' }) }, [`${AG_FILE}: repository must be an https address`]],
  ['more than 3 suggested prompts are reported', { [AG_FILE]: json({ ...ANTIGRAVITY, suggestedPrompts: ['a', 'b', 'c', 'd'] }) }, [`${AG_FILE}: suggestedPrompts must hold 1 to 3 prompts`]],
  ['no suggested prompts is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, suggestedPrompts: [] }) }, [`${AG_FILE}: suggestedPrompts must hold 1 to 3 prompts`]],
  ['a blank suggested prompt is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, suggestedPrompts: ['Find a code.', ' '] }) }, [`${AG_FILE}: suggestedPrompts must hold 1 to 3 prompts`]],
  ['an Antigravity manifest with no logo is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, logo: undefined }) }, [`${AG_FILE}: logo is missing`]],
  // The OpenAI plugin uses the same logo, so it reports the same file.
  ['a logo file that does not exist is reported', { [LOGO_FILE]: null }, [
    `${AG_FILE}: logo assets/logo.svg is not a file in the repo`,
    `${OPENAI_FILE}: interface.logo ./assets/logo.svg is not a file in the repo`,
    `${OPENAI_FILE}: interface.composerIcon ./assets/logo.svg is not a file in the repo`,
  ]],
  ['a logo outside the repo is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, logo: '../logo.svg' }) }, [`${AG_FILE}: logo ../logo.svg is not a file in the repo`]],
  ['a logo of a type Antigravity does not take is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, logo: 'assets/logo.gif' }), 'assets/logo.gif': 'GIF89a\n' }, [`${AG_FILE}: logo must be one of svg, png, jpg, jpeg, webp`]],
  ['an SVG logo that is not square is reported', { [LOGO_FILE]: '<svg viewBox="0 0 200 100" xmlns="http://www.w3.org/2000/svg"></svg>\n' }, [
    `${AG_FILE}: logo must have a square viewBox`,
    `${OPENAI_FILE}: interface.logo must have a square viewBox`,
    `${OPENAI_FILE}: interface.composerIcon must have a square viewBox`,
  ]],
  ['an SVG logo with no viewBox is reported', { [LOGO_FILE]: '<svg width="128" height="128" xmlns="http://www.w3.org/2000/svg"></svg>\n' }, [
    `${AG_FILE}: logo must have a square viewBox`,
    `${OPENAI_FILE}: interface.logo must have a square viewBox`,
    `${OPENAI_FILE}: interface.composerIcon must have a square viewBox`,
  ]],
  ['a PNG logo of 128 pixels passes', { [AG_FILE]: json({ ...ANTIGRAVITY, logo: 'assets/logo.png' }), 'assets/logo.png': pngHeader(128, 128) }, []],
  ['a PNG logo under 128 pixels is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, logo: 'assets/logo.png' }), 'assets/logo.png': pngHeader(64, 64) }, [`${AG_FILE}: logo must be at least 128 pixels wide, found 64`]],
  ['a PNG logo that is not square is reported', { [AG_FILE]: json({ ...ANTIGRAVITY, logo: 'assets/logo.png' }), 'assets/logo.png': pngHeader(256, 128) }, [`${AG_FILE}: logo must be square, found 256 by 128`]],
  ['a missing mcp_config.json is reported', { [AG_CONNECTOR_FILE]: null }, [`${AG_CONNECTOR_FILE}: file is missing`]],
  ['an Antigravity connector under another name is reported', { [AG_CONNECTOR_FILE]: json({ mcpServers: { promos: { url: MCP_URL } } }) }, [`${AG_CONNECTOR_FILE}: mcpServers must hold exactly one server, named lantern-promos`]],
  ['an Antigravity connector at another address is reported', { [AG_CONNECTOR_FILE]: json({ mcpServers: { 'lantern-promos': { url: 'https://example.com/mcp' } } }) }, [`${AG_CONNECTOR_FILE}: the server must set only url, to ${MCP_URL}`]],
  ['an Antigravity connector with a field beside url is reported', { [AG_CONNECTOR_FILE]: json({ mcpServers: { 'lantern-promos': { url: MCP_URL, oauth: { clientId: 'x' } } } }) }, [`${AG_CONNECTOR_FILE}: the server must set only url, to ${MCP_URL}`]],

  ['a missing OpenAI manifest is reported', { [OPENAI_FILE]: null }, [`${OPENAI_FILE}: file is missing`]],
  ['an OpenAI manifest that is not valid JSON is a problem, not a crash', { [OPENAI_FILE]: '{ "name": ' }, [`${OPENAI_FILE}: not a valid JSON object`]],
  ['another file in .codex-plugin is reported', { '.codex-plugin/icon.png': pngHeader(512, 512) }, ['.codex-plugin/icon.png: must not be here, .codex-plugin/ holds only plugin.json']],
  ['an OpenAI name that differs from the marketplace entry is reported', { [OPENAI_FILE]: openai({}, { name: 'promos' }) }, [`${OPENAI_FILE}: name must equal the marketplace entry name`]],
  ['an OpenAI version that differs from the plugin is reported', { [OPENAI_FILE]: openai({}, { version: '0.2.0' }) }, [`${OPENAI_FILE}: version must equal the version in ${MANIFEST_FILE}`]],
  ['an OpenAI manifest with no description is reported', { [OPENAI_FILE]: openai({}, { description: undefined }) }, [`${OPENAI_FILE}: description is missing`]],
  ['an OpenAI description over 1024 characters is reported', { [OPENAI_FILE]: openai({}, { description: 'x'.repeat(1025) }) }, [`${OPENAI_FILE}: description exceeds 1024 characters`]],
  ['an OpenAI description of exactly 1024 characters passes', { [OPENAI_FILE]: openai({}, { description: 'x'.repeat(1024) }) }, []],
  ['an OpenAI manifest with no author name is reported', { [OPENAI_FILE]: openai({}, { author: { url: 'https://lanternshopping.com' } }) }, [`${OPENAI_FILE}: author.name is missing`]],
  ['an OpenAI homepage that is not https is reported', { [OPENAI_FILE]: openai({}, { homepage: 'http://lanternshopping.com' }) }, [`${OPENAI_FILE}: homepage must be an https address`]],
  ['skills that point anywhere but the root skills folder are reported', { [OPENAI_FILE]: openai({}, { skills: './plugins/lantern-promos/skills/' }) }, [`${OPENAI_FILE}: skills must be ./skills/`]],
  ['a connector path other than the root .mcp.json is reported', { [OPENAI_FILE]: openai({}, { mcpServers: './mcp.json' }) }, [`${OPENAI_FILE}: mcpServers must be ./.mcp.json`]],
  ['an OpenAI manifest that names Claude is reported', { [OPENAI_FILE]: openai({ longDescription: 'Claude finds codes.' }) }, [`${OPENAI_FILE}: must not name Claude, OpenAI asks for provider-neutral text`]],
  ['an OpenAI manifest with no listing is reported', { [OPENAI_FILE]: json({ ...OPENAI, interface: undefined }) }, [`${OPENAI_FILE}: interface is missing`]],
  ['a display name over 30 characters is reported', { [OPENAI_FILE]: openai({ displayName: 'x'.repeat(31) }) }, [`${OPENAI_FILE}: interface.displayName exceeds 30 characters, found 31`]],
  ['a display name of exactly 30 characters passes', { [OPENAI_FILE]: openai({ displayName: 'x'.repeat(30) }) }, []],
  ['a subtitle over 30 characters is reported', { [OPENAI_FILE]: openai({ shortDescription: 'x'.repeat(31) }) }, [`${OPENAI_FILE}: interface.shortDescription exceeds 30 characters, found 31`]],
  ['a subtitle on two lines is reported', { [OPENAI_FILE]: openai({ shortDescription: 'Codes\nand deals' }) }, [`${OPENAI_FILE}: interface.shortDescription must fit on one line`]],
  ['a listing with no long description is reported', { [OPENAI_FILE]: openai({ longDescription: undefined }) }, [`${OPENAI_FILE}: interface.longDescription is missing`]],
  ['a long description over 4000 characters is reported', { [OPENAI_FILE]: openai({ longDescription: 'x'.repeat(4001) }) }, [`${OPENAI_FILE}: interface.longDescription exceeds 4000 characters, found 4001`]],
  ['a listing with no developer name is reported', { [OPENAI_FILE]: openai({ developerName: ' ' }) }, [`${OPENAI_FILE}: interface.developerName is missing`]],
  ['a category OpenAI does not have is reported', { [OPENAI_FILE]: openai({ category: 'Shopping' }) }, [`${OPENAI_FILE}: interface.category must be one of ${OPENAI_CATEGORIES}`]],
  ['no capabilities is reported', { [OPENAI_FILE]: openai({ capabilities: [] }) }, [`${OPENAI_FILE}: interface.capabilities must hold 1 to 20 labels of up to 120 characters`]],
  ['more than 20 capabilities are reported', { [OPENAI_FILE]: openai({ capabilities: Array.from({ length: 21 }, (_, index) => `Capability ${index}`) }) }, [`${OPENAI_FILE}: interface.capabilities must hold 1 to 20 labels of up to 120 characters`]],
  ['a capability over 120 characters is reported', { [OPENAI_FILE]: openai({ capabilities: ['x'.repeat(121)] }) }, [`${OPENAI_FILE}: interface.capabilities must hold 1 to 20 labels of up to 120 characters`]],
  ['a listing with no support address is reported', { [OPENAI_FILE]: openai({ supportURL: undefined }) }, [`${OPENAI_FILE}: interface.supportURL must be an https address`]],
  ['an OpenAI author address on another domain than the homepage is reported', { [OPENAI_FILE]: openai({}, { author: { name: 'Lantern', url: 'https://lantern.is' } }) }, [`${OPENAI_FILE}: author.url must be on the homepage's domain, lanternshopping.com`]],
  ['an OpenAI privacy address on another domain than the homepage is reported', { [OPENAI_FILE]: openai({ privacyPolicyURL: 'https://lantern.is/shopper-privacy' }) }, [`${OPENAI_FILE}: interface.privacyPolicyURL must be on the homepage's domain, lanternshopping.com`]],
  ['an OpenAI terms address on another domain than the homepage is reported', { [OPENAI_FILE]: openai({ termsOfServiceURL: 'https://lantern.is/shopper-terms' }) }, [`${OPENAI_FILE}: interface.termsOfServiceURL must be on the homepage's domain, lanternshopping.com`]],
  ['an OpenAI support address may be on another domain, since the contact page is on lantern.is', { [OPENAI_FILE]: openai({ supportURL: 'https://lantern.is/contact' }) }, []],
  ['a terms address that is not https is reported', { [OPENAI_FILE]: openai({ termsOfServiceURL: 'http://lantern.is/shopper-terms' }) }, [`${OPENAI_FILE}: interface.termsOfServiceURL must be an https address`]],
  ['more than 3 OpenAI prompts are reported', { [OPENAI_FILE]: openai({ defaultPrompt: ['a', 'b', 'c', 'd'] }) }, [`${OPENAI_FILE}: interface.defaultPrompt must hold 1 to 3 one-line prompts of up to 128 characters, with no @ mention`]],
  ['an OpenAI prompt over 128 characters is reported', { [OPENAI_FILE]: openai({ defaultPrompt: ['x'.repeat(129)] }) }, [`${OPENAI_FILE}: interface.defaultPrompt must hold 1 to 3 one-line prompts of up to 128 characters, with no @ mention`]],
  ['an OpenAI prompt with an @ mention is reported', { [OPENAI_FILE]: openai({ defaultPrompt: ['@Lantern Shopping find a code.'] }) }, [`${OPENAI_FILE}: interface.defaultPrompt must hold 1 to 3 one-line prompts of up to 128 characters, with no @ mention`]],
  ['a brand color that is not #RRGGBB is reported', { [OPENAI_FILE]: openai({ brandColor: 'orange' }) }, [`${OPENAI_FILE}: interface.brandColor must be a #RRGGBB color with at least 2:1 contrast against white`]],
  ['a brand color too light to read on white is reported', { [OPENAI_FILE]: openai({ brandColor: '#FFFF00' }) }, [`${OPENAI_FILE}: interface.brandColor must be a #RRGGBB color with at least 2:1 contrast against white`]],
  ['a listing with no brand color passes', { [OPENAI_FILE]: openai({ brandColor: undefined }) }, []],
  ['a listing with no logo is reported', { [OPENAI_FILE]: openai({ logo: undefined }) }, [`${OPENAI_FILE}: interface.logo is missing`]],
  ['an icon path that does not start with ./ is reported', { [OPENAI_FILE]: openai({ composerIcon: 'assets/logo.svg' }) }, [`${OPENAI_FILE}: interface.composerIcon must start with ./`]],
  ['an icon file that does not exist is reported', { [OPENAI_FILE]: openai({ composerIcon: './assets/missing.svg' }) }, [`${OPENAI_FILE}: interface.composerIcon ./assets/missing.svg is not a file in the repo`]],
  ['an icon of a type OpenAI does not take is reported', { [OPENAI_FILE]: openai({ logo: './assets/logo.gif' }), 'assets/logo.gif': 'GIF89a\n' }, [`${OPENAI_FILE}: interface.logo must be one of svg, png, jpg, jpeg, webp`]],
  ['an SVG icon under 48 wide is reported', { [OPENAI_FILE]: openai({ logo: './assets/small.svg' }), 'assets/small.svg': '<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg"></svg>\n' }, [`${OPENAI_FILE}: interface.logo must have a viewBox at least 48 wide, found 32`]],
  ['a PNG icon of 48 pixels passes', { [OPENAI_FILE]: openai({ logo: './assets/icon.png' }), 'assets/icon.png': pngHeader(48, 48) }, []],
  ['a PNG icon under 48 pixels is reported', { [OPENAI_FILE]: openai({ logo: './assets/icon.png' }), 'assets/icon.png': pngHeader(32, 32) }, [`${OPENAI_FILE}: interface.logo must be at least 48 pixels wide, found 32`]],
  ['an icon over 5 MiB is reported', { [OPENAI_FILE]: openai({ logo: './assets/icon.png' }), 'assets/icon.png': Buffer.concat([pngHeader(512, 512), Buffer.alloc(5 * 1024 * 1024)]) }, [`${OPENAI_FILE}: interface.logo must be 5242880 bytes or smaller`]],
  ['an OpenAI manifest with no review cases is reported', { [OPENAI_FILE]: openai({}, { extensions: undefined }) }, [
    `${OPENAI_FILE}: extensions.com.openai.review.test_cases.positive must hold 5 cases, each with a description, prompt, tools_triggered and expected_behavior`,
    `${OPENAI_FILE}: extensions.com.openai.review.test_cases.negative must hold 3 cases, each with a description and prompt`,
  ]],
  ['4 positive review cases are reported', { [OPENAI_FILE]: openaiReview({ positive: REVIEW.test_cases.positive.slice(1) }) }, [`${OPENAI_FILE}: extensions.com.openai.review.test_cases.positive must hold 5 cases, each with a description, prompt, tools_triggered and expected_behavior`]],
  ['a positive case with no expected behavior is reported', { [OPENAI_FILE]: openaiReview({ positive: [...REVIEW.test_cases.positive.slice(1), { ...positiveCase(), expected_behavior: undefined }] }) }, [`${OPENAI_FILE}: extensions.com.openai.review.test_cases.positive must hold 5 cases, each with a description, prompt, tools_triggered and expected_behavior`]],
  ['2 negative review cases are reported', { [OPENAI_FILE]: openaiReview({ negative: [NEGATIVE_CASE, NEGATIVE_CASE] }) }, [`${OPENAI_FILE}: extensions.com.openai.review.test_cases.negative must hold 3 cases, each with a description and prompt`]],
  ['a review case that names a tool the pinned list does not have is reported', { [OPENAI_FILE]: openaiReview({ positive: [...REVIEW.test_cases.positive.slice(1), positiveCase('find_deals, find_everything')] }) }, [`${OPENAI_FILE}: extensions.com.openai.review.test_cases.positive names find_everything, which is not a tool in scripts/tools.mjs`]],
  ['a review case that names two pinned tools passes', { [OPENAI_FILE]: openaiReview({ positive: [...REVIEW.test_cases.positive.slice(1), positiveCase('find_store_coupons, get_apply_link')] }) }, []],

  ['a missing root .mcp.json is reported', { [OPENAI_CONNECTOR_FILE]: null }, [`${OPENAI_CONNECTOR_FILE}: file is missing`]],
  ['an OpenAI connector with a second server is reported', { [OPENAI_CONNECTOR_FILE]: json({ mcpServers: { ...OPENAI_CONNECTOR.mcpServers, other: { type: 'http', url: 'https://example.com/mcp' } } }) }, [`${OPENAI_CONNECTOR_FILE}: mcpServers must hold exactly one server, named lanternpromos`]],
  ['an OpenAI connector renamed to lantern-promos is reported, since the directory refuses a renamed server', { [OPENAI_CONNECTOR_FILE]: json({ mcpServers: { 'lantern-promos': OPENAI_CONNECTOR.mcpServers.lanternpromos } }) }, [`${OPENAI_CONNECTOR_FILE}: mcpServers must hold exactly one server, named lanternpromos`]],
  ['an OpenAI connector at another address is reported', { [OPENAI_CONNECTOR_FILE]: openaiServer({ ...OPENAI_CONNECTOR.mcpServers.lanternpromos, url: 'https://example.com/mcp' }) }, [`${OPENAI_CONNECTOR_FILE}: the server must set only type, to http, url, to ${MCP_URL}, and extensions`]],
  ['an OpenAI connector with no type is reported, since Claude Code would skip it', { [OPENAI_CONNECTOR_FILE]: openaiServer({ url: MCP_URL, extensions: OPENAI_CONNECTOR.mcpServers.lanternpromos.extensions }) }, [`${OPENAI_CONNECTOR_FILE}: the server must set only type, to http, url, to ${MCP_URL}, and extensions`]],
  ['an OpenAI connector with headers is reported', { [OPENAI_CONNECTOR_FILE]: openaiServer({ ...OPENAI_CONNECTOR.mcpServers.lanternpromos, headers: { 'x-source': 'openai' } }) }, [`${OPENAI_CONNECTOR_FILE}: the server must set only type, to http, url, to ${MCP_URL}, and extensions`]],
  ['an OpenAI connector with no sign-in setting is reported', { [OPENAI_CONNECTOR_FILE]: openaiServer({ type: 'http', url: MCP_URL }) }, [`${OPENAI_CONNECTOR_FILE}: the server must set only type, to http, url, to ${MCP_URL}, and extensions`]],
  ['an OpenAI connector that declares no sign-in is reported, since ChatGPT would never sign anyone in', { [OPENAI_CONNECTOR_FILE]: openaiAuth({ type: 'none' }) }, [OPENAI_AUTH_PROBLEM]],
  ['an OpenAI connector that requires sign-in is reported, since search needs none', { [OPENAI_CONNECTOR_FILE]: openaiAuth({ ...OPENAI_AUTH, type: 'oauth' }) }, [OPENAI_AUTH_PROBLEM]],
  ['an OpenAI connector that prefers client metadata documents is reported, since the server does not offer them', { [OPENAI_CONNECTOR_FILE]: openaiAuth({ ...OPENAI_AUTH, client: { mode: 'cimd' } }) }, [OPENAI_AUTH_PROBLEM]],
  ['an OpenAI connector that leaves the OAuth endpoints to discovery is reported, since OpenAI wants them in the ZIP', { [OPENAI_CONNECTOR_FILE]: openaiAuth({ type: 'mixed', client: { mode: 'dcr' } }) }, [OPENAI_AUTH_PROBLEM]],
  ['an OpenAI connector with dynamic registration and no registrationUrl is reported', { [OPENAI_CONNECTOR_FILE]: openaiAuth({ ...OPENAI_AUTH, registrationUrl: undefined }) }, [OPENAI_AUTH_PROBLEM]],

  ['a missing Codex marketplace is reported', { [OPENAI_MARKETPLACE_FILE]: null }, [`${OPENAI_MARKETPLACE_FILE}: file is missing`]],
  ['a Codex marketplace with no name is reported', { [OPENAI_MARKETPLACE_FILE]: json({ ...OPENAI_MARKETPLACE, name: undefined }) }, [`${OPENAI_MARKETPLACE_FILE}: name is missing`]],
  ['a Codex marketplace that lists the Claude Code folder is reported', { [OPENAI_MARKETPLACE_FILE]: openaiEntry({ source: { source: 'local', path: `./${PLUGIN}` } }) }, [`${OPENAI_MARKETPLACE_FILE}: plugins must list lantern-promos with a local source at ./, the repo root`]],
  ['a Codex marketplace that does not list the plugin is reported', { [OPENAI_MARKETPLACE_FILE]: json({ ...OPENAI_MARKETPLACE, plugins: [] }) }, [`${OPENAI_MARKETPLACE_FILE}: plugins must list lantern-promos with a local source at ./, the repo root`]],
  ['an install policy Codex does not have is reported', { [OPENAI_MARKETPLACE_FILE]: openaiEntry({ policy: { installation: 'ON', authentication: 'ON_USE' } }) }, [`${OPENAI_MARKETPLACE_FILE}: policy.installation must be one of AVAILABLE, INSTALLED_BY_DEFAULT, NOT_AVAILABLE`]],
  ['a sign-in policy Codex does not have is reported', { [OPENAI_MARKETPLACE_FILE]: openaiEntry({ policy: { installation: 'AVAILABLE' } }) }, [`${OPENAI_MARKETPLACE_FILE}: policy.authentication must be one of ON_INSTALL, ON_USE`]],
  ['a Codex marketplace category OpenAI does not have is reported', { [OPENAI_MARKETPLACE_FILE]: openaiEntry({ category: 'Shopping' }) }, [`${OPENAI_MARKETPLACE_FILE}: category must be one of ${OPENAI_CATEGORIES}`]],

  ['an em dash is reported', { [README_FILE]: `${README}A line ${EM} with a dash.\n` }, [`${README_FILE}: em dash (U+2014)`]],
  ['a dash entity is reported', { [SKILL_FILE]: skill('find-things', 'Use when someone is buying something online.', `Wait 1${EN_ENTITY}2 minutes. ${ALL_TOOLS}`) }, [`${SKILL_FILE}: en dash entity`, `skills/find-things/SKILL.md: en dash entity`]],
  ['an en dash is reported', { [README_FILE]: `${README}Open 9${EN}5.\n` }, [`${README_FILE}: en dash (U+2013)`]],
  ['an em dash entity is reported', { [SKILL_FILE]: skill('find-things', 'Use when someone is buying something online.', `Wait${EM_ENTITY}then call. ${ALL_TOOLS}`) }, [`${SKILL_FILE}: em dash entity`, `skills/find-things/SKILL.md: em dash entity`]],
  ['a numbered em dash entity is reported', { [SKILL_FILE]: skill('find-things', 'Use when someone is buying something online.', `Wait${EM_ENTITY_NUMBERED}then call. ${ALL_TOOLS}`) }, [`${SKILL_FILE}: em dash entity`, `skills/find-things/SKILL.md: em dash entity`]],
  ['a hex en dash entity is reported', { [SKILL_FILE]: skill('find-things', 'Use when someone is buying something online.', `Wait 1${EN_ENTITY_HEX}2 minutes. ${ALL_TOOLS}`) }, [`${SKILL_FILE}: en dash entity`, `skills/find-things/SKILL.md: en dash entity`]],
];

for (const [name, changes, expected] of CASES) {
  test(name, () => {
    assert.deepEqual(messages(makeRepo(changes)), expected);
  });
}

test('a problem carries the line it was found on', () => {
  const root = makeRepo({ [README_FILE]: `${WORDS}A line ${EM} with a dash.\n${EXAMPLES}${COMMISSIONS}` });
  assert.deepEqual(validate(root), [{ file: README_FILE, line: 2, message: 'em dash (U+2014)' }]);
});

test('the command prints each problem and exits 1', () => {
  const root = makeRepo({ [README_FILE]: 'Too short.\n' });
  const run = spawnSync(process.execPath, [SCRIPT, root], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.equal(run.stdout, `${README_FILE}:1: needs at least 40 words, found 2\n`);
});

test('the command exits 0 on a repo with no problems', () => {
  const run = spawnSync(process.execPath, [SCRIPT, makeRepo()], { encoding: 'utf8' });
  assert.equal(run.status, 0);
  assert.equal(run.stdout, 'No problems found.\n');
});

test('this repo has no problems', () => {
  assert.deepEqual(validate(REPO_ROOT), []);
});

test('the command still runs when it is started through a symlinked folder', () => {
  const holder = mkdtempSync(join(tmpdir(), 'promos-plugin-link-'));
  roots.push(holder);
  const link = join(holder, 'repo');
  symlinkSync(REPO_ROOT, link);
  const root = makeRepo({ [README_FILE]: 'Too short.\n' });
  const run = spawnSync(process.execPath, [join(link, 'scripts/validate.mjs'), root], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.equal(run.stdout, `${README_FILE}:1: needs at least 40 words, found 2\n`);
});
