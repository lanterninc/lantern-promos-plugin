# Publishing

The plugin installs straight from this repo, so what is on `main` is what shoppers get.

## Every change

```bash
npm test
npm run validate
npm run check:live
claude plugin validate .
claude plugin validate ./plugins/lantern-promos
gemini extensions validate .
```

Then run the steps in [e2e-checklist.md](e2e-checklist.md) with `claude --plugin-dir ./plugins/lantern-promos`.

## Claude directory listing

Submit at https://claude.ai/directory/manage as a **Plugin bundle**: source `lanterninc/lantern-promos-plugin`, path `plugins/lantern-promos`. A Claude org Owner, or a role with the Directory permission, submits.

- One submission is allowed per repo and folder, so later versions update this one.
- The listing is read from `plugins/lantern-promos/.claude-plugin/plugin.json` (`displayName`, `description`, `privacyPolicyUrl`), the `icon.png` beside it, and `plugins/lantern-promos/README.md`.
- The directory refuses a connector address it cannot read for certain, such as one with a variable in it. `npm run validate` fails on anything but the one fixed address.
- Bump `version` in `plugin.json` for every listing update.
- Once the plugin is listed, change the "Using Claude on the web, desktop or phone?" paragraph in the listing README to the directory install.

## Perplexity

Perplexity installs the plugin folder as it is. With no `plugin.json` at a package's root, it reads `.claude-plugin/plugin.json`, so this repo keeps one manifest for both. It needs only `name` from the manifest, and a `description` of up to 1,024 characters. It takes the connector from `.mcp.json` and the skills from `skills/`. Perplexity plugins carry skills and connectors, not commands, so `/lantern-promos:codes` and `/lantern-promos:deals` work in Claude Code only. The skills cover the same requests.

`npm run validate` checks Perplexity's limits: up to 32 skills, 1,000 files and 20 MB in the plugin folder. It also checks that no `plugin.json` or `mcp.json` sits at the folder's root, where Perplexity would read it ahead of the Claude Code files.

### The repo's own address

Perplexity imports only what sits at the root of the address you paste, so the repo's root holds copies of the plugin's files: `plugin.json` (of `.claude-plugin/plugin.json`), `mcp.json` (of `.mcp.json`) and `skills/`. Without them, the repo's address fails with "The bundle must contain one readable plugin.json at its root". They have to be real copies, which was tried on a Perplexity account: it ignores manifest fields that point into `plugins/lantern-promos/`, and it does not follow symbolic links. Claude Code installs from `plugins/lantern-promos/` and does not read these root copies.

After changing the plugin's manifest, connector or skills, run `npm run sync:root`. `npm run validate` fails while any copy differs from its source. The commands are not copied, since Perplexity has none.

### Installing

To install it for yourself, open **Plugins**, select **Add custom**, then **Import plugin from GitHub**, and paste `https://github.com/lanterninc/lantern-promos-plugin`. The folder's address, `https://github.com/lanterninc/lantern-promos-plugin/tree/main/plugins/lantern-promos`, works too. Only public repos can be imported. A branch name in the address cannot hold a slash, which Perplexity reads as a folder. If Perplexity answers "A plugin with this name already exists in this scope", the plugin is already installed, so delete it under **Plugins** before importing it again. To install it for an organization, an admin uploads a `.zip` under **Organization settings**, **Plugins and skills**, **Upload plugin**:

```bash
cd plugins && zip -r ../lantern-promos.zip lantern-promos -x '*.DS_Store'
```

To update an uploaded plugin, open it, select **More actions**, then **Replace file**.

- Perplexity shows the plugin as `lantern-promos` with a generic icon and "by lanterninc", since it reads neither `displayName`, `icon.png` nor `author`.
- Perplexity's Discover tab lists only plugins Perplexity publishes, and it has no submission process for others yet.
- A plugin with skills needs a Perplexity plan that includes Perplexity Computer.
- In an organization, members need an admin to allow personal plugins and custom connectors.

## Gemini

Google takes Lantern Promos in two places.

- **The Gemini app** takes the live server as a connected app, which Google reviews. No file in this repo is involved. The steps and the listing text are in [gemini-connected-app.md](gemini-connected-app.md).
- **Gemini CLI** installs this repo as an extension, described below.

### Gemini CLI

