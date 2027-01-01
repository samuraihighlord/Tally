// Tally's shop logic. No AI in here: these are the rules the site itself knows,
// so the assistant and the page always agree.
//
// The interesting part is trueCost(). A price tag is not what an item costs you:
// a pan with no lid, a frame with no slats and a lamp with no bulb all cost more
// than they say. Every comparison goes through it.

let CATALOG = null, BY_ID = {}, NEEDS = {}, CONFIG = {};
const cart = new Map();              // item id -> qty
let lastSearch = null;

/** Load the shop's data. Call once before anything else. */
export async function load(catalogUrl = "catalog.json", configUrl = "config.json") {
  CATALOG = await (await fetch(catalogUrl)).json();
  CONFIG  = await (await fetch(configUrl)).json().catch(() => ({}));
  BY_ID   = Object.fromEntries(CATALOG.items.map(i => [i.id, i]));
  NEEDS   = CATALOG.needs || {};
  return { CATALOG, CONFIG };
}

export const catalog  = () => CATALOG;
export const config   = () => CONFIG;
export const item     = id => BY_ID[id];
export const label    = c => (CATALOG.categories.find(x => x.id === c) || {}).label || c;
// Pad to the currency's own decimals, so a total reads $744.50 and not $744.5.
export const money    = n => {
  const c = CONFIG?.currency || {};
  const d = c.decimals ?? 2;
  return (c.symbol || "$") + n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
};

/* ---------------------------------------------------------------- true cost */

/**
 * What an item really costs, counting anything it cannot be used without.
 * `owned` is a set of ids already paid for, so a second lamp doesn't re-buy the bulb.
 * Walks `requires` recursively and guards against a loop.
 */
export function trueCost(id, owned = new Set(), seen = new Set()) {
  const it = BY_ID[id];
  if (!it || seen.has(id)) return { total: 0, extras: [] };
  seen.add(id);
  let total = it.price;
  const extras = [];
  for (const req of it.requires || []) {
    if (owned.has(req) || seen.has(req)) continue;
    const sub = trueCost(req, owned, seen);
    total += sub.total;
    extras.push({ id: req, name: BY_ID[req]?.name, price: BY_ID[req]?.price });
    extras.push(...sub.extras);
  }
  return { total, extras };
}

/** Cost per unit, where "unit" means whatever the item is actually sold by. */
/**
 * What an item costs to keep using, as distinct from what it costs to own.
 *
 * `trueCost` answers "what must I buy before this works at all" — the lid, the
 * bulb, the blades. It deliberately says nothing about what gets consumed
 * afterwards, and that gap is how a cheap printer beats an ink tank: $134
 * against $197 to buy, and $989 against $197 once 4,000 pages are printed.
 *
 * Returns null unless the catalogue actually states a consumption rate, because
 * a running cost that is guessed at is worse than none.
 */
export function runningCost(id, uses) {
  const it = BY_ID[id];
  if (!it) return null;
  const a = it.attrs || {};

  // A printer: pages per cartridge, against the cartridge it requires.
  if (a.pages_per_cart > 0) {
    const refill = (it.requires || []).map(r => BY_ID[r]).find(Boolean);
    if (!refill) return null;
    const pages = uses || 4000;
    const refills = Math.max(0, Math.ceil(pages / a.pages_per_cart) - 1);
    return {
      unit: "page", uses: pages,
      perUse: refill.price / a.pages_per_cart,
      total: trueCost(id).total + refills * refill.price,
      note: `${a.pages_per_cart.toLocaleString()} pages per ${refill.name.toLowerCase()}`
    };
  }

  // Anything that names a part to be replaced on a schedule.
  const part = (it.requires || []).map(r => BY_ID[r]).find(r => r?.attrs?.lasts_months > 0);
  if (part) {
    const months = uses || 24;
    const extra = Math.max(0, Math.ceil(months / part.attrs.lasts_months) - 1);
    return {
      unit: "month", uses: months,
      perUse: part.price / part.attrs.lasts_months,
      total: trueCost(id).total + extra * part.price,
      note: `${part.name.toLowerCase()} replaced every ${part.attrs.lasts_months} month${part.attrs.lasts_months === 1 ? "" : "s"}`
    };
  }
  return null;
}

