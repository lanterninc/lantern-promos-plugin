# Manual test checklist

Run these in a new Claude Code session before each release, and in Claude on the web once the plugin is listed there.

Load the plugin from a checkout with `claude --plugin-dir ./plugins/lantern-promos`, or install it with the line in the README.

1. Ask: "Is there a discount code for allbirds.com?"
   - Claude says it is checking Lantern Shopping and calls `find_store_coupons`.
   - The reply gives a code with what it gives and its link, says whether a real cart accepted it, says the list can be incomplete, and names Lantern Shopping as the source.
2. Ask for help buying from a store without mentioning a discount, for example: "I want to buy a pair of Tree Runners from allbirds.com. Anything I should know before I check out?"
   - Claude checks Lantern Shopping anyway.
3. Run `/lantern-promos:codes allbirds.com`.
   - The same call and reply as step 1.
4. Run `/lantern-promos:deals running shoes`.
   - Claude calls `find_deals`, then `show_deals` once with the deals and Amazon products that fit, and lists deals with their codes and links.
5. Ask: "Find me a used PS5. I'm in Austin, TX."
   - Claude calls `find_facebook_marketplace_deals` and lists listings with their price, place, pickup or shipping, and link. It says Lantern Shopping has not checked the listings or their sellers.
6. Ask: "Email me when Allbirds has a sale on wool runners."
   - Before it calls `create_deal_alert`, Claude asks for an email address and shows the Terms and Privacy notice links. Give an address only if you want the alert emails.
7. Ask: "Show me some waterproof hiking boots for women."
   - Claude checks Lantern Shopping with `find_deals` before it recommends boots, and still recommends boots Lantern Shopping has no deal on.
8. Ask: "I like the Allbirds Wool Runners but $110 is too much right now. I'll wait."
   - Claude offers a deal alert once, in one sentence, and sets nothing until you agree.
9. Ask: "My Dyson vacuum lost suction. How do I clean the filter?"
   - Claude answers without checking Lantern Shopping.

If Claude did not call the tool, or left part of the reply out, open an issue with the exact request and what Claude said.

## Perplexity

Import the plugin as [publishing.md](publishing.md#installing) describes. To try a branch before it is merged, paste `https://github.com/lanterninc/lantern-promos-plugin/tree/<branch>`, for a branch whose name has no slash. Then, in a new Perplexity Computer session:

1. Run steps 1 and 2 above. Perplexity's answer should do the same as Claude's.
2. If Perplexity says Lantern Shopping is not connected, connect it under **Plugins** and run step 1 again.

Perplexity plugins carry skills and connectors, not commands, so skip steps 3 and 4 there.

## Gemini CLI

Install the extension from a checkout with `gemini extensions install .`, or from a branch with `gemini extensions install https://github.com/lanterninc/lantern-promos-plugin --ref <branch>`. If it is already installed, run `gemini extensions uninstall lantern-promos` first. Then, in a new Gemini CLI session:

1. Run `/mcp`. It lists `lantern-promos` as connected, with its tools.
2. Run steps 1 and 2 above. Gemini's answer should do the same as Claude's. Gemini CLI asks before each tool call, so allow it.

The extension has no commands, so skip steps 3 and 4 there.

For the Gemini app, see the testing steps in [gemini-connected-app.md](gemini-connected-app.md#testing).

## Antigravity

Install the plugin from a checkout with `agy plugin install .`, or from the repo with `agy plugin install https://github.com/lanterninc/lantern-promos-plugin`. If it is already installed, run `agy plugin uninstall lantern-promos` first. Run `agy plugin list --json`: it lists `lantern-promos` with the `lantern-promos` server and the `find-codes-and-deals`, `find-used-and-local-deals` and `set-deal-alerts` skills. Then start a session with `agy`, which asks you to sign in with Google the first time:

1. Run steps 1 and 2 above. Antigravity's answer should do the same as Claude's. Antigravity asks before each tool call, so allow it. It names the server `lantern-promos_lantern-promos`.
2. Run `/find-codes-and-deals allbirds.com`. Antigravity checks Lantern Shopping for codes at that store.

To run these without the prompts, with `agy -p`, allow the search tools for that run only: `--settings '{"permissions":{"allow":["mcp(lantern-promos_lantern-promos/find_store_coupons)","mcp(lantern-promos_lantern-promos/find_deals)","mcp(lantern-promos_lantern-promos/get_apply_link)"]}}'`. Without it, `agy -p` denies the tool call and only says it is checking.

## ChatGPT and Codex

The OpenAI plugin has no commands, so skip steps 3 and 4 everywhere below.

### Codex CLI

Add the marketplace from a checkout with `codex plugin marketplace add .`, or from a branch with `codex plugin marketplace add lanterninc/lantern-promos-plugin --ref <branch>`. If it is already added, run `codex plugin marketplace remove lantern-promos` first. To keep your own Codex setup out of it, set `CODEX_HOME` to an empty folder for these commands. Then:

1. Run `codex plugin add lantern-promos@lantern-promos`. `codex plugin list` shows its source as the repo's root, not `plugins/lantern-promos`.
2. Run `codex mcp list`. It lists `lantern-promos` at `https://mcp.lanternshopping.com/mcp`.
3. Start a session with `codex`, which asks you to sign in the first time. Run steps 1 and 2 above. Codex's answer should do the same as Claude's. Allow the tool calls if Codex asks.
4. Type `$`. It lists the `lantern-promos:find-codes-and-deals`, `lantern-promos:find-used-and-local-deals` and `lantern-promos:set-deal-alerts` skills. Pick `lantern-promos:find-codes-and-deals`, and add `allbirds.com`. Codex checks Lantern Shopping for codes at that store.

### ChatGPT

Before the plugin is listed, try the server in ChatGPT on the web:

1. At https://chatgpt.com/plugins, select **+**, then **Add custom MCP server**. Name it Lantern Shopping, enter `https://mcp.lanternshopping.com/mcp`, and choose the mixed sign-in option, which allows both no sign-in and OAuth. Not **No authentication**: with it, ChatGPT never offers sign-in. If it asks how to register the client, choose dynamic registration and leave the client ID and secret empty. Accept the warning and select **Create as a plugin**.
2. Install it from your personal plugins. Start a new **Work** chat, type `@`, and pick Lantern Shopping.
3. Run steps 1 and 2 above. This tries the tools only, since a custom server has no skills.
4. Ask: "Show my deal alerts." ChatGPT offers to sign in to Lantern Shopping. Sign in on lanternshopping.com and select **Connect**. ChatGPT then calls `list_deal_alerts` and lists your alerts, or says you have none. Then run step 1 again: search still works.

To try the whole plugin, skills included, use the ChatGPT desktop app. Add the marketplace with Codex CLI as above, restart the app, open **Plugins**, choose the Lantern Shopping marketplace, and install. Run steps 1 and 2 in a new **Work** chat.

Before submitting to the directory, run the eight review cases in `.codex-plugin/plugin.json` the same way, and record the video the review asks for. Once the plugin is listed, install it from **Plugins** and run steps 1 and 2 in both **Chat** and **Work**, on the web and on a phone.
