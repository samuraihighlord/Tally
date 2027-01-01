// Browser-side state for the storefront: currency, favourites, recently viewed,
// orders and notifications. The agent's own engine lives in store.js; this is the
// part a visitor changes by clicking. Everything persists in origin-scoped
// localStorage and degrades to in-memory if storage is unavailable.
import * as Store from "./store.js";

const KEY = "tally.shop.v1";
const mem = {};
const safe = {
  get(k){ try { return localStorage.getItem(k); } catch { return mem[k] ?? null; } },
  set(k,v){ try { localStorage.setItem(k,v); } catch { mem[k] = v; } }
};

const listeners = new Set();
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => { persist(); listeners.forEach(f => { try { f(state); } catch {} }); };

export const state = {
  currency: "USD",
  favourites: [],        // item ids
  recent: [],            // item ids, newest first
  orders: [],            // {ref, lines, total, placed, status}
  dismissed: [],         // notification ids
  lists: [],             // {id, name, budget, items[]}
  lastPlan: null,        // the agent's most recent plan
  agentAdded: []         // ids the agent put in the basket, to mark them in the cart
};

function persist(){
  safe.set(KEY, JSON.stringify({
    currency: state.currency, favourites: state.favourites, recent: state.recent,
    orders: state.orders, dismissed: state.dismissed, lists: state.lists,
    agentAdded: state.agentAdded
  }));
}

export function restore(){
  try {
    const raw = safe.get(KEY);
    if (raw) Object.assign(state, JSON.parse(raw));
  } catch {}
  const avail = Store.config()?.currencies || {};
  if (!avail[state.currency]) state.currency = "USD";
}

/* ----------------------------------------------------------------- currency */

export function currencies(){ return Store.config()?.currencies || { USD:{symbol:"$",rate:1,decimals:2} }; }

export function setCurrency(code){
  if (currencies()[code]) { state.currency = code; emit(); }
}

/** Convert a base-currency (USD) amount and format it in the chosen currency. */
export function money(usd){
  const c = currencies()[state.currency] || { symbol:"$", rate:1, decimals:2 };
  const v = usd * c.rate;
  const d = v >= 1000 ? 0 : c.decimals;
  return c.symbol + v.toLocaleString("en-US", { minimumFractionDigits:d, maximumFractionDigits:d });
}

/** Read a number the visitor typed in their own currency, back into USD. */
export function toBase(amount){
  const c = currencies()[state.currency] || { rate:1 };
  return amount / c.rate;
}

/* --------------------------------------------------------------- favourites */

export const isFavourite = id => state.favourites.includes(id);
export function toggleFavourite(id){
  const i = state.favourites.indexOf(id);
  if (i >= 0) state.favourites.splice(i,1); else state.favourites.unshift(id);
  emit();
  return isFavourite(id);
}
export const favourites = () => state.favourites.map(Store.item).filter(Boolean);

/* ----------------------------------------------------------- recently viewed */

export function sawProduct(id){
  state.recent = [id, ...state.recent.filter(x => x !== id)].slice(0, 12);
  emit();
}
export const recent = () => state.recent.map(Store.item).filter(Boolean);

/* --------------------------------------------------------------------- cart */
// The basket itself lives in store.js, so the agent and the page always agree.

export function addToCart(id, qty = 1, byAgent = false){
  const r = Store.addToCart({ item_id: id, qty });
  if (r.ok && byAgent && !state.agentAdded.includes(id)) state.agentAdded.push(id);
  emit();
  return r;
}
export function removeFromCart(id, qty){
  const r = Store.removeFromCart({ item_id: id, qty });
  if (!Store.getCart().lines.some(l => l.id === id)) {
    state.agentAdded = state.agentAdded.filter(x => x !== id);
  }
  emit();
  return r;
}
export function setQty(id, qty){
  const line = Store.getCart().lines.find(l => l.id === id);
  if (!line) return;
  if (qty <= 0) return removeFromCart(id);
  if (qty > line.qty) Store.addToCart({ item_id:id, qty: qty - line.qty });
  else Store.removeFromCart({ item_id:id, qty: line.qty - qty });
  emit();
}
export const cart = () => Store.getCart();
export const addedByAgent = id => state.agentAdded.includes(id);

