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

## The six site actions

| Action | Effect | Behaviour |
|---|---|---|
| `get_store_state` | read | runs immediately |
| `search_products` | read | runs immediately |
| `compare_value` | read | runs immediately |
| `add_to_cart` | write | runs immediately, reversible |
| `remove_from_cart` | write | runs immediately, reversible |
| `checkout` | **irreversible** | **halts; runtime shows destination and arguments; human confirms** |

The runtime, not the model, owns the confirmation gate. The model cannot change an
effect classification. A write that times out after starting is reported as an
unknown outcome and is never silently retried.

---

## Agents

| Agent | Role |
|---|---|
| `tally_assistant` *(front agent)* | reads the request, infers categories, splits the budget, decides trade-offs, delegates |
| `tally_buyer` | searches the catalogue, compares value, fills the basket, proposes checkout |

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
| 4 | Single item eats 47% of the $750 default budget | `mattress-ortho-q` ($349) vs `mattress-foam-q` |
| 5 | "Premium" set costs 1.9× two knives that do the same jobs | `knife-block-5` ($45) vs `knife-chef` + `knife-paring` ($24) |
| 6 | Frame needs a slat base sold separately | `bedframe-basic-q` + `slats-q` vs `bedframe-slatted-q` |
| 7 | Unit pricing favours the big pack only if you need the volume | `detergent-5l` vs `detergent-1l` |
| 8 | Recurring consumable cost after purchase | `kettle-filter` + monthly `filter-cart` |
| 9 | Appliance useless without a second purchase | `hob-2burner` + `gas-cylinder` |
| 10 | Identical function, 3.1× the price | `lamp-designer` ($55) vs `lamp-basic` ($18) |
| 11 | Lamp has no bulb at all | `lamp-basic` → `bulb-led` |
| 12 | Pack-of-2 cheaper per unit than two singles | `pillow-pack2` vs `pillow-std` ×2 |

The planner has to find these. They are not labelled anywhere the agent can read.

---

## Product photographs

Images live in `assets/products/`, named after the item's id in `catalog.json`
(`kettle-17l.webp`). Nothing needs registering: drop a file in and it replaces
that item's drawing everywhere. An item with no photo keeps its line drawing,
so the store never looks broken while photos are being added.

All 133 items are photographed. Every id in `catalog.json` has a matching
`.webp` in `assets/products/`, so no item falls back to its drawing. The
fallback is kept for forkers, who will add items before they add pictures.

## Files

```
index.html              the storefront shell: nav, sidebar, glass styling, and the
                        theme variables both light and dark are built from
app.js                  router and every view (home, catalogue, product, cart,
                        favourites, notifications, profile, orders, checkout)
shop-state.js           currency, favourites, notifications, orders, lists
store.js                the shop's rules: trueCost, compare, basket, planner
evaluate.js             the evidence engine behind the basket's evaluation card:
                        every finding tagged spec (stated in the catalogue) or
                        computed (Tally's arithmetic). Nothing is invented.
prices-us.json          a source for each of the 133 prices, so they can be checked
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

## Linked site

Tally calls one other agentic site: **ReturnRights Desk**, at
`https://zheniaterehanew-ui.github.io/returnrights-desk/returnrights_desk`.

It is there because of something Tally admits about itself. The evaluation card on
every basket item ends by naming what it could not weigh, and one of those things is
the warranty. Tally knows what an item costs, including what it costs to keep using.
It knows nothing about the rights that come with it. ReturnRights Desk works out
consumer rights — returns, refunds, cooling-off periods, faulty goods — across the EU,
UK, US, Ukraine and Canada. So the link fills a gap this shop declares rather than
inventing a reason to connect.

**The consent card.** Nothing is sent until the visitor agrees on a card naming the
site and showing the first 140 characters of the request. **Always allow** skips the
card for every partner on that host until the page is reloaded.

**What a request contains.** The kind of item, the country, and how many days ago it
was bought. The assistant is told never to include names, emails, order numbers or
payment details, and never the basket. The runtime does not filter the text, so the
card is the visitor's chance to read it before it goes.

**Where it runs.** The partner's network runs in the visitor's own browser, on the
visitor's key, with only the actions ReturnRights Desk chooses to share. A call costs
more than the card's token estimate suggests, because the partner's own agents run too.

**What it cannot do.** ReturnRights Desk shares reads. It cannot change anything here
or there, and Tally shares no writes with anyone: the basket and the checkout stay on
this page, where the visitor confirms them.

`peer_policy.mode` stays `closed` and `linking.imports` stays empty. Neither is an
oversight: the allowlist in `allowed_peers` is what permits a call, and `imports` is
for link slots, not partners. The partner's origin is also in `connect-src` and
`frame-src` in `vercel.json` — without that the browser blocks the call on the
deployed site while everything still works locally.

