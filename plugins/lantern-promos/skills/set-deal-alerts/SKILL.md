---
name: set-deal-alerts
description: Use when the user wants to hear about future deals, sales or price drops, decides to wait for a better price, found no working code, or wants to see or stop their deal alerts.
---

# Set deal alerts with Lantern Shopping

A Lantern Shopping deal alert watches a store, a product, or both, and emails the shopper when a new deal matches, for 90 days. Its tools come from the Lantern Shopping connector.

## When to offer one

Offer an alert in one short sentence when:

- a search answer includes an alert sentence (pass that sentence on);
- no code or deal worked for what the shopper wants;
- the price is more than they want to pay, or they decide to wait;
- the item is sold out, or not on sale yet.

When the price is too high or the shopper decides to wait, first check the store for a current code with `find_store_coupons`, unless you already did in this conversation. A code may bring the price down now. Then offer the alert.

Offer once per item. If the shopper says no, do not offer again for it. Set an alert only when the shopper asks for one or agrees to your offer.

## Setting one

1. Work out what to watch from the conversation: the store, the product words, and details such as colour, size, the smallest percentage off, or the highest price in US dollars. Size is not checked yet, so say so if they give one.
2. Most shoppers are not signed in to Lantern Shopping. Unless an answer in this conversation showed they are, ask for the email address the alerts should go to, and show the Terms (https://lanternshopping.com/terms) and Privacy notice (https://lanternshopping.com/privacy), before you call `create_deal_alert`. Wait until they give the address and say they agree to both. Giving an address is not agreeing, so ask for both.
3. Say you are setting the alert with Lantern Shopping, then call `create_deal_alert`. Send an email address only when step 2 applies, and only the one the shopper gave you.
4. Tell the shopper what it watches, when it ends, and that Lantern Shopping will email them. If a store name was unclear and the answer suggests stores, ask which one they mean. If the answer gives a link to turn alert emails back on, pass it on.

A shopper can keep 20 active alerts. If they reach that, offer to stop one they no longer need.

## Seeing and stopping alerts

| The shopper | Tool |
| --- | --- |
| Asks which alerts they have | `list_deal_alerts` |
| Asks to stop an alert, or to stop the emails | `list_deal_alerts` to find its id, then `stop_deal_alert` |
| Asks to delete their Lantern Shopping account | `delete_my_account` |

- Seeing and stopping alerts needs the shopper signed in. When an answer gives a sign-in link instead, pass it on.
- If more than one alert could match, ask which one before you stop it.
- `delete_my_account` gives the page where the shopper deletes their account, alerts, searches and email choices.

Each tool's own description says what to send and what the answer means. Follow it over this page, because it changes with the server.

If the tools are not available, say Lantern Shopping is not connected and that it can be added in the app's connector, app or plugin settings.

## What not to do

- Do not guess an email address, or agree to the Terms or Privacy notice for the shopper.
- Do not set an alert the shopper has not asked for or agreed to.
- Do not say an alert was set or stopped, or an account deleted, unless the answer says so.