export function unitCost(it) {
  const a = it.attrs || {};
  if (a.pack_size   > 1) return { per: it.price / a.pack_size,   unit: "each" };
  if (a.pieces      > 1) return { per: it.price / a.pieces,      unit: "piece" };
  if (a.volume_l    > 0) return { per: it.price / a.volume_l,    unit: "litre" };
  if (a.washes      > 0) return { per: it.price / a.washes,      unit: "wash" };
  if (a.capacity_l  > 0) return { per: it.price / a.capacity_l,  unit: "litre of capacity" };
  return { per: it.price, unit: "item" };
}

/* ------------------------------------------------------------------- search */

/** effect: read — find items, with their true cost rather than their price tag. */
export function searchProducts({ category, max_price, query, limit = 25 } = {}) {
  let found = CATALOG.items;
  if (category) found = found.filter(i => i.category === category);
  if (query) {
    const q = query.toLowerCase();
    found = found.filter(i => i.name.toLowerCase().includes(q) || (i.note || "").toLowerCase().includes(q));
  }
  const owned = new Set(cart.keys());
  let rows = found.map(i => {
    const tc = trueCost(i.id, owned);
    return {
      id: i.id, name: i.name, category: i.category, price: i.price,
      trueCost: tc.total,
      alsoNeeds: tc.extras.length ? tc.extras : undefined,
      flag: i.flag, note: i.note, attrs: i.attrs
    };
  });
  if (max_price != null) rows = rows.filter(r => r.trueCost <= max_price);
  rows.sort((a, b) => a.trueCost - b.trueCost);
  lastSearch = { category, query, max_price, count: rows.length };
  return { ok: true, count: rows.length, items: rows.slice(0, limit) };
}

/* ------------------------------------------------------------------ compare */

/**
 * effect: read — rank candidates and say, in words, why one beats another.
 * This is where the catalogue's traps get caught.
 */
export function compareValue({ candidate_ids, need } = {}) {
  const owned = new Set(cart.keys());
  const ids = (candidate_ids && candidate_ids.length)
    ? candidate_ids
    : (need ? candidatesFor(need) : []);
  if (!ids.length) return { ok: false, reason: "Give candidate_ids, or a need from the needs list." };

  const rows = ids.filter(id => BY_ID[id]).map(id => {
    const it = BY_ID[id], tc = trueCost(id, owned), uc = unitCost(it);
    const notes = [];
    if (tc.total > it.price) {
      notes.push(`priced ${money(it.price)} but needs ${tc.extras.map(e => e.name).join(" and ")} — ${money(tc.total)} in total`);
    }
    if (uc.unit !== "item") notes.push(`${money(Math.round(uc.per))} per ${uc.unit}`);
    if (it.attrs?.capacity_l != null && it.attrs.capacity_l < 1.5) notes.push("small capacity — check it is big enough");
    if (it.attrs?.battery_hours != null) notes.push(`${it.attrs.battery_hours} hours per charge`);
    if (it.attrs?.consumable || (it.requires || []).some(r => BY_ID[r]?.attrs?.lasts_months)) notes.push("has a running cost after purchase");
    return { id, name: it.name, price: it.price, trueCost: tc.total, perUnit: Math.round(uc.per), unit: uc.unit, notes };
  });

  rows.sort((a, b) => a.trueCost - b.trueCost);
  const best = rows[0], worst = rows[rows.length - 1];
  const verdict = rows.length > 1 && worst.trueCost > best.trueCost
    ? `${best.name} is ${money(worst.trueCost - best.trueCost)} cheaper than ${worst.name} once everything it needs is counted.`
    : `${best?.name} is the only candidate that fits.`;
  return { ok: true, need, ranked: rows, best: best?.id, verdict };
}

function candidatesFor(need) {
  for (const list of Object.values(NEEDS)) {
    const hit = list.find(n => n.need === need);
    if (hit) return hit.candidates;
  }
  return [];
}

/* --------------------------------------------------------------------- cart */

