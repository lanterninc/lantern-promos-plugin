---
description: "Find products on sale with a code that applies, using Lantern Shopping. Usage: /lantern-promos:deals <product>"
argument-hint: <product>
---

The shopper wants deals on: "$ARGUMENTS".

1. If "$ARGUMENTS" is empty or vague (for example, "gift", "a present", or "something nice"), ask one short question about what kind of product they want and wait for their answer before searching.
2. Say you are checking Lantern Shopping, then call `find_deals` from the Lantern Shopping connector. Send the request the way the tool's inputs ask for it.
3. Put exact matches for the requested product first. Don't substitute accessories, gift cards, or listings for the wrong audience or size. If any deals or Amazon products fit what they asked for, call `show_deals` once with them in that order to show them on the Lantern Shopping card. Amazon products alone are enough. If nothing fits, or `show_deals` is not offered, skip this step.
4. Relay the answer the way the `find-codes-and-deals` skill describes: the best matches with their codes and links, how sure each code is, that the list can be incomplete, and that the deals came from Lantern Shopping. No raw JSON.
5. Offer to test a code on the item they pick. That is `get_apply_link`.
6. If nothing fits, or no code applies, offer a deal alert once, as the `set-deal-alerts` skill describes.