/** Delivery is free above a threshold, so the cart can show the gap. */
export function delivery(subtotal){
  const free = 75;
  return { fee: subtotal >= free || subtotal === 0 ? 0 : 6.99, freeAbove: free };
}

export function placeOrder(){
  const c = cart();
  if (!c.lines.length) return { ok:false, reason:"Your basket is empty." };
  const d = delivery(c.total);
  const order = {
    ref: "TLY-" + Math.random().toString(36).slice(2,7).toUpperCase(),
    lines: c.lines.map(l => ({ ...l })),
    total: c.total + d.fee,
    placed: Date.now(),
    status: "Processing"
  };
  state.orders.unshift(order);
  state.agentAdded = [];
  Store.clearCart();
  emit();
  return { ok:true, order };
}

/* -------------------------------------------------------------- notifications */

/**
 * Notifications are derived, not stored: they're recomputed from the basket and
 * the catalogue every time, so a cheaper alternative appearing is noticed without
 * anything having to poll. Each one carries an action the visitor can take.
 */
export function notifications(){
  const out = [];
  const c = cart();
  const byCat = {};
  for (const i of Store.catalog().items) (byCat[i.category] ||= []).push(i);

  // 1. A cheaper alternative to something already in the basket. The headline feature.
  for (const line of c.lines) {
    const it = Store.item(line.id);
    const mine = Store.trueCost(it.id).total;
    const alt = (byCat[it.category] || [])
      .filter(x => x.id !== it.id && sameJob(x, it))
      .map(x => ({ x, cost: Store.trueCost(x.id).total }))
      .filter(a => a.cost < mine)
      .sort((a,b) => a.cost - b.cost)[0];
    if (alt) out.push({
      id: "cheaper:" + it.id + ":" + alt.x.id,
      kind: "cheaper",
      title: "A cheaper option for " + it.name,
      body: `${alt.x.name} does the same job for ${money(alt.cost)} — you'd save ${money(mine - alt.cost)}.`,
      from: it, to: alt.x, saving: mine - alt.cost,
      action: { label: "Swap it in", type: "swap", from: it.id, to: alt.x.id }
    });
  }

  // 2. A basket item that cannot be used without something not in the basket.
  for (const m of c.missingRequirements) out.push({
    id: "missing:" + m.id, kind: "missing",
    title: m.for + " needs " + m.needs,
    body: `It won't work on its own. ${m.needs} is ${money(m.price)}.`,
    action: { label: "Add " + m.needs, type: "add", id: m.id }
  });

  // 3. A favourite whose true cost beats a cheaper-looking rival — worth knowing.
  for (const f of favourites().slice(0, 3)) {
    const rival = (byCat[f.category] || []).find(x => x.id !== f.id && x.price < f.price && Store.trueCost(x.id).total > Store.trueCost(f.id).total);
    if (rival) out.push({
      id: "value:" + f.id, kind: "deal",
      title: f.name + " is better value than it looks",
      body: `${rival.name} is listed cheaper but costs ${money(Store.trueCost(rival.id).total)} once it has everything it needs.`,
      action: { label: "View", type: "view", id: f.id }
    });
  }

  // 4. Something in a category the visitor keeps looking at.
  const cat = recent()[0]?.category;
  if (cat) {
    const pick = (byCat[cat] || []).filter(i => !c.lines.some(l => l.id === i.id))
      .sort((a,b) => Store.trueCost(a.id).total - Store.trueCost(b.id).total)[0];
    if (pick) out.push({
      id: "newin:" + pick.id, kind: "new",
      title: "Best value in " + Store.label(cat),
      body: `${pick.name} at ${money(pick.price)} is the cheapest in ${Store.label(cat)} once extras are counted.`,
      action: { label: "View", type: "view", id: pick.id }
    });
  }

  return out.filter(n => !state.dismissed.includes(n.id));
}

/** Two items do the same job if a needs entry lists them as candidates for it. */
function sameJob(a, b){
  const needs = Store.catalog().needs || {};
  for (const list of Object.values(needs))
    for (const n of list)
      if (n.candidates.includes(a.id) && n.candidates.includes(b.id)) return true;
  return false;
}

export function dismiss(id){ state.dismissed.push(id); emit(); }
export function clearDismissed(){ state.dismissed = []; emit(); }

