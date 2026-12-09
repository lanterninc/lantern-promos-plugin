---
name: find-black-friday-deals
description: Use when the user asks about Black Friday, Cyber Monday or Cyber Week sales, at a store or on a product, or which stores are running one.
---

# Find Black Friday deals with Lantern Promos

Lantern Promos tracks the offers that stores themselves name as a Black Friday, Cyber Monday or Cyber Week sale. Its tools come from the `lantern-promos` connector.

## Which tool

| The shopper | Tool |
| --- | --- |
| Asks whether a store has one of these sales | `find_black_friday_store_discounts` |
| Wants one of these deals on a product | `find_black_friday_deals`, with the kind of item as the product, and the brand and details as attributes |
| Asks which stores are running one | `find_black_friday_deals`, with no product |

If `find_black_friday_store_discounts` lists nothing, Lantern Promos has seen no such sale at that store. Check the store's other offers with `find_store_coupons` and say which kind each offer is.

After your last `find_black_friday_deals` search for a request, call `show_deals` once with the deals that fit. It shows them on the Lantern Promos card. If none fit, or the app does not offer `show_deals`, do not call it.

Each tool's own description says what to send and what the answer means. Follow it over this page, because it changes with the server.

If the tools are not available, say Lantern Promos is not connected and that it can be added in the app's connector, app or plugin settings. Do not answer from memory in their place.

## What to tell the shopper

- Say you are checking Lantern Promos before you call a tool.
- An offer can use a code or need none. Give the code if there is one, what it gives, and the link.
- Say how sure each code is, in the answer's own terms: verified, conditional or unverified.
- Say the list can be incomplete, and that a sale can end or a code stop working at any time.
- Say the offers came from Lantern Promos, the way you would name a website you looked something up on.
- Outside the sale season the answers are often empty. Say so, and offer the store's current offers instead. If the shopper wants to catch the next sale, offer a deal alert, as the `set-deal-alerts` skill describes.

## What not to do

- Do not invent a sale, a code, a saving or an end date. Share only what an answer returned.
- Do not say you applied a code or placed an order. The shopper completes the purchase at the store.