/** effect: write — reversible. */
export function addToCart({ item_id, qty = 1 } = {}) {
  if (!BY_ID[item_id]) return { ok: false, reason: `No item called ${item_id}.` };
  const max = CONFIG?.limits?.max_items_in_basket ?? 25;
  if (cart.size >= max && !cart.has(item_id)) return { ok: false, reason: `The basket holds at most ${max} different items.` };
  cart.set(item_id, (cart.get(item_id) || 0) + qty);
  return { ok: true, ...getCart() };
}

/** effect: write — reversible. */
export function removeFromCart({ item_id, qty } = {}) {
  if (!cart.has(item_id)) return { ok: false, reason: `${item_id} is not in the basket.` };
  const left = qty == null ? 0 : cart.get(item_id) - qty;
  if (left > 0) cart.set(item_id, left); else cart.delete(item_id);
  return { ok: true, ...getCart() };
}

/** effect: read */
export function getCart() {
  const lines = [...cart].map(([id, qty]) => ({ id, qty, name: BY_ID[id].name, category: BY_ID[id].category, price: BY_ID[id].price, line: BY_ID[id].price * qty }));
  const total = lines.reduce((s, l) => s + l.line, 0);
  const missing = [];
  for (const [id] of cart) for (const r of BY_ID[id].requires || []) {
    if (!cart.has(r)) missing.push({ for: BY_ID[id].name, needs: BY_ID[r].name, id: r, price: BY_ID[r].price });
  }
  return { lines, total, count: lines.reduce((s, l) => s + l.qty, 0), missingRequirements: missing };
}

export function clearCart(){ cart.clear(); }

/** effect: irreversible — the RUNTIME shows this and waits for the human. */
export function checkout({ expected_total } = {}) {
  const c = getCart();
  if (!c.lines.length) return { ok: false, reason: "The basket is empty." };
  if (expected_total != null && expected_total !== c.total) {
    return { ok: false, reason: `The basket has changed: it is now ${money(c.total)}, not ${money(expected_total)}. Read it again.` };
  }
  const ref = "TLY-" + Math.random().toString(36).slice(2, 6).toUpperCase();
  cart.clear();
  return { ok: true, reference: ref, total: c.total, lines: c.lines, note: "Demo store: nothing was charged and no payment details were taken." };
}

/* ------------------------------------------------------- deterministic plan */

/** Read a plain-language request. Used by zero-key mode; the LLM does better. */
export function readRequest(text) {
  const t = (text || "").toLowerCase();

  // Find the budget. Prefer a number that carries a currency symbol or sits next to
  // a budget word; fall back to the largest number in the sentence. A bare "2" in
  // "2 bedrooms" must never be read as the budget.
  const sym = Object.values(CONFIG?.currencies || {}).map(c => c.symbol).join("");
  const num = "(\\d[\\d,.]*)\\s*([km])?";
  const patterns = [
    new RegExp("[" + (sym || "$") .replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "]\\s*" + num),
    new RegExp(num + "\\s*(?:dollars?|usd|bucks|naira|euros?|pounds?)"),
    new RegExp("(?:budget|spend|under|up to|max(?:imum)?|around|about)\\s*(?:of\\s*)?[^\\d]{0,4}" + num)
  ];
  let budget = null;
  for (const re of patterns) {
    const m = t.match(re);
    if (m) { budget = scale(m[1], m[2]); break; }
  }
  if (budget == null) {
    const all = [...t.matchAll(new RegExp(num, "g"))].map(m => scale(m[1], m[2]));
    if (all.length) budget = Math.max(...all);
  }
  const lim = CONFIG?.budget || {};
  if (budget == null) budget = lim.default ?? 1000;
  budget = Math.min(Math.max(budget, lim.min ?? 1), lim.max ?? 1e9);

  const WORDS = {
    sleep:["sleep","bed","bedroom","mattress","rest"],
    kitchen:["kitchen","cook","cooking","food","meal","eat"],
    cleaning:["clean","cleaning","laundry","wash","tidy"],
    storage:["storage","store","wardrobe","shelf"],
    power:["light","lighting","lamp","power","electric","fan"],
    tech:["tech","laptop","computer","gadget","headphone","print"],
    care:["bathroom","toiletries","shave","hygiene","grooming","towel"],
    wear:["clothes","clothing","wear","shoes","outfit"],
    study:["study","school","student","desk","office","work","writing"],
    active:["gym","train","training","sport","exercise","fitness","workout","bike"]
  };
  let picked = Object.keys(WORDS).filter(c => WORDS[c].some(w => t.includes(w)));
  const furnishing = /bare flat|empty flat|moving in|new place|furnish|apartment|first flat/.test(t);
  if (furnishing || !picked.length) picked = ["sleep","kitchen","cleaning","storage","power"];

  const weights = Object.fromEntries(picked.map(c => [c, 1]));
  // Check every keyword of a category, not just the first: "I already have a bed"
  // must drop Sleep even though the word "sleep" never appears.
  for (const c of picked) {
    const any = WORDS[c].join("|");
    if (new RegExp(`(${any})[^.]{0,40}(matter|most|priority|important|focus)`).test(t)) weights[c] = 2.2;
    if (new RegExp(`(already (have|got)|don'?t need|no need for|skip|without)[^.]{0,25}(${any})`).test(t)) weights[c] = 0;
  }
  let kept = picked.filter(c => weights[c] > 0);
  // If the only thing named was then excluded ("no need for a kitchen"), fall back to
  // the household default minus whatever was ruled out, rather than returning nothing.
  if (!kept.length) {
    const base = ["sleep", "kitchen", "cleaning", "storage", "power"].filter(c => weights[c] !== 0);
    kept = base.length ? base : ["sleep", "kitchen"];
    for (const c of kept) if (weights[c] == null) weights[c] = 1;
  }
  return { budget, categories: kept, weights, raw: text };
}

