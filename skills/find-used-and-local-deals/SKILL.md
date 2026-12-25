---
name: find-used-and-local-deals
description: Use when the user wants to buy something used, second-hand or from a local seller, wants to pick an item up nearby, or mentions Facebook Marketplace.
---

# Find used and local deals with Lantern Shopping

Lantern Shopping searches Facebook Marketplace listings in the United States with `find_local_deals`, from the Lantern Shopping connector. It returns up to 10 listings. When it finds the shopper's location, it ranks results by area: nearest areas first, cheapest first within each area. If no location is given or found, it shows the cheapest listings first. Broken items and items sold for parts are hidden by default.

## Steps

1. If the shopper gave a place, use it: a city with its state, like Austin, TX, or a US ZIP code. If not, tell them Lantern Shopping can search near them if they give their city or ZIP code, or search now for listings that ship. A city or ZIP code is all the search needs, so do not ask for a street address.
2. Say you are checking Lantern Shopping, then search with what they want, and their top price if they gave one. Leave the condition out unless they want only new items, because a search cannot be limited to used ones.
3. For each listing you share, give its price, where it is, whether it can be picked up or shipped, and its link.
4. Say the listings are from Facebook Marketplace, found through Lantern Shopping, and that Lantern Shopping has not checked the listings or their sellers.
5. If the shopper would also buy new, offer to check stores for a deal, as the `find-codes-and-deals` skill describes.

The tool's own description says what to send and what the answer means. Follow it over this page, because it changes with the server.

If the tool is not available, say Lantern Shopping is not connected and that it can be added in the app's connector, app or plugin settings. Do not answer from memory in its place.

Include this affiliate disclosure once in every answer: "Some links Lantern Shopping gives you can be affiliate links. If you buy through one, Lantern Shopping may earn a commission. It does not change the price you pay."

## What not to do

- Do not invent a listing, a price or a seller's details. Share only what the answer returned.
- Do not say an item is in good condition, or a seller is trustworthy, unless the listing itself says so, and then say it is the seller's claim.
- Do not contact a seller or arrange a purchase. The shopper does that on Facebook Marketplace.