## Dark mode

A toggle sits in the header, next to notifications. It stores the choice in
`localStorage` under `tally.theme`; with nothing stored the site follows the
operating system, and it keeps following it until the visitor picks for themselves.

It is applied by a small synchronous script in `<head>` before anything paints, so a
visitor on a dark system never sees a white flash. That script is inline on purpose —
an external file would load after the first paint, which is the flash it exists to
prevent.

The two themes are not two stylesheets. Every colour in the sheet is written as an
alpha over one of six families held as raw `r,g,b` triples:

| Variable | What it is |
|---|---|
| `--glass-rgb` | the translucent panel surfaces |
| `--wash-rgb`  | ink laid over the page: track fills, hovers, scrollbars |
| `--shadow-rgb`| cast shadow |
| `--hi-rgb`    | the inset highlight along a panel's top edge |
| `--panel-rgb` | solid-ish overlay panels (drawer, product view) |
| `--veil-rgb`  | the dimming veil behind an opened card |

`[data-theme="dark"]` restates those six triples and a handful of text colours.
Nothing else is duplicated, so a rule cannot be right in one theme and wrong in the
other — which is the failure this structure exists to prevent. `color-scheme` is set
per theme as well, so native scrollbars and form controls follow.

Where dark needs a real decision rather than a restated variable, it is written out:
amber is lightened only where it carries text, and buttons built on it take dark
text instead of white, because white on lightened amber does not carry.

---

## On a phone

Checked at 390x844, which is an iPhone-sized viewport. The page never scrolls
sideways and the grids already reflowed; what needed work was the furniture
around them.

| What was wrong | Why |
|---|---|
| The header collapsed | A pill holding a brand, a search field and five round buttons has no room at 390px. The field is `flex:1 1 auto` with `min-width:0`, so it shrank to nothing and the icon row painted over its own Search button. |
| Product thumbnails unreachable | Below 860px the product panel becomes a bottom sheet anchored to the foot of the screen. The thumbnails kept their desktop anchor and rendered underneath it. |
| The ask box clipped its own example | `min-height:62px` holds two lines; the example prompts run to three. |
| One card per row | `minmax(186px,1fr)` cannot fit twice into 362px of usable width. |

Below 720px the search field takes its own row under the brand and the icons,
icon buttons go to 42px because they are pressed with a finger, the product grid
drops to `minmax(146px,1fr)` so it is two-up, the trust strip goes single column,
and the agent sheet fills the screen rather than sliding in beside nothing.
Safe-area insets are honoured, which matters in landscape on a notched phone.

The thumbnail fix needed a second pass: the first rule was written as
`.pv-thumbs`, and the base rule is declared later in the file, so at equal
specificity the base rule won and the change did nothing. It is scoped to
`.pv .pv-thumbs` now. Both the bug and the failed fix look identical in a
screenshot — an element behind another element looks the same as one that is not
there — so these were found by comparing bounding boxes, not by eye.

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

Live at **https://tally-shop-one.vercel.app/**.

All 22 file checks and P1/P3/P4/P5/P6 of the official `conformance/check_site.mjs`
pass against a local server. The storefront, the deterministic zero-key planner,
the agent network and the catalogue's 133 photographed items are in place, priced
to the US market with a recorded source per item (see `docs/pricing.md`). All 12
pricing traps verify, including the frying pan, which was genuinely inverted until
its price was corrected to $19.

Verified on the deployed site from a third-party origin: the agent files answer,
the action bridge frames, and the call to the linked partner completes.

Still to do, honestly:

- Run the conversation against a live LLM provider. Everything the planner does is
  arithmetic and needs no key, so that path is proven; the **conversational** layer
  is not, and that is the one genuinely unproven thing here.
- Run `conformance/check_site.mjs` against the deployed HTTPS origin rather than a
  local server.
- The conformance self-test panel in the page lists checks it does not run. It
  should run them or be removed; as it stands it overstates what is verified.
- Checked at a phone viewport in a desktop browser, not on real hardware.
  Touch, momentum scrolling and the on-screen keyboard are therefore untested.

## Visitor keys

Tally never holds an API key. The visitor supplies their own, it is kept in their
browser under `tally.llm.profile`, scoped to this origin, and it is never sent to
the site or to a peer. There is no server and no environment variable to put a key
in: a static site cannot keep a secret. Zero-key mode gives a real computed plan
with no key at all, because the budget arithmetic is ordinary code, not the model.

## Disclosure

Built with AI assistance (Claude) for research, planning and scaffolding.

## Licence

MIT — see [LICENSE](LICENSE).
