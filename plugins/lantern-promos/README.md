# Lantern Shopping

Lantern Shopping finds discount codes and sale prices while you shop with Claude. It collects codes from online stores and tests many of them on real carts, so Claude can tell you which code worked, what it gives, and open the store with it applied.

Searching is free and needs no account.

## Example prompts

- "Is there a discount code that works at allbirds.com?" Claude lists the codes Lantern Shopping has for the store, what each one gives, and whether a real cart accepted it.
- "Find me a deal on running shoes." Claude lists running shoes on sale, with prices, store links and any code that applies.
- "Give me a link to allbirds.com with the best code applied." Claude gives a link that opens the store with the code applied, so you can finish the purchase there.
- "Find me a used PS5 near Austin, TX." Claude lists Facebook Marketplace listings near that place, cheapest first.
- "Email me when Allbirds has a sale on wool runners." Claude asks for your email address, shows you the terms, and sets a deal alert.

## Install

In Claude Code (2.1.275 or later):

```
/plugin install lantern-promos --marketplace lanterninc/lantern-promos-plugin
```

On older versions, add the marketplace first:

```
claude plugin marketplace add lanterninc/lantern-promos-plugin
/plugin install lantern-promos
```

The plugin connects Claude to `https://mcp.lanternshopping.com/mcp`. Searching needs no sign-in. You sign in to Lantern Shopping only to see or stop your deal alerts, or to delete your account.

Using Claude on the web, desktop or phone? Add Lantern Shopping as a connector with the link at https://lanternshopping.com/#claude.

## Use it

Shop as you normally would. When you are about to buy something online, Claude checks Lantern Shopping for a code. You can also ask, as in the example prompts above, or use a command in Claude Code:

| Command | What it does |
| --- | --- |
| `/lantern-promos:codes <store>` | Lists the discount codes Lantern Shopping has for a store |
| `/lantern-promos:deals <product>` | Finds products on sale, each with a code that applies |

## What to expect

- Claude tells you whether a real cart accepted a code and when it was last checked. An untested code is called untested.
- Claude gives you a link that opens the store with the code applied. You complete the purchase yourself.
- Facebook Marketplace listings come with their price, place and link. Lantern Shopping has not checked them or their sellers.
- Before it sets a deal alert, Claude asks for your email address and shows you Lantern Shopping's terms and privacy notice. Seeing or stopping your alerts, or deleting your account, happens after you sign in to Lantern Shopping.
- Claude does not make up codes, and it says when the list may be incomplete.

## Privacy

Claude sends Lantern Shopping the store or product you ask about and, when you ask it to test a code, the items you picked. For a Facebook Marketplace search it sends the ZIP code or city you give, and for a deal alert, the email address you give. How Lantern Shopping handles that: https://lanternshopping.com/privacy

## Affiliate commissions

Some links Lantern Shopping gives you can be affiliate links. If you buy through one, Lantern Shopping may earn a commission. It does not change the price you pay.

Lantern Shopping is run by Listenmore Technology Inc. MIT License.
