/* Tally — the evidence engine.
 *
 * Every line this file produces is traceable to something the catalogue
 * actually says, or to arithmetic over it. Nothing is invented. Each finding
 * carries a `src`:
 *
 *   "spec"     — stated outright in catalog.json (a price, an attribute, a
 *                requirement, the honest caveat the catalogue already carries)
 *   "computed" — Tally's own arithmetic over those facts, mainly trueCost
 *
 * Judging a product needs figures the catalogue does not hold — how long it
 * lasts, what it draws, what its warranty is, what owners made of it. Those are
 * not estimated here, and not shown. `missing()` names them instead, so the
 * card says what it could not weigh rather than filling the gap.
 */

import * as Store from "./store.js";

/* Money is written in whatever currency the visitor is viewing in, so the
   sentences below read in their currency rather than the catalogue's. */
let money = Store.money;
export const setMoney = fn => { money = fn; };

/* ---------- peer groups ---------- */

/** Items that answer the same need: the honest comparison set. */
export function peers(id) {
  const needs = Store.catalog().needs || {};
  for (const list of Object.values(needs))
    for (const n of list)
      if (n.candidates.includes(id) && n.candidates.length > 1)
        return { ids: n.candidates, need: n.need };
  // No shared need recorded: fall back to the category.
  const it = Store.item(id);
  const ids = Store.catalog().items
    .filter(x => x.category === it.category).map(x => x.id);
  return { ids, need: null };
}

/* ---------- the two costs ---------- */

/** Ticket price, and what it actually costs once its requirements are counted. */
function costs(id, owned) {
  const it = Store.item(id);
  const tc = Store.trueCost(id, owned);
  return { price: it.price, all: tc.total, extras: tc.extras, hidden: tc.total - it.price };
}

/* ---------- statistics ---------- */

/** 0–100 bars. Each one states the rule that produced it; none is a guess. */
function stats(id, owned) {
  const it = Store.item(id), me = costs(id, owned);
  const group = peers(id);
  const others = group.ids.filter(x => x !== id).map(x => ({ id: x, ...costs(x, owned) }));
  const out = [];

  // 1. How much of the real bill the ticket price shows.
  out.push({
    label: "Price honesty",
    value: Math.round(me.price / me.all * 100),
    note: me.hidden > 0
      ? `The ticket shows ${pct(me.price / me.all)} of what it costs to use.`
      : "The ticket price is the whole cost.",
    src: "computed"
  });

  // 2. Cost per unit against the best in the group.
  const mine = Store.unitCost(it);
  const bests = group.ids.map(x => Store.unitCost(Store.item(x)))
    .filter(u => u.unit === mine.unit).map(u => u.per);
  if (mine.unit !== "item" && bests.length > 1) {
    const best = Math.min(...bests);
    out.push({
      label: `Cost per ${mine.unit}`,
      value: Math.round(best / mine.per * 100),
      note: mine.per <= best * 1.001
        ? `Best per ${mine.unit} of anything that does this job.`
        : `${money(round2(mine.per))} per ${mine.unit}, against ` +
          `${money(round2(best))} for the best here.`,
      src: "computed"
    });
  }

  // 3. Where it ranks on all-in cost among things that do the same job.
  if (others.length) {
    const all = [me.all, ...others.map(o => o.all)].sort((a, b) => a - b);
    const rank = all.indexOf(me.all) + 1;
    out.push({
      label: "All-in cost rank",
      value: Math.round((all.length - rank) / Math.max(all.length - 1, 1) * 100),
      note: `${ordinal(rank)} cheapest of ${all.length} that ${group.need ? `cover ${group.need}` : "sit in this category"}, counting everything each one needs.`,
      src: "computed"
    });
  }

  // 4. Whether it works on its own.
  const needCount = (it.requires || []).length;
  out.push({
    label: "Works on its own",
    value: needCount ? Math.max(0, 100 - needCount * 45) : 100,
    note: needCount
      ? `Needs ${needCount} other ${needCount === 1 ? "item" : "items"} before it can be used.`
      : "Nothing else has to be bought with it.",
    src: "spec"
  });

  // 5. A capacity the catalogue states, measured against the group.
  const cap = capacity(it);
  if (cap) {
    const all = group.ids.map(x => capacity(Store.item(x))).filter(Boolean);
    const top = Math.max(...all.map(c => c.n));
    if (all.length > 1 && top > 0)
      out.push({
        label: cap.label,
        value: Math.round(cap.n / top * 100),
        note: `${cap.n} ${cap.unit}; the largest here is ${top}.`,
        src: "spec"
      });
  }
  return out;
}