Gemini CLI installs a repo's root as the extension. It reads `gemini-extension.json` there, which names the connector, and loads the skills from the root copy in `skills/`, the same one Perplexity reads. Its commands are TOML files, so `/lantern-promos:codes` and `/lantern-promos:deals` do not carry over. The skills cover the same requests.

```bash
gemini extensions install https://github.com/lanterninc/lantern-promos-plugin
```

`npm run validate` checks that `gemini-extension.json` keeps the plugin's name and version and declares the connector the way `.mcp.json` does: `"type": "http"` and the one fixed address. Gemini CLI 0.72 warns that its older `httpUrl` field is deprecated. Bump the extension's `version` with the plugin's. CI also runs `gemini extensions validate .` with a pinned Gemini CLI.

- **The gallery.** [geminicli.com/extensions](https://geminicli.com/extensions/browse/) lists public repos that carry the `gemini-cli-extension` topic and pass Google's validation. There is no submission step. Google crawls tagged repos daily, so a new listing can take a day or two. The gallery has listed this extension as `@lanterninc/lantern-promos` since December 5, 2026.
- **Updates.** Gemini CLI updates a git install from the newest commit on the branch it was installed from. If the repo ever publishes GitHub releases, each release tag must match `version`.
- **Who can use it.** On June 18, 2026, Google moved unpaid and Google One users from Gemini CLI to Antigravity CLI, which has its own plugin format. So the extension reaches only the people who still have Gemini CLI.

## Antigravity

Antigravity, Google's agent app and CLI, also installs the repo's root as the plugin. It reads these files there:

| File | What it holds |
| --- | --- |
| `.antigravity-plugin/plugin.json` | The manifest. Antigravity reads it ahead of the root `plugin.json`, which is Perplexity's copy of the Claude Code manifest |
| `.antigravity-plugin/README.md` | The page the Marketplace shows before someone installs |
| `mcp_config.json` | The connector. Antigravity ignores `.mcp.json` and `mcp.json` |
| `assets/logo.svg` | The logo: the Lantern Promos icon from lanternpromos.com with a transparent margin, as Antigravity asks |
| `skills/` | The skills, the same root copy Perplexity and Gemini CLI read. Antigravity runs each skill as a slash command, such as `/find-codes-and-deals` |

```bash
agy plugin install https://github.com/lanterninc/lantern-promos-plugin
```

`npm run validate` checks what the Marketplace needs: only the fields Antigravity's schema allows, the plugin's name and version, a description of 120 to 160 characters, 1 to 3 suggested prompts, an author, https addresses, a square logo in the repo, and a connector with only the one fixed `url`. Bump the manifest's `version` with the plugin's.

To check it with Antigravity itself, install the CLI from [antigravity.google](https://antigravity.google/docs/getting-started?tab=cli) and run `agy plugin validate .`. Antigravity CLI 1.5.24 passes it with two warnings, both about Perplexity's root copies: `mcp.json` is never loaded, and `plugin.json` is ignored because `.antigravity-plugin/plugin.json` takes precedence. Google's guide says warnings like these do not block installing or the Marketplace, and recommends running without `--strict` in a repo shared with other tools.

### The Marketplace

Partner plugins are listed under `antigravity-plugins-partners`. To be listed, submit the [Antigravity Plugin Interest Form](https://forms.gle/2EX5RFYPoJe1UgxR9), signed in with a Google account. It asks for an email address first and continues over more pages. Google follows up with questions. Lantern submitted it on December 5, 2026. Once listed, people install it with:

```bash
agy plugin install lantern-promos@antigravity-plugins-partners
```

Then add that line, and the link `antigravity://plugin/lantern-promos?marketplace=antigravity-plugins-partners`, to `.antigravity-plugin/README.md` and this repo's README.

## When the server changes

`scripts/tools.mjs` pins the server address and the tool names the skills and commands may use. It also lists the tools the server keeps for its own Lantern Promos card, such as `send_offer_feedback`, which an assistant must not call: the wording never names them, and `npm run check:live` does not note them. When the Lantern Promos server adds, renames or removes a tool, update those lists and the wording together.

`npm run check:live` exits 1 when the server no longer has a pinned tool, and 2 when the server could not be asked at all, which says nothing about the tools. The `live` workflow runs it every week and on every push to `main`.

GitHub pauses a scheduled workflow in a public repo after 60 days with no commits. When the repo has been quiet that long, turn `live` back on in the Actions tab, or run `npm run check:live` by hand. A failed scheduled run emails whoever last changed the schedule line in `live.yml`.
