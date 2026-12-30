# Tally

**everything up to the last click**

Tell Tally what you need and what you can spend. It splits the budget across
categories, fills a basket from this store's own catalogue, explains the
trade-offs it made, and then stops. Checkout is the only irreversible action,
and only a human can press it.

Built for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/),
conforming to the [Minimum Viable Specification for a Worldwide Agentic Web](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md).

> **Demo store.** The catalogue and every price in it are invented. The reasoning
> is real. Prices come from this site's own `catalog.json`, never from the open web —
> which is how a forked Tally works too: it reads the shop's own prices.

---

## Why this exists

Every online shop can tell you the cheapest kettle. None of them can take a fixed
budget and decide how to spend it across unrelated needs, then defend the split.
That is the gap between searching and deciding.

AI agents already browse shops in volume and almost never finish: roughly 87% of
agent page interactions are product pages, and about 2.2% ever reach a cart or
checkout. Tally is built so the agent finishes the work and the human only approves it.

---

## What it is, in three layers

| Layer | What it is | For |
|---|---|---|
| The action wrapper | one line to expose a site function to the agent | developers |
| The box | a forkable storefront built on it | shop owners |
| Tally | this live demo store | anyone |

---

## Fork it

1. Fork this repo.
2. Replace **`catalog.json`** with your products.
3. Edit **`config.json`** — store name, currency, budget range, example prompts.
4. Deploy to any static host.

Nothing shop-specific lives anywhere else. If a product name or a currency symbol
ever appears outside those two files, that is a bug — the forkability claim depends
on it.

**Honest about who this is for:** forking still needs a developer, a static host,
and the visitor needs their own LLM key (or zero-key mode). The realistic user is a
developer building for a shop owner, not the shop owner alone.

---

## The four site actions

| Action | Effect | Behaviour |
|---|---|---|
| `search_products` | read | runs immediately |
| `compare_value` | read | runs immediately |
| `add_to_cart` | write | runs immediately, reversible |
| `checkout` | **irreversible** | **halts; runtime shows destination and arguments; human confirms** |

The runtime, not the model, owns the confirmation gate. The model cannot change an
effect classification. A write that times out after starting is reported as an
unknown outcome and is never silently retried.

---

## Agents

| Agent | Role |
|---|---|
| `planner` *(front agent)* | reads the request, infers categories, splits the budget, decides trade-offs, delegates |
| `buyer` | searches the catalogue, compares value, fills the basket, proposes checkout |

---

## The catalogue is deliberately mean

`catalog.json` is the heart of this project. A flat list of sensibly-priced goods
gives the planner nothing to reason about and makes the demo theatre. These traps are
built in, and each is discoverable from structured fields rather than from prose:

| # | Trap | Where |
|---|---|---|
| 1 | Cheaper pan, lid sold separately — costs more in total | `pan-20-basic` + `lid-20` vs `pan-24-lidded` |
| 2 | Cheap kettle too small to fill a pot | `kettle-1l` (1.0L) vs `kettle-17l` (1.7L) |
| 3 | Bundle only wins above four items | `pot-set-4` vs `pot-4l` |
| 4 | Single item eats ~48% of a ₦200,000 budget | `mattress-ortho-q` vs `mattress-foam-q` |
| 5 | "Premium" set costs 2.7× two knives that do the same jobs | `knife-block-5` vs `knife-chef` + `knife-paring` |
| 6 | Frame needs a slat base sold separately | `bedframe-basic-q` + `slats-q` vs `bedframe-slatted-q` |
| 7 | Unit pricing favours the big pack only if you need the volume | `detergent-5l` vs `detergent-1l` |
| 8 | Recurring consumable cost after purchase | `kettle-filter` + monthly `filter-cart` |
| 9 | Appliance useless without a second purchase | `hob-2burner` + `gas-cylinder` |
| 10 | Identical function, 4.5× the price | `lamp-designer` vs `lamp-basic` |
| 11 | Lamp has no bulb at all | `lamp-basic` → `bulb-led` |
| 12 | Pack-of-2 cheaper per unit than two singles | `pillow-pack2` vs `pillow-std` ×2 |

The planner has to find these. They are not labelled anywhere the agent can read.

---

## Product photographs

Images live in `assets/products/`, named after the item's id in `catalog.json`
(`kettle-17l.webp`). Nothing needs registering: drop a file in and it replaces
that item's drawing everywhere. An item with no photo keeps its line drawing,
so the store never looks broken while photos are being added.

30 of 133 items are photographed. The remaining 103, with the subject line and
the exact style block for each, are listed in
[docs/remaining-images.md](docs/remaining-images.md).

## Files

```
index.html              the storefront shell: nav, sidebar, glass styling
app.js                  router and every view (home, catalogue, product, cart,
                        favourites, notifications, profile, orders, checkout)
shop-state.js           currency, favourites, notifications, orders, lists
store.js                the shop's rules: trueCost, compare, basket, planner
icons.js                82 inline product drawings, MIT
site-actions.js         the six site actions, with read/write/irreversible effects
tally-site.js           boots the agent runtime into the page
agent-manifest.json     networks, front agent, router metadata, peer policy
tally.network.json      resolved data-only network definition (planner + buyer)
links.json              symbolic peer-network bindings
runtime/                reference browser runtime
catalog.json       ←    FORKABLE — the products, in USD, with the needs map
config.json        ←    FORKABLE — name, currencies, budget, examples
vercel.json             CORS on agent artifacts, strict CSP
LICENSE                 MIT
```

One page, not several: the browser runtime only lives while the page is open, so
navigating away would end the session. Catalogue and checkout are sections, not pages.

---

## Keys and privacy

- Zero-key demo mode works with no key at all.
- A visitor-supplied key is stored in origin-scoped `localStorage` and can be deleted
  in one click from the AI settings panel.
- The key goes only to the router the visitor selects. It is never sent to this site,
  to a peer site, or into any prompt, trace or log.
- This page loads **zero external resources** — no webfonts, no CDN, no analytics —
  because any script on this origin could read the key. Don't add any.
- Use a key with a spending limit.

---

## Running locally

Serve over HTTP, not `file://`, so modules and JSON load:

```
npx serve .
```

---

## Status

All 22 file checks and P1/P3/P4/P5/P6 of the official `conformance/check_site.mjs` pass.
The storefront, the deterministic zero-key planner and the agent network are in place.
Still to do: test against a live LLM provider, and publish a peer site on a second origin.

## Disclosure

Built with AI assistance (Claude) for research, planning and scaffolding.

## Licence

MIT — see [LICENSE](LICENSE).
