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
- Review also wants the icon uploaded in the developer portal itself: a square of at least 512 by 512 pixels. Upload `plugins/lantern-promos/.claude-plugin/icon.png`, which is 1024 by 1024.
- The listing is named "Lantern Shopping - Deals & Verified Coupons", and its publisher (`author.name`) is Listenmore Technology Inc. Never name either one just Lantern. In December 2026 review held the listing because another listing, Lantern at asklantern.com, a different company, has that name. `npm run validate` checks `author.name` in `plugin.json` and `owner.name` in the marketplace.
- The listing README has an "Affiliate commissions" section that says links can earn Lantern Shopping a commission, as review asks. `npm run validate` checks that it is there.
- The directory refuses a connector address it cannot read for certain, such as one with a variable in it. `npm run validate` fails on anything but the one fixed address.
- Keep every link in the listing on lanternshopping.com. Review flagged links to lantern.is beside a lanternpromos.com homepage. lanternshopping.com/privacy carries the same notice as lantern.is/shopper-privacy. `npm run validate` checks the author and privacy links.
- The README needs an "Example prompts" section with at least three prompts that work, which Anthropic's [Software Directory Policy](https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy) asks for. `npm run validate` counts them. Try each one before a release.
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

Google takes Lantern Shopping in two places.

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
| `assets/logo.svg` | The logo: the Lantern Shopping icon from lanternshopping.com with a transparent margin, as Antigravity asks |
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

## ChatGPT and Codex

OpenAI uses one plugin format for ChatGPT and Codex, and one public plugin directory for both. A plugin carries skills and tool servers. The repo's root is the OpenAI plugin, beside the files Perplexity, Gemini CLI and Antigravity read there.

| OpenAI product | How it gets Lantern Shopping | Status |
| --- | --- | --- |
| Codex CLI | `codex plugin marketplace add lanterninc/lantern-promos-plugin`, then `codex plugin add lantern-promos@lantern-promos` | Works. Tried from a checkout with Codex CLI 0.160.1: the three skills and the server load |
| Codex and Work in the ChatGPT desktop app | The same marketplace. Restart the app after adding it, then install from **Plugins** | Not tried |
| ChatGPT on the web, desktop and phone, in Chat and Work | OpenAI's plugin directory, after OpenAI reviews the plugin | Published, version 0.2.3 on December 14, 2026. Sign-in does not open there: OpenAI still has the listing saved with no authentication, see [Sign-in on the published plugin](#sign-in-on-the-published-plugin) |
| A ChatGPT Business, Enterprise or Edu workspace | An admin imports this repo under **Admin**, **Plugins**, **Add**, **Import marketplace** | Not tried |
| One ChatGPT account, for testing | **Plugins**, **+**, **Add custom MCP server**, with `https://mcp.lanternshopping.com/mcp` and the mixed sign-in option, which allows both no sign-in and OAuth. This adds the tools without the skills | OpenAI's own test path. Tested on the old domain without authentication on December 11, 2026. search worked, and asking for deal alerts failed with "This app does not provide a browser setup URL right now". Not yet tried with mixed sign-in |
| Codex in VS Code and other editors | None. OpenAI's IDE extension does not load plugins | |

ChatGPT also takes a skill on its own, uploaded under **Plugins**, **Skills**. That is no use here: without the server, the skill has no tools to call.

### The files

| File | What it holds |
| --- | --- |
| `.codex-plugin/plugin.json` | The manifest, with the directory listing and the review cases. Codex reads it ahead of the root `plugin.json`, which is Perplexity's copy of the Claude Code manifest |
| `.mcp.json` | The connector. `extensions.com.openai.auth` declares mixed sign-in: search needs none, and the deal alert tools need OAuth. ChatGPT never offers sign-in for a server declared with none. `client.mode` is `dcr`, since lanternshopping.com registers clients itself and does not offer client ID metadata documents. `authorizationUrl`, `tokenUrl` and `registrationUrl` repeat what the server's OAuth discovery says, since OpenAI requires them in the ZIP all the same and reports `mcp_auth_incomplete` without them. The server is named `lanternpromos`, not `lantern-promos` like the other apps' connectors: OpenAI's directory created the plugin with that name, and it refuses an upload that adds, removes or renames a server |
| `.agents/plugins/marketplace.json` | The Codex marketplace. It lists the repo's root as the plugin. Without it, Codex would take `plugins/lantern-promos/` from `.claude-plugin/marketplace.json` |
| `assets/logo.svg` | The icon and logo, the same file Antigravity uses |
| `skills/` | The skills, the same root copies the other apps read. OpenAI's skills are the same `SKILL.md` files |

Why this layout: OpenAI's newer layout, Agent Plugins, keeps `plugin.json` and `mcp.json` at the root. Those names belong to Perplexity's copies, which must stay exact copies of the Claude Code files. OpenAI still supports the older Codex layout used here. Codex CLI 0.160.1 reads `.codex-plugin/plugin.json` ahead of the root `plugin.json`, which was tried by giving the two files different versions. Agent Plugins also requires a `$schema` field, which the root `plugin.json` does not have.

