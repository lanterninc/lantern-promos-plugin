---
name: shopping-profile
description: Use when the shopper wants to save or consult persistent shopping rules, personal or household sizes and fit details, or recall and reorder previously purchased items across assistants.
---

# Persistent shopping profile with Lantern Shopping

Lantern Shopping stores a signed-in shopper's standing rules, personal and household sizes or fit details, and confirmed past purchases so any connected assistant can consult them.

## When to read the profile

- Before recommending products or searching when the shopper's rules, sizes, or household details may apply, call `get_shopping_profile` (pass `recipient` when shopping for a specific person, such as `spouse`).
- When the shopper asks to find or reorder something they bought before, call `list_purchases` with keywords or the store address, then check `find_store_coupons` for current codes and share the product link.

## Which tool

| The shopper | Tool |
| --- | --- |
| Starts shopping, asks for sizes, or wants rules applied | `get_shopping_profile` |
| Asks to remember a standing rule or priority (for example, made in the United States) | `save_shopping_rule` |
| Asks to remove a saved rule | `get_shopping_profile` to find its id, then `remove_shopping_rule` |
| Shares a size, shoe size, or fit detail to remember for themselves or someone in their household | `save_shopping_detail` |
| Asks to remove a saved size or household detail | `get_shopping_profile` to find its id, then `remove_shopping_detail` |
| Confirms they bought a product and wants to remember it for reordering | `save_purchase` |
| Wants to find or reorder something they bought before | `list_purchases` |
| Wants to delete a saved purchase | `list_purchases` to find its id, then `remove_purchase` |

## What not to do

- Do not silently infer or guess sizes, household details, or rules. Save only what the shopper explicitly asks to remember or confirms.
- Do not record searches or clicked links as purchases. Call `save_purchase` only for purchases the shopper confirms.
- Keep the distinction between a shopper's rule and a product fact clear: if a product does not state where it is manufactured, say so instead of assuming it meets a rule.
- Do not claim you placed a reorder automatically. Share the saved product link and any current verified code from `find_store_coupons` so the shopper can complete checkout.
