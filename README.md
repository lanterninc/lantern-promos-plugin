# Lantern Shopping plugin for Claude

The [Lantern Shopping](https://lanternshopping.com) plugin for Claude. It connects Claude to the Lantern Shopping tool server and tells it to look for discount codes and sale prices whenever you shop.

## Install

In Claude Code (2.1.275 or later):

```
/plugin install lantern-promos --marketplace lanterninc/lantern-promos-plugin
```

In Perplexity, open **Plugins**, select **Add custom**, then **Import plugin from GitHub**, and paste the repo's address:

```
https://github.com/lanterninc/lantern-promos-plugin
```

More in [docs/publishing.md](docs/publishing.md#perplexity).

In Gemini CLI:

```
gemini extensions install https://github.com/lanterninc/lantern-promos-plugin
```

The Gemini app takes Lantern Shopping as a connected app instead, which Google reviews: [docs/gemini-connected-app.md](docs/gemini-connected-app.md).

In Antigravity CLI:

```
agy plugin install https://github.com/lanterninc/lantern-promos-plugin
```

In Codex CLI:

```
codex plugin marketplace add lanterninc/lantern-promos-plugin
codex plugin add lantern-promos@lantern-promos
```

ChatGPT gets Lantern Shopping from OpenAI's plugin directory once OpenAI lists it. Until then, see [docs/publishing.md](docs/publishing.md#chatgpt-and-codex).

What it does and how to use it: [plugins/lantern-promos/README.md](plugins/lantern-promos/README.md).

## What is in this repo

| Path | What it holds |
| --- | --- |
| `plugins/lantern-promos/` | The plugin: its manifest and icon, the connector, three skills and two commands |
| `.claude-plugin/marketplace.json` | The marketplace that lists the plugin |
| `plugin.json`, `mcp.json`, `skills/` | Copies of the plugin's manifest, connector and skills, which Perplexity reads when you import the repo's address. `npm run sync:root` makes them |
| `gemini-extension.json` | The Gemini CLI extension manifest. Gemini CLI installs the repo's root and loads the skills from `skills/` |
| `.antigravity-plugin/`, `mcp_config.json`, `assets/logo.svg` | The Antigravity plugin's manifest and Marketplace page, its connector, and its logo. Antigravity also installs the repo's root and loads the skills from `skills/` |
| `.codex-plugin/`, `.mcp.json`, `.agents/plugins/marketplace.json` | The OpenAI plugin that ChatGPT and Codex share: its manifest, with the directory listing, its connector, and the Codex marketplace that lists the repo's root. It loads the skills from `skills/` and uses `assets/logo.svg` |
| `scripts/tools.mjs` | The server address and the tool names the plugin's wording may use |
| `scripts/validate.mjs` | Checks the repo before a release |
| `scripts/check-live.mjs` | Checks the live server still has the tools the plugin names |

## Contributing

Node 24 or later. There are no dependencies to install.

```bash
npm test             # the checks' own tests
npm run validate     # this repo against the checks
npm run check:live   # the live server against scripts/tools.mjs
npm run sync:root    # copy the plugin's manifest, connector and skills to the repo root, after changing any of them
claude plugin validate .
claude plugin validate ./plugins/lantern-promos
gemini extensions validate .   # the Gemini CLI extension
claude --plugin-dir ./plugins/lantern-promos   # try the plugin without installing it
```

Publishing steps are in [docs/publishing.md](docs/publishing.md). Issues and pull requests are welcome.

## Affiliate commissions

Some links Lantern Shopping gives you can be affiliate links. If you buy through one, Lantern Shopping may earn a commission. It does not change the price you pay.

Lantern Shopping is run by Listenmore Technology Inc. Licensed under the [MIT License](LICENSE).