/** A stated, numeric attribute worth comparing. */
function capacity(it) {
  const a = it.attrs || {};
  if (a.capacity_l > 0) return { label: "Capacity",  n: a.capacity_l, unit: "litres" };
  if (a.volume_l   > 0) return { label: "Volume",    n: a.volume_l,   unit: "litres" };
  if (a.pack_size  > 1) return { label: "Pack size", n: a.pack_size,  unit: "in the pack" };
  if (a.pieces     > 1) return { label: "Pieces",    n: a.pieces,     unit: "pieces" };
  if (a.sleeps     > 0) return { label: "Sleeps",    n: a.sleeps,     unit: "people" };
  if (a.washes     > 0) return { label: "Washes",    n: a.washes,     unit: "washes" };
  return null;
}

/* ---------- strengths and drawbacks ---------- */

function pros(id, owned) {
  const it = Store.item(id), me = costs(id, owned), group = peers(id);
  const rivals = group.ids.filter(x => x !== id).map(x => ({ item: Store.item(x), ...costs(x, owned) }));
  const out = [];

  if (!(it.requires || []).length && !it.flag)
    out.push({ text: "Works on its own — nothing else has to be bought with it.", src: "spec" });

  // Cheapest all-in way to meet the need.
  if (rivals.length && me.all <= Math.min(...rivals.map(r => r.all)))
    out.push({
      text: `Cheapest way to ${group.need || "cover this"} at ${money(me.all)} all in.`,
      src: "computed"
    });

  // The trap, read the right way round: dearer ticket, cheaper to own.
  const trap = rivals.find(r => r.price < me.price && r.all > me.all);
  if (trap)
    out.push({
      text: `${money(me.price - trap.price)} more than ${trap.item.name} on the ticket, ` +
            `but ${money(trap.all - me.all)} cheaper once everything each one needs is counted.`,
      src: "computed"
    });

  // Best unit cost in the group.
  const mine = Store.unitCost(it);
  if (mine.unit !== "item") {
    const better = group.ids.map(x => Store.unitCost(Store.item(x)))
      .filter(u => u.unit === mine.unit && u.per < mine.per * 0.999);
    if (!better.length && group.ids.length > 1)
      out.push({
        text: `${money(round2(mine.per))} per ${mine.unit} — the best rate of anything here.`,
        src: "computed"
      });
  }

  // A stated capacity nothing else in the group matches.
  const cap = capacity(it);
  if (cap) {
    const all = group.ids.filter(x => x !== id).map(x => capacity(Store.item(x))).filter(Boolean);
    if (all.length && cap.n > Math.max(...all.map(c => c.n)))
      out.push({ text: `${cap.n} ${cap.unit} — the most of anything that does this job.`, src: "spec" });
  }

  if (it.price <= 0.6 * avg(group.ids.map(x => Store.item(x).price)))
    out.push({ text: "Among the cheapest tickets in its group.", src: "spec" });

  return out;
}

function cons(id, owned) {
  const it = Store.item(id), me = costs(id, owned), group = peers(id);
  const rivals = group.ids.filter(x => x !== id).map(x => ({ item: Store.item(x), ...costs(x, owned) }));
  const out = [];

  // The catalogue's own caveat, as written.
  if (it.flag) out.push({ text: sentence(it.flag) + ".", src: "spec" });

  // What it drags in behind it.
  if (me.extras.length)
    out.push({
      text: `Needs ${list(me.extras.map(e => `${e.name} (${money(e.price)})`))} ` +
            `before it can be used — ${money(me.all)} in total, not ${money(me.price)}.`,
      src: "spec"
    });

  // Dearer than the cheapest route, all in.
  const cheapest = rivals.length && rivals.reduce((a, b) => a.all < b.all ? a : b);
  if (cheapest && cheapest.all < me.all)
    out.push({
      text: `${money(me.all - cheapest.all)} more than ${cheapest.item.name}, ` +
            `which covers the same need for ${money(cheapest.all)} all in.`,
      src: "computed"
    });

  // Worse per unit than something beside it.
  const mine = Store.unitCost(it);
  if (mine.unit !== "item") {
    const better = group.ids.filter(x => x !== id)
      .map(x => ({ it: Store.item(x), u: Store.unitCost(Store.item(x)) }))
      .filter(r => r.u.unit === mine.unit && r.u.per < mine.per * 0.95)
      .sort((a, b) => a.u.per - b.u.per)[0];
    if (better)
      out.push({
        text: `${money(round2(mine.per))} per ${mine.unit}, against ` +
              `${money(round2(better.u.per))} for ${better.it.name}.`,
        src: "computed"
      });
  }

  if (it.price >= 1.6 * avg(group.ids.map(x => Store.item(x).price)))
    out.push({ text: "One of the dearest tickets in its group.", src: "spec" });

  return out;
}