/** "1,200" -> 1200 ; "2k" -> 2000 ; "1.5m" -> 1500000 */
function scale(digits, suffix) {
  const n = parseFloat(String(digits).replace(/,/g, ""));
  if (!isFinite(n)) return null;
  return suffix === "k" ? n * 1e3 : suffix === "m" ? n * 1e6 : n;
}

/**
 * Fill a basket against a budget, then trade down until it fits.
 * Deterministic, so zero-key mode gives a real answer rather than a recording.
 * Returns the basket, the per-category split, the swaps and a plain-language account.
 */
export function planBasket(request) {
  const { budget, categories, weights } = typeof request === "string" ? readRequest(request) : request;
  const log = [], swaps = [], why = [];
  clearCart();

  log.push(`planner: ${CATALOG.categories.length} categories available, ${categories.length} relevant`);
  const wsum = categories.reduce((s,c) => s + weights[c], 0);
  const share = Object.fromEntries(categories.map(c => [c, Math.round(budget * weights[c] / wsum)]));
  log.push(`planner: proposing split → ${categories.map(c => `${label(c)} ${Math.round(weights[c]/wsum*100)}%`).join(", ")}`);

  // Fill: best true-cost candidate per need, essentials first.
  const chosen = [];
  for (const cat of categories) {
    const needs = [...(NEEDS[cat] || [])].sort((a,b) => a.priority - b.priority);
    log.push(`buyer: search_products(category='${cat}') → ${searchProducts({category:cat}).count} results`);
    for (const n of needs) {
      const cmp = compareValue({ candidate_ids: n.candidates });
      if (!cmp.ok || !cmp.best) continue;
      // Start from the best thing that answers the need, not the cheapest.
      // A shopper puts what they actually want in the trolley and cuts back at
      // the till; starting at the bottom leaves nothing to trade down to, so
      // the planner could only ever delete. `ranked` is sorted by true cost
      // ascending, so the last row is the most complete option — a proxy for
      // "best", and an honest one in this catalogue, where the dearer candidate
      // is the larger or better-equipped one.
      const pick = cmp.ranked[cmp.ranked.length - 1];
      if (cmp.ranked.length > 1) {
        log.push(`buyer: ${n.need} → starting with ${pick.id} (${money(pick.trueCost)}), the best of ${cmp.ranked.length}`);
      }
      if (pick.trueCost > pick.price) {
        log.push(`buyer: ${pick.id} requires extras → true cost ${pick.trueCost.toLocaleString()}, not ${pick.price.toLocaleString()}`);
      }
      chosen.push({ id: pick.id, need: n.need, priority: n.priority, category: cat, candidates: n.candidates });
      addToCart({ item_id: pick.id });
      for (const r of BY_ID[pick.id].requires || []) if (!cart.has(r)) {
        addToCart({ item_id: r });
        chosen.push({ id: r, need: n.need + " (required extra)", priority: n.priority, category: cat, candidates: [r] });
      }
    }
  }

  let c = getCart();
  const startTotal = c.total;
  log.push(`buyer: subtotal ${startTotal.toLocaleString()} → ${startTotal > budget ? `over budget by ${(startTotal-budget).toLocaleString()}` : "within budget"}`);

  // Trade down: cheapest alternative first, then drop the least essential.
  let guard = 0;
  while (getCart().total > budget && guard++ < 60) {
    const over = getCart().total - budget;
    let best = null;
    for (const ch of chosen) {
      if (!cart.has(ch.id)) continue;
      const alt = ch.candidates
        .filter(a => a !== ch.id && BY_ID[a])
        .map(a => ({ a, saving: trueCost(ch.id).total - trueCost(a).total }))
        .filter(x => x.saving > 0)
        .sort((x,y) => y.saving - x.saving)[0];
      if (alt && (!best || alt.saving > best.saving)) best = { ch, to: alt.a, saving: alt.saving };
    }
    if (best) {
      const from = BY_ID[best.ch.id];
      removeFromCart({ item_id: best.ch.id });
      addToCart({ item_id: best.to });
      swaps.push({ from: from.id, to: best.to, saving: best.saving, reason: swapReason(from, BY_ID[best.to]) });
      log.push(`planner: trading down → ${from.id} (${from.price.toLocaleString()}) → ${best.to} (${BY_ID[best.to].price.toLocaleString()}), saves ${best.saving.toLocaleString()}`);
      best.ch.id = best.to;
      continue;
    }
    const drop = [...chosen].filter(x => cart.has(x.id)).sort((a,b) => b.priority - a.priority || BY_ID[b.id].price - BY_ID[a.id].price)[0];
    if (!drop || drop.priority === 1) { log.push(`buyer: cannot reach ${budget.toLocaleString()} without dropping an essential — still ${over.toLocaleString()} over`); break; }
    log.push(`planner: dropping ${drop.id} (${drop.need}) — least essential, saves ${BY_ID[drop.id].price.toLocaleString()}`);
    swaps.push({ from: drop.id, to: null, saving: BY_ID[drop.id].price, reason: `dropped — ${drop.need} can wait` });
    removeFromCart({ item_id: drop.id });
  }

  c = getCart();
  log.push(`buyer: subtotal ${c.total.toLocaleString()} → ${c.total <= budget ? `within budget, ${(budget-c.total).toLocaleString()} unspent` : "still over"}`);
  log.push(`buyer: add_to_cart ×${c.count} (reversible write)`);
  log.push("runtime: checkout proposal prepared — awaiting human confirmation");

  // Per-category split from what is actually in the basket.
  const allocation = categories.map(cat => ({
    category: label(cat),
    amount: c.lines.filter(l => l.category === cat).reduce((s,l) => s + l.line, 0)
  })).filter(a => a.amount > 0);

  for (const s of swaps.slice(0, 3)) why.push(s.reason);
  const needy = c.lines.filter(l => (BY_ID[l.id].requires || []).length);
  if (needy.length) why.push(`${needy[0].name} doesn't work on its own, so I added what it needs.`);
  why.push(c.total <= budget
    ? `That comes to ${money(c.total)}, leaving you ${money(budget - c.total)}.`
    : `I couldn't get under ${money(budget)} without cutting something you need. This is ${money(c.total - budget)} over.`);

  return { budget, allocation, basket: c.lines, total: c.total, startTotal, swaps, log, why, share };
}

function swapReason(from, to){
  const f = trueCost(from.id), t = trueCost(to.id);
  if (from.attrs?.pieces > 1 && !(to.attrs?.pieces > 1)) return `The ${from.name.toLowerCase()} was more than you need — one ${to.name.toLowerCase()} saved ${money(f.total - t.total)}.`;
  if (f.extras.length && !t.extras.length) return `${from.name} needs ${f.extras.map(e => e.name).join(" and ")} on top, so ${to.name} works out cheaper.`;
  return `Swapped ${from.name} for ${to.name}, saving ${money(f.total - t.total)}.`;
}