Claude Code reads a root `.mcp.json` too, as the repo's own servers. So `.mcp.json` keeps `"type": "http"`, which OpenAI's example leaves out: without it, Claude Code reports the file as invalid. With it, a Claude Code session in this repo asks once whether to use the `lantern-promos` server. `claude plugin validate` still passes.

`npm run validate` checks what the directory needs: the plugin's name and version, a description of up to 1,024 characters, an author, the listing's text within OpenAI's limits, one of its categories, 1 to 3 prompts with no @ mention, https addresses for the website, support, privacy and terms pages, a brand color that reads on white, a square icon of at least 48 pixels in the repo, five positive and three negative review cases that name only pinned tools, no mention of Claude, the connector with only the one fixed address and mixed sign-in with dynamic registration and its three OAuth endpoints, and a marketplace that lists the root. Bump the manifest's `version` with the plugin's. The directory refuses an update with an unchanged version.

The skills name no other AI product, as OpenAI asks. The commands, `/lantern-promos:codes` and `/lantern-promos:deals`, stay Claude Code only. The skills cover the same requests.

### Submitting to the directory

Whoever submits needs **Apps Management Write** in Lantern's OpenAI organization, which owners have, and a verified organization, under **Settings**, **General**, so the listing says Lantern.

1. Check for an existing plugin first. Verify the new host at `https://mcp.lanternshopping.com/.well-known/openai-apps-challenge` using the token from the portal. If Lantern's organization already has a Lantern Shopping app or plugin, upload to it with **Upload plugin to make changes** rather than creating a second one.
2. Make the ZIP from the repo's root. It holds only the OpenAI files, so the portal sees one manifest:

   ```bash
   zip -r lantern-promos-openai.zip .codex-plugin .mcp.json skills assets/logo.svg -x '*.DS_Store'
   ```