/* ------------------------------------------------------------- smart lists */

export function saveList(name, budget){
  const c = cart();
  state.lists.unshift({ id: "l" + Date.now(), name, budget, items: c.lines.map(l => l.id), saved: Date.now() });
  emit();
}
export function deleteList(id){ state.lists = state.lists.filter(l => l.id !== id); emit(); }

/* ------------------------------------------------------- agent recommendations */

/**
 * The products Tally puts forward on the landing page, each with the reason.
 * Not a bestseller list: these are the items that win on true cost against a
 * rival that looks cheaper, which is the only thing this shop claims to know.
 */
/**
 * What Tally puts forward, and why each card is allowed to exist.
 *
 * There is exactly one kind of claim worth making here: something that looks
 * dearer is actually cheaper, and the shop can prove it. Two shapes of that:
 *
 *   hidden-extra  a rival has a lower ticket but cannot be used without
 *                 something else, so it costs more to own
 *   running-cost  a rival is cheaper to buy but far dearer to keep using
 *
 * Anything else is not a recommendation. The previous version fell back to
 * "does the same job as X for Y less" whenever neither held, which compared a
 * single mattress with a queen, a fixed dumbbell with an adjustable set, and a
 * cartridge printer with an ink tank — and so recommended the very trap this
 * shop exists to expose. That fallback is gone. Fewer cards, all of them true.
 */
export function recommendations(limit = 4){
  const needs = Store.catalog().needs || {};
  const out = [];

  for (const list of Object.values(needs)) {
    for (const n of list) {
      if (n.candidates.length < 2) continue;
      const rows = n.candidates.map(id => ({ id, it: Store.item(id), cost: Store.trueCost(id).total }))
        .filter(r => r.it).sort((a, b) => a.cost - b.cost);
      if (rows.length < 2) continue;
      const best = rows[0];

      // A rival that is cheaper on the ticket yet dearer once it can be used.
      const looksCheaper = rows.find(r => r.id !== best.id && r.it.price < best.it.price);
      if (looksCheaper) {
        const extras = (looksCheaper.it.requires || []).map(r => Store.item(r)?.name).filter(Boolean);
        out.push({
          kind: "hidden-extra", item: best.it, need: n.need, rival: looksCheaper.it,
          saving: looksCheaper.cost - best.cost,
          why: `${looksCheaper.it.name} is listed at ${money(looksCheaper.it.price)}, ` +
               `${money(best.it.price - looksCheaper.it.price)} less than this. But it needs ` +
               `${extras.join(" and ") || "extras"} before it works, which brings it to ` +
               `${money(looksCheaper.cost)} — ${money(looksCheaper.cost - best.cost)} more than this one.`
        });
        continue;
      }

      // A rival that is cheaper to buy but dearer to keep using.
      for (const r of rows) {
        if (r.id === best.id) continue;
        const mine = Store.runningCost(r.id), theirs = Store.runningCost(best.id);
        if (!mine || !theirs || mine.unit !== theirs.unit) continue;
        // r is worth putting forward only if it is the cheaper one to run.
        if (mine.total >= theirs.total) continue;
        out.push({
          kind: "running-cost", item: r.it, need: n.need, rival: best.it,
          saving: theirs.total - mine.total, horizon: `${theirs.uses.toLocaleString()} ${theirs.unit}s`,
          why: `${best.it.name} costs ${money(best.cost)} against ${money(r.cost)} for this, so it looks ` +
               `like the cheaper buy. Over ${theirs.uses.toLocaleString()} ${theirs.unit}s it comes to ` +
               `${money(theirs.total)}, because ${theirs.note}. This one stays at ${money(mine.total)}.`
        });
        break;
      }
    }
  }
  // Only what can be shown honestly — the row is not padded to fill it.
  return out.sort((a, b) => b.saving - a.saving).slice(0, limit);
}

/** A stable shuffle for the discovery grid: random order, same within a session. */
let seed = Math.floor(Math.random() * 1e9);
export function discovery(n = 12){
  const items = [...Store.catalog().items];
  let s = seed;
  for (let i = items.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items.slice(0, n);
}
export function reshuffle(){ seed = Math.floor(Math.random() * 1e9); emit(); }
