# Lantern Promos

Lantern Promos finds discount codes and sale prices while you shop with Antigravity. It collects codes from online stores and tests many of them on real carts, so the agent can tell you which code worked, what it gives, and open the store with it applied.

It is free and needs no account.

## Install

```
agy plugin install https://github.com/lanterninc/lantern-promos-plugin
```

The plugin connects Antigravity to `https://mcp.lanternpromos.com/mcp`. There is nothing to sign in to.

## Use it

Shop as you normally would. When you are about to buy something online, the agent checks Lantern Promos for a code. You can also ask:

- "Is there a code that works at allbirds.com?"
- "Find me a deal on running shoes."
- "Test the codes on these and give me the link."

Or run `/find-codes-and-deals` to ask for codes and deals directly.

## What to expect

- The agent tells you whether a real cart accepted a code and when it was last checked. An untested code is called untested.
- It gives you a link that opens the store with the code applied. You complete the purchase yourself.
- It does not make up codes, and it says when the list may be incomplete.

## Privacy

The agent sends Lantern Promos the store or product you ask about and, when you ask it to test a code, the items you picked. How Lantern handles that: https://lantern.is/shopper-privacy

Made by [Lantern](https://lantern.is). MIT License.
