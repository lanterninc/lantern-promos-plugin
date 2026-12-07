# Lantern Promos in the Gemini app

The Gemini app takes outside tool servers through Google's Connected Apps program, in preview since October 28, 2026. A connected app is a remote MCP server that Google reviews. Once it is published, people type `@Lantern Promos` in Gemini, or connect it under **Settings & help**, **Connected apps**. This repo's files play no part. Google reads the live server at `https://mcp.lanternpromos.com/mcp` and the listing typed into Google Connected Console.

Google's guides: [prerequisites](https://developers.google.com/connected-apps/gpc/prerequisites.md.txt), [register, test and publish](https://developers.google.com/connected-apps/gpc/perform-the-steps.md.txt), [troubleshooting](https://developers.google.com/connected-apps/gpc/troubleshooting.md.txt) and [Developer Mode](https://developers.google.com/connected-apps/mcp/dev-mode.md.txt).

## Before you start

1. Apply for the preview at https://connected.google.com/console/help/?apply. If you administer a Play Developer account, the form sends you to apply in Play Console. Otherwise it puts the app on a waitlist, and Google writes only if it picks the app. Lantern joined the waitlist on December 5, 2026, in the Shopping & retail category. It also opened a Play Developer account on December 7, 2026. The same day, a Play Console notification said the preview can't take the app yet and kept it on the waitlist. Connected Console lists the account but shows "Page not found" when you open it.
2. In [Google Connected Console](https://connected.google.com/console), an account owner or administrator accepts the Connected Apps Terms of Service. Then anyone who builds the app needs the **Create and manage Connected Apps** permission, set under **Users and permissions**.
3. Get the server ready, below.

## The server

Checked against the live server on December 4, 2026.

| Google asks for | The server today |
| --- | --- |
| Streamable HTTP over HTTPS at one global address | Yes. `initialize` and `tools/list` answer `POST` requests without sign-in |
| Server `instructions` in the `initialize` answer | Yes |
| The verification file at `/.well-known/google-connected-apps` | Missing. The console gives the token in step 3 below |
| OAuth discovery, for tools that need sign-in | Broken. `/.well-known/oauth-protected-resource` names `https://lanternpromos.com` as the sign-in server, but `https://lanternpromos.com/.well-known/oauth-authorization-server` answers 404 |
| `readOnlyHint: true` on tools that only read | The search tools say `readOnlyHint: false`. Not blocking, but Google asks for it |
| UI resources of a supported type | Yes, `text/html;profile=mcp-app`. Google may ignore them while its MCP Apps support is in beta |

Two server changes come before review:

- **The verification file.** Serve the JSON the console downloads (`google-connected-apps.json`) at `https://mcp.lanternpromos.com/.well-known/google-connected-apps`, with `HTTP 200`, no redirect and no `.json` in the path. If the developer account already has `lanternpromos.com` verified, the console counts `mcp.lanternpromos.com` as verified and needs no file there.
- **Firewall rules.** If anything in front of the server filters by IP address, let Google's ranges in. The prerequisites guide lists them.

The OAuth discovery only matters for the tools that need sign-in. The first version leaves them out (see "Tools" below), so fixing it can wait for a later version.

## The listing

Use this text in **App details**. Each field follows Google's rules: a one-sentence description under 30 words, at least three capabilities and three example prompts, no numbers at the start of a line, and no quotation marks around prompts.

**Connected app name**

```text
Lantern Promos
```

**Icon.** A 512 by 512 PNG under 1 MB, made from the plugin's icon:

```bash
sips -z 512 512 plugins/lantern-promos/.claude-plugin/icon.png --out lantern-promos-512.png
```

**Description** (22 words)

```text
Finds discount codes and sale prices at online stores, including codes tested on real carts, and links to the store with a code applied.
```

**Capabilities**

```text
Find working discount codes for a store
```

```text
Find products on sale
```

```text
Get a link that opens a store with a code applied
```

```text
Email you when a store or product has a new deal
```

Leave out the last capability if `create_deal_alert` stays off.

**Example prompts.** Two start with the app's name, and one names it in passing:

```text
@Lantern Promos is there a discount code for allbirds.com?
```

```text
@Lantern Promos find running shoes on sale under $100
```

```text
Check Lantern Promos for a code before I check out at uniqlo.com
```

**Terms of Service URL**

```text
https://lantern.is/shopper-terms
```

**Policy URL**

```text
https://lantern.is/shopper-privacy
```

**Website URL**

```text
https://lanternpromos.com
```

These are the terms and privacy notice the plugin's manifest and the server's alert tool already point shoppers to.

## Setting it up in the console

1. **Create app**, name it `Lantern Promos`, and pick the **Shopping & retail** category, as in the preview application. The category cannot be changed later, and each one comes with capabilities Google expects.
2. Choose **MCP server** as the connection type. It cannot be changed later either.
3. **MCP and tools setup**: enter `https://mcp.lanternpromos.com/mcp`, select **Download token**, serve the file as "The server" describes, then select **Verify domain**.
4. Under **Does your server require authorization?**, select **No**.
5. Select **Sync tools**. It should find the server's tools.
6. **Availability**: United States, English, and the Gemini app. Add Search too if wanted. The alert tool's price limits are in US dollars.
7. **Tools**: turn on the tools below and turn off the rest. Request no extra context: an app that asks for location or locale it does not need may fail review.
8. **Save**. The version is then available to testers.

### Tools

| Tool | First version | Why |
| --- | --- | --- |
| `find_store_coupons` | On | The main search |
| `find_deals` | On | Products on sale |
| `get_apply_link` | On | The link with the code applied |
| `create_deal_alert` | On, with **User confirmation required** | Works without sign-in: it asks the shopper for an email address and shows the terms first. Confirmation, since it sends email |
| `find_black_friday_deals` | Off | Seasonal. A published version's tools cannot change until the next version |
| `find_black_friday_store_discounts` | Off | Seasonal, as above |
| `list_deal_alerts` | Off | Needs sign-in, which Google cannot set up yet |
| `stop_deal_alert` | Off | Needs sign-in |
| `delete_my_account` | Off | Needs sign-in |

To add the sign-in tools later: fix the OAuth discovery, create a new version, answer **Yes**, choose **User-delegated (Authorization Code)**, and add Google's redirect addresses to the sign-in server. Google then needs a test account, with sample alerts and no two-factor sign-in, to review it.

## Testing

1. Under **Test your app**, add testers. Only `@gmail.com` accounts can test. The app can take 10 minutes to show up for them.
2. In Gemini, signed in as a tester, try each example prompt, and steps 1 and 2 of [e2e-checklist.md](e2e-checklist.md). Gemini should call the tools, credit Lantern Promos, and give working links.
3. Gemini Apps Developer Mode shows each tool call and its raw answer, for when something goes wrong.

## Review and release

1. Under **Releases**, select **Send for review**. The version locks, and the console opens a new draft version for further changes.
2. If Google finds issues, **View issues** lists them. Fix them in the draft, test again, and send it for review again.
3. Once approved, select **Publish** when ready.

A published version keeps the tools it had when it was synced. To pick up a server change, create a new version, sync the tools again, and send it for review.