/* ---------- the verdict ---------- */

function verdict(id, owned, bars) {
  const it = Store.item(id), me = costs(id, owned), group = peers(id);
  const rivals = group.ids.filter(x => x !== id).map(x => ({ item: Store.item(x), ...costs(x, owned) }));
  const score = avg(bars.map(b => b.value));
  const cheapest = rivals.length ? rivals.reduce((a, b) => a.all < b.all ? a : b) : null;
  const cap = capacity(it);
  const biggest = cap && group.ids.filter(x => x !== id)
    .map(x => capacity(Store.item(x))).filter(Boolean)
    .every(c => c.n < cap.n);

  // The reasons, in the order a person would weigh them.
  const why = [];
  if (cheapest && me.all <= cheapest.all)
    why.push(`nothing here covers ${group.need || "this"} for less once everything is counted`);
  else if (cheapest)
    why.push(`${cheapest.item.name} covers the same need for ${money(cheapest.all - me.all)} less all in`);
  if (me.hidden > 0)
    why.push(`the ticket says ${money(me.price)} but it cannot be used under ${money(me.all)}`);
  if (biggest) why.push(`it is the largest of its kind here at ${cap.n} ${cap.unit}`);
  if (!(it.requires || []).length && !it.flag) why.push("it needs nothing else bought with it");

  let band;
  if (score >= 82)      band = "A great buy";
  else if (score >= 68) band = "Good value";
  else if (biggest && score < 60) band = "Worth it for the size, not the price";
  else if (score >= 50) band = "Average value";
  else                  band = "Overpriced for what it does";

  return {
    band,
    score: Math.round(score),
    text: why.length ? sentence(list(why)) + "." : "Nothing in the catalogue sets this apart from what sits beside it.",
    src: "computed"
  };
}

/* ---------- what cannot be judged here ---------- */

/** Named outright rather than estimated. */
function missing(it) {
  const absent = ["how long it lasts", "what owners made of it", "its warranty"];
  if (it.category === "tech" || it.category === "light")
    absent.push("what it draws in power");
  return absent;
}

/* ---------- the report ---------- */

/**
 * The whole scouting report for one item.
 * `owned` are things already in the basket, so a requirement already bought is
 * not charged twice — which is why the report changes as the basket changes.
 */
export function evaluate(id, owned = new Set()) {
  const it = Store.item(id);
  if (!it) return null;
  const own = owned instanceof Set ? new Set(owned) : new Set(owned || []);
  own.delete(id);                       // it cannot satisfy its own requirement
  const bars = stats(id, own);
  const group = peers(id);
  return {
    item: it,
    need: group.need,
    ...costs(id, own),
    stats: bars,
    pros: pros(id, own),
    cons: cons(id, own),
    verdict: verdict(id, own, bars),
    missing: missing(it),
    alternatives: group.ids.filter(x => x !== id)
      .map(x => ({ item: Store.item(x), ...costs(x, own) }))
      .sort((a, b) => a.all - b.all)
  };
}

/** The best-value thing that does the same job, or null if this already is it. */
export function better(id, owned = new Set()) {
  const r = evaluate(id, owned);
  const win = r.alternatives.find(a => a.all < r.all);
  return win ? { ...win, saves: r.all - win.all } : null;
}

/* ---------- small helpers ---------- */

const avg     = ns => ns.reduce((a, b) => a + b, 0) / (ns.length || 1);
const round2  = n => Math.round(n * 100) / 100;
const pct     = n => Math.round(n * 100) + "%";
const ordinal = n => n + (["th","st","nd","rd"][(n % 100 - 20) % 10] || ["th","st","nd","rd"][n % 100] || "th");
const sentence = s => s.charAt(0).toUpperCase() + s.slice(1);
const list = xs => xs.length < 2 ? (xs[0] || "")
  : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1];