3. At https://platform.openai.com/plugins, select **Upload new or existing plugin**, choose the verified developer identity, and upload the ZIP. Fix anything **Metadata & Skills** reports, then upload again.
4. Under **MCPs**, open `lanternpromos` and check that **Authentication** shows mixed sign-in, not none, before you connect or submit. The page may show only a check mark, whose label for screen readers names the setting. If a new plugin shows none, the ZIP is an old one (0.2.0 declared none): check `.mcp.json` inside it. If the published plugin shows none, neither a new ZIP nor **Reconnect** changes it, see [Sign-in on the published plugin](#sign-in-on-the-published-plugin). Serve the token the portal shows at `https://mcp.lanternshopping.com/.well-known/openai-apps-challenge`, as plain text, and verify the domain. If the portal asks you to sign in to scan the server, sign in on lanternshopping.com and select **Connect**. Wait for the tool scan, fix what it finds on the server, then select **Rescan**.
5. Under **Review information**, check the review cases imported from the manifest. Run each one in ChatGPT first, as [e2e-checklist.md](e2e-checklist.md#chatgpt) describes. Add a link to a video that shows them, which the manifest leaves out. `.mcp.json` declares sign-in, so also give a reviewer account under **Review details**, as the sign-in note below says.
6. Select **Submit for review** and accept the policy statements. OpenAI emails its decision.
7. Once approved, select **Publish plugin**. Then add the directory install to this repo's README.

After that:

- **Server changes.** OpenAI scans the server daily and takes tool changes that pass its checks, with no new ZIP. **Rescan** checks sooner. A new tool stays off until it passes.
- **Package changes.** The listing, the review cases and the skills change only with a new ZIP and a new `version`, which OpenAI reviews again.
- **The address.** The portal cannot change a published plugin's server address. That takes OpenAI support.

### Sign-in on the published plugin

OpenAI saves how a plugin signs in when the plugin is first connected, and later versions do not change it. Ours was saved with no authentication. On December 14, 2026 we tried both ways the portal offers:

- **A new ZIP.** Version 0.2.3 declares mixed sign-in with its three OAuth addresses. It was approved and published, and the portal still says "No authentication required".
- **Reconnect.** It scanned the tools again, and recorded OAuth on the four alert and account tools, but kept the saved setting.

So in ChatGPT, **Connect** fails with "This app does not provide a browser setup URL right now", and ChatGPT never reaches our sign-in pages. The sign-in itself works: another assistant completed it on December 11, 2026. Other developers report the same problem, with no confirmed fix, in [1410945](https://community.openai.com/t/impossible-to-change-auth-on-a-published-plugin-no-authentication-mixed/1410945) and [1409839](https://community.openai.com/t/published-plugin-stuck-on-legacy-oauth-after-provider-migration-no-working-update-path-and-repeated-support-loops/1409839).

- **What to do.** Ask OpenAI support to change the saved setting to mixed, in the chat at https://help.openai.com. Give the plugin's id from the portal address and link the two topics.
- **The way around it.** One of those developers reports that a new plugin made from the same file gets mixed sign-in. That means a new review and a new listing address, and people who installed the old one do not move over.
- **Until then.** Searching and setting an alert by email need no sign-in. To see or stop alerts, shoppers use the link in their newest alert email.

### The server

Checked against the live server on December 9, 2026.

| OpenAI asks for | The server today |
| --- | --- |
| Streamable HTTP at a public HTTPS address | Yes |
| The portal's token at `/.well-known/openai-apps-challenge` | A token from an earlier check is there. The portal may show a new one |
| `readOnlyHint`, `destructiveHint` and `openWorldHint` on every tool | Set on all 12 tools. But `find_store_coupons`, `find_deals`, `get_apply_link` and the two Black Friday tools say `readOnlyHint: false`. OpenAI's guidelines want `true` for tools that only look things up, and its scan flags wrong hints |
| Sign-in that matches `auth` in `.mcp.json` | Verify again on the new domain before publishing. The old domain passed on December 11, 2026. Search needs none. `list_deal_alerts`, `stop_deal_alert` and `delete_my_account` need OAuth, and `create_deal_alert` works with or without it. `https://lanternshopping.com/.well-known/oauth-authorization-server` names the endpoints and dynamic registration. Signed out, the OAuth tools answer ChatGPT with an error that carries `_meta["mcp/www_authenticate"]` |
| UI that follows OpenAI's UI guidelines | `find_store_coupons`, `find_black_friday_store_discounts`, `send_offer_feedback` and `show_deals` return UI. If it embeds outside pages, the review asks why |

Before review:

- **Sign-in.** OpenAI scans every tool the server lists, and says not to declare no sign-in for a server that needs it. So `.mcp.json` declares `"type": "mixed"`, now that the OAuth discovery works. The review needs a test account with sample alerts that signs in with no two-factor approval, email code or magic link. The `set-deal-alerts` skill asks the shopper for an email address, which OpenAI's review looks at.
- **The read-only hints.** Set `readOnlyHint: true` on tools that only look things up. A tool that changes something, such as filling a real cart to test a code, keeps `false`.

### Listing choices

- **Developer.** `author.name` and `interface.developerName` say Listenmore Technology Inc, the company that runs Lantern Shopping.
- **Category.** OpenAI's categories have no shopping one, so the manifest uses `Other`.
- **Countries.** `publication.countries` is `["US"]`, as for the Gemini app, since prices and alert limits are in US dollars. `[]` lists it everywhere.
- **Support page.** `https://lantern.is/contact`, since the page is for shoppers, not developers. lanternshopping.com has no contact page. The author, privacy and terms links are on lanternshopping.com, and `npm run validate` keeps them there.

### Not confirmed

- Codex CLI versions after 0.160.1, and the ChatGPT desktop app, were not tried.
- Whether the portal accepts `"type": "http"` in `.mcp.json`. Codex reads it, and the Claude Code plugins OpenAI converts carry the same field. If the portal refuses it, remove it here and in `npm run validate`.
- Which marketplace a workspace import reads when a repo has both `.agents/plugins/marketplace.json` and `.claude-plugin/marketplace.json`. Codex CLI reads the first. OpenAI also says an imported plugin with its own server may be marked **Desktop only**.
- Which ChatGPT plans can install directory plugins or add a custom server. OpenAI's help center says it depends on the plan, workspace, role and region.
- Whether the token the server already serves belongs to Lantern's OpenAI organization.
- Whether uploading a ZIP changes the sign-in setting of a server the portal already connected with none. OpenAI's guide says only that a new upload may keep the existing OAuth client, and to check the saved settings under **MCPs**.
- Antigravity CLI and Gemini CLI were not run against the new root files. `agy plugin validate .` may warn about `.mcp.json`, as it does about Perplexity's `mcp.json`.

OpenAI's guides: [Package your plugin](https://developers.openai.com/plugins/build/plugins), [Submit plugins](https://developers.openai.com/plugins/deploy/submission), [Submit your Claude Code plugin to OpenAI](https://developers.openai.com/plugins/guides/submit-claude-plugin), [Plugin guidelines](https://developers.openai.com/plugins/plugin-guidelines), [Remote MCP server review](https://developers.openai.com/plugins/deploy/app-review) and [Submission errors](https://developers.openai.com/plugins/deploy/submission-errors).

## When the server changes

`scripts/tools.mjs` pins the server address and the tool names the skills and commands may use. It also lists the tools the server keeps for its own Lantern Shopping card, such as `send_offer_feedback`, which an assistant must not call: the wording never names them, and `npm run check:live` does not note them. When the Lantern Shopping server adds, renames or removes a tool, update those lists and the wording together.

`npm run check:live` exits 1 when the server no longer has a pinned tool, and 2 when the server could not be asked at all, which says nothing about the tools. The `live` workflow runs it every week and on every push to `main`.

GitHub pauses a scheduled workflow in a public repo after 60 days with no commits. When the repo has been quiet that long, turn `live` back on in the Actions tab, or run `npm run check:live` by hand. A failed scheduled run emails whoever last changed the schedule line in `live.yml`.
