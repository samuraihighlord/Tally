// Tally storefront. One page, hash-routed: the agent runtime only lives while the
// page is open, so leaving it would end the session mid-task. Every "page" is a view.
import { icon } from "./icons.js";
import * as Store from "./store.js";
import * as Shop from "./shop-state.js";
import * as Evaluate from "./evaluate.js";

await Store.load();
Shop.restore();
Evaluate.setMoney(n => money(n));     // reports read in the visitor's currency

const $  = s => document.querySelector(s);
const el = (h) => { const d = document.createElement("div"); d.innerHTML = h.trim(); return d.firstElementChild; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
const money = Shop.money;
const CAT = Object.fromEntries(Store.catalog().categories.map(c => [c.id, c.label]));

/* ------------------------------------------------------------------ icons */
const UI = {
  search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  spark:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  bell:'<path d="M18 16v-5a6 6 0 10-12 0v5l-2 2h16z"/><path d="M10 21a2 2 0 004 0"/>',
  heart:'<path d="M12 20s-7-4.4-7-9a4 4 0 017-2.6A4 4 0 0119 11c0 4.6-7 9-7 9z"/>',
  cart:'<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.5 12h11L21 7H6"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',
  truck:'<path d="M2 7h11v9H2zM13 11h4l3 3v2h-7z"/><circle cx="6" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/>',
  shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  head:'<path d="M4 14v-2a8 8 0 0116 0v2"/><path d="M4 13h3v6H5a1 1 0 01-1-1zM20 13h-3v6h2a1 1 0 001-1z"/>',
  tag:'<path d="M3 11V4h7l10 10-7 7z"/><circle cx="7.5" cy="7.5" r="1.4"/>',
  back:'<path d="M15 5l-7 7 7 7"/>',
  trash:'<path d="M5 7h14l-1 13H6zM3 7h18M9 7V4h6v3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  check:'<path d="M5 13l4 4L19 7"/>',
  box:'<path d="M3 8h18v12H3zM3 8l2-4h14l2 4M12 8v12"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  swap:'<path d="M4 8h13l-3-3M20 16H7l3 3"/>'
};
const ui = (k, s = 20, c = "currentColor", w = 1.6) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="${c}"
    stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${UI[k] || ""}</svg>`;

/* ---------------------------------------------------------------- pictures
   Every item has a photograph at assets/products/<id>.webp, so products are
   shown as photographs and never as icons. The drawing is kept only as a
   fallback for an item a forker adds before supplying its picture. */
const photo = it => it.image || `assets/products/${it.id}.webp`;

const pic = (it, size) =>
  `<img src="${esc(photo(it))}" alt="" loading="lazy" decoding="async"
    style="width:100%;height:100%;object-fit:cover;border-radius:inherit"
    data-fallback="${esc(it.icon || "box")}">`;

// A missing file falls back to the line drawing rather than a broken image.
document.addEventListener("error", e => {
  const img = e.target;
  if (img.tagName !== "IMG" || !img.dataset.fallback) return;
  const span = document.createElement("span");
  span.style.cssText = "display:flex;align-items:center;justify-content:center;width:100%;height:100%";
  span.innerHTML = icon(img.dataset.fallback, 40, "var(--ink-3)", 1.4);
  img.replaceWith(span);
}, true);

/* ------------------------------------------------------------------ loader
   One waiting state for the whole store: two blobs that orbit, merge and
   cycle hue. Used for the agent thinking, searching, comparing and planning. */
function loader(size = 44){
  const r1 = size * 0.30, r2 = size * 0.21, c = size / 2;
  return `<span class="tloader" role="status" aria-label="Loading">
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <g class="blobs">
        <circle class="b1" cx="${c}" cy="${c}" r="${r1}" fill="#ffd400"/>
        <circle class="b2" cx="${c}" cy="${c}" r="${r2}" fill="#ffd400"/>
      </g>
    </svg></span>`;
}
const loadingRow = msg => `<div class="tload-row">${loader(40)}<span class="msg">${esc(msg)}</span></div>`;
const loadingBlock = msg => `<div class="glass-2 tload-centre">${loader(64)}<span class="msg">${esc(msg)}</span></div>`;

/* ------------------------------------------------------------------ toast */
let toastT;
function toast(msg){
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2200);
}

/* ------------------------------------------------------------- components */
function productCard(it){
  const tc = Store.trueCost(it.id).total;
  return `<article class="pcard glass" data-open="${it.id}">
    <button class="fav" data-fav="${it.id}" aria-pressed="${Shop.isFavourite(it.id)}" aria-label="Favourite">
      ${ui("heart",15, Shop.isFavourite(it.id) ? "#fff" : "var(--ink-3)")}</button>
    <div class="ph">${pic(it,40)}</div>
    <div class="ct">${esc(CAT[it.category])}</div>
    <div class="nm">${esc(it.name)}</div>
    ${it.flag ? `<div class="flag">${esc(it.flag)}</div>` : ""}
    <div class="between">
      <span class="pr">${money(it.price)}</span>
      <button class="sq" data-add="${it.id}" aria-label="Add to basket" style="padding:6px 10px">${ui("plus",15)}</button>
    </div>
    ${tc > it.price ? `<div class="tiny muted">${money(tc)} with what it needs</div>` : ""}
  </article>`;
}

function emptyState(mark, title, body, cta){
  return `<div class="empty glass panel">
    <div class="mark">${ui(mark,28,"var(--ink-3)")}</div>
    <h3 style="margin-bottom:6px">${esc(title)}</h3>
    <p class="muted small" style="max-width:40ch;margin:0 auto 16px">${esc(body)}</p>
    ${cta || ""}</div>`;
}

/* ------------------------------------------------------------------- nav */
function paintNav(){
  $("#searchIcon").innerHTML = ui("search", 18, "var(--ink-3)");

  const n = Shop.notifications().length, f = Shop.state.favourites.length, c = Shop.cart().count;
  $("#navNotif").innerHTML   = ui("bell") + (n ? `<span class="badge">${n}</span>` : "");
  $("#navFav").innerHTML     = ui("heart") + (f ? `<span class="badge">${f}</span>` : "");
  $("#navCart").innerHTML    = ui("cart") + (c ? `<span class="badge">${c}</span>` : "");
  $("#navProfile").innerHTML = `<span class="avatar">SH</span>`;
}

function paintSidebar(active){
  const counts = {};
  for (const i of Store.catalog().items) counts[i.category] = (counts[i.category] || 0) + 1;
  $("#sidebar").innerHTML = `<h3>Categories</h3>` +
    Store.catalog().categories.map(c =>
      `<a class="catlink" href="#category/${c.id}" ${active === c.id ? 'aria-current="true"' : ""}>
         ${icon(iconForCat(c.id), 18, "currentColor", 1.5)}<span>${esc(c.label)}</span><span class="n">${counts[c.id] || 0}</span>
       </a>`).join("") +
    `<a class="catlink" href="#catalog" style="margin-top:8px">${ui("box",18)}<span>All products</span></a>
     <a class="catlink" href="#deals">${ui("tag",18)}<span>Deals</span></a>
     <a class="catlink" href="#lists">${ui("check",18)}<span>Shopping lists</span></a>`;
}
const iconForCat = c => ({ sleep:"bed", kitchen:"pan", cleaning:"spray", storage:"shelf",
  power:"bulb", tech:"laptop", care:"soap", wear:"shirt", study:"notebook", active:"dumbbell" }[c] || "box");

/* ----------------------------------------------------------------- search */
/* Products only. The agent has its own panel on the home page, so there is one
   place to type a product name and one place to describe a budget. */
function runSearch(){
  const q = $("#searchInput").value.trim();
  if (q) location.hash = "#search/" + encodeURIComponent(q);
}

/* ------------------------------------------------------------------ views */
const views = {};

/* ---- home ---- */
views.home = () => {
  const recs = Shop.recommendations(4);
  const disc = Shop.discovery(12);
  return `
  <section class="agentpanel glass" id="agentPanel">
    <span class="pill">${ui("spark",13,"var(--accent-2)")} Tally agent</span>
    <h1 style="margin-top:10px">Tell me what you need and what you can spend.</h1>
    <p class="lede">I'll split the budget across what matters, fill the basket from this store, and show you every trade-off I made. You press the last button.</p>
    <div class="askrow">
      <textarea id="askInput" rows="2" placeholder="I'm moving into a bare flat with a $750 budget. Prioritise essentials and spread it across categories."></textarea>
      <button class="primary" id="askBtn" style="padding:0 24px">${ui("spark",17,"#fff")} Plan my basket</button>
    </div>
    <div class="chips" id="chips"></div>
    <p class="tiny muted" style="margin:10px 0 0">
      The planner above needs no API key — it is ordinary arithmetic, not a model.
      <button class="linklike" id="openAgent" style="font-weight:600;color:var(--accent-2)">Or talk to the assistant</button>,
      which uses a key you supply and keep.
    </p>
    <div id="planOut"></div>
  </section>

  <section style="margin-bottom:24px">
    <div class="sectionhead">
      <div><h2>Tally recommends</h2><div class="sub">Not bestsellers — the items that win once everything they need is counted.</div></div>
      <a class="btn" href="#catalog">Browse all</a>
    </div>
    <div class="recgrid">${recs.map(recCard).join("")}</div>
  </section>

  <section>
    <div class="sectionhead">
      <div><h2>Explore popular items</h2><div class="sub">A fresh mix from across the store.</div></div>
      <div class="row"><button class="sq" id="reshuffle">Shuffle</button><a class="btn primary" href="#catalog">Explore popular items</a></div>
    </div>
    <div class="grid">${disc.map(productCard).join("")}</div>
  </section>

  <section class="featstrip glass">
    ${[["truck","Free delivery","On orders over $75"],["shield","Secure payment","You confirm every order"],
       ["head","24/7 support","Ask the agent anything"],["tag","True-cost pricing","Extras counted up front"]]
      .map(([i,t,s]) => `<div class="feat"><div class="ic">${ui(i,20,"var(--accent-2)")}</div>
        <div><div style="font-weight:600;font-size:13.5px">${t}</div><div class="tiny muted">${s}</div></div></div>`).join("")}
  </section>`;
};

function recCard(r){
  const it = r.item;
  return `<article class="reccard glass">
    <button class="fav" data-fav="${it.id}" aria-pressed="${Shop.isFavourite(it.id)}" aria-label="Favourite">
      ${ui("heart",15, Shop.isFavourite(it.id) ? "#fff" : "var(--ink-3)")}</button>
    <div class="ph">${pic(it,52)}</div>
    <div>
      <span class="pill" style="margin-bottom:7px">${r.kind === "running-cost" ? "Cheaper to run" : "Cheaper to own"}</span>
      <div style="font-weight:600;font-size:15px;line-height:1.3;cursor:pointer" data-open="${it.id}">${esc(it.name)}</div>
      <div class="tiny muted" style="margin-top:2px">${esc(CAT[it.category])} · for ${esc(r.need)}</div>
    </div>
    <div class="row"><span class="num" style="font-size:18px;font-weight:650">${money(it.price)}</span>
      <span class="pill ok">saves ${money(r.saving)}${r.horizon ? ` over ${esc(r.horizon)}` : " all in"}</span></div>
    <div class="why">${esc(r.why)}</div>
    <div class="cardactions">
      <button data-add="${it.id}">Add to cart</button>
      <button class="primary" data-buy="${it.id}">Buy now</button>
    </div>
  </article>`;
}

/* ---- catalogue, category, search ---- */
let filters = { cat:"", min:"", max:"", sort:"random", q:"" };

views.catalog = () => catalogView("All products", filters.q);
views.category = (id) => { filters.cat = id; return catalogView(CAT[id] || "Category"); };
views.search = (q) => { filters.q = decodeURIComponent(q || ""); filters.sort = "relevance"; return catalogView(`Results for “${filters.q}”`); };

function catalogView(title){
  return `<div class="bc"><a href="#home">Home</a> › ${esc(title)}</div>
  <div class="sectionhead"><h2>${esc(title)}</h2><span class="sub" id="resultCount"></span></div>
  <div class="glass panel" style="margin-bottom:16px">
    <div class="row" style="flex-wrap:wrap;gap:10px">
      <input id="fq" placeholder="Search in results" value="${esc(filters.q)}" style="flex:1 1 180px;padding:8px 12px;border-radius:10px;border:1px solid var(--edge);background:var(--glass-3);font:inherit;outline:none">
      <select id="fcat" style="padding:8px 12px;border-radius:10px;border:1px solid var(--edge);background:var(--glass-3);font:inherit">
        <option value="">All categories</option>
        ${Store.catalog().categories.map(c => `<option value="${c.id}" ${filters.cat===c.id?"selected":""}>${esc(c.label)}</option>`).join("")}
      </select>
      <input id="fmin" type="number" placeholder="Min" value="${filters.min}" style="width:90px;padding:8px 12px;border-radius:10px;border:1px solid var(--edge);background:var(--glass-3);font:inherit">
      <input id="fmax" type="number" placeholder="Max" value="${filters.max}" style="width:90px;padding:8px 12px;border-radius:10px;border:1px solid var(--edge);background:var(--glass-3);font:inherit">
      <select id="fsort" style="padding:8px 12px;border-radius:10px;border:1px solid var(--edge);background:var(--glass-3);font:inherit">
        ${[["random","Discovery (default)"],["low","Price: low to high"],["high","Price: high to low"],
           ["true","True cost: low to high"],["name","Name A–Z"],["new","Newest"]]
          .map(([v,l]) => `<option value="${v}" ${filters.sort===v?"selected":""}>${l}</option>`).join("")}
      </select>
      <button class="ghost" id="fclear">Clear</button>
    </div>
  </div>
  <div class="grid" id="catGrid"></div>`;
}

function applyFilters(){
  let items = [...Store.catalog().items];
  if (filters.cat) items = items.filter(i => i.category === filters.cat);
  if (filters.q){ const q = filters.q.toLowerCase();
    items = items.filter(i => i.name.toLowerCase().includes(q) || (i.note||"").toLowerCase().includes(q) || CAT[i.category].toLowerCase().includes(q)); }
  const inCur = v => v === "" ? null : Shop.toBase(parseFloat(v));
  const mn = inCur(filters.min), mx = inCur(filters.max);
  if (mn != null) items = items.filter(i => i.price >= mn);
  if (mx != null) items = items.filter(i => i.price <= mx);
  const s = filters.sort;
  if (s === "low")  items.sort((a,b) => a.price - b.price);
  if (s === "high") items.sort((a,b) => b.price - a.price);
  if (s === "true") items.sort((a,b) => Store.trueCost(a.id).total - Store.trueCost(b.id).total);
  if (s === "name") items.sort((a,b) => a.name.localeCompare(b.name));
  if (s === "new")  items.reverse();
  if (s === "random"){ const order = Shop.discovery(999).map(i => i.id); items.sort((a,b) => order.indexOf(a.id) - order.indexOf(b.id)); }
  const grid = $("#catGrid"); if (!grid) return;
  grid.innerHTML = items.length ? items.map(productCard).join("")
    : emptyState("search","Nothing matched","Try a wider price range, or clear the filters.",
        `<button class="primary" id="fclear2">Clear filters</button>`);
  const c = $("#resultCount"); if (c) c.textContent = `${items.length} of ${Store.catalog().items.length} products`;
}

/* ---- product detail ---- */
views.product = (id) => {
  // A shared link lands on the store with the product already lifted out.
  setTimeout(() => openProduct(id, null), 60);
  const it = Store.item(id);
  if (!it) return emptyState("search","Product not found","That item isn't in this store.",`<a class="btn primary" href="#catalog">Browse products</a>`);
  Shop.sawProduct(id);
  const tc = Store.trueCost(it.id);
  const needs = (it.requires || []).map(Store.item).filter(Boolean);
  const related = Store.catalog().items.filter(x => x.category === it.category && x.id !== it.id).slice(0,5);
  const cmp = Store.compareValue({ candidate_ids: siblings(it.id) });
  // Sample data for the demonstration storefront, marked "sample" wherever it is
  // shown. Nothing in evaluate.js reads it: Tally judges on price and need alone.
  const rating = (3.6 + (it.id.length % 13) / 10).toFixed(1);
  const reviews = 40 + (it.price * 7 % 380 | 0);
  return `<div class="bc"><a href="#home">Home</a> › <a href="#category/${it.category}">${esc(CAT[it.category])}</a> › ${esc(it.name)}</div>
  <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,420px);gap:20px;align-items:start" class="pdp">
    <div class="glass panel">
      <div class="ph" style="aspect-ratio:4/3;border-radius:var(--r-sm);display:flex;align-items:center;justify-content:center;background:linear-gradient(145deg,rgba(255,255,255,.7),rgba(255,255,255,.25));border:1px solid var(--edge)">${pic(it,110)}</div>
      <div class="row" style="margin-top:12px;gap:10px">
        ${[0,1,2].map(n => `<div class="thumb" style="flex:0 0 72px;height:72px;opacity:${n?0.5:1}">${pic(it,30)}</div>`).join("")}
      </div>
      <h3 style="margin-top:20px;font-size:15px">Description</h3>
      <p class="small" style="color:var(--ink-2)">${esc(it.note || it.name + ".")} Part of our ${esc(CAT[it.category])} range.</p>
      <h3 style="margin-top:18px;font-size:15px">Specifications</h3>
      <div class="small" style="color:var(--ink-2)">
        ${Object.entries(it.attrs || {}).map(([k,v]) => `<div class="between" style="padding:6px 0;border-bottom:1px solid var(--edge-2)">
          <span class="muted">${esc(k.replace(/_/g," "))}</span><span class="num">${esc(Array.isArray(v)?v.join(", "):String(v))}</span></div>`).join("")
          || '<div class="muted">No further specifications listed.</div>'}
      </div>
      <h3 style="margin-top:18px;font-size:15px">Reviews</h3>
      <div class="row small"><span class="pill ok">★ ${rating}</span><span class="muted">${reviews} ratings</span>
        <span class="ec-src" title="This is a demonstration catalogue: it carries no real reviews, so this figure is sample data and Tally never reasons from it.">sample</span></div>
    </div>

    <div class="stack">
      <div class="glass panel">
        <div class="tiny muted" style="letter-spacing:.08em;text-transform:uppercase">${esc(CAT[it.category])}</div>
        <h2 style="font-size:21px;margin:4px 0 8px">${esc(it.name)}</h2>
        <div class="row"><span class="num" style="font-size:26px;font-weight:650">${money(it.price)}</span>
          ${tc.total > it.price ? `<span class="pill warn">${money(tc.total)} all in</span>` : `<span class="pill ok">Nothing else needed</span>`}</div>
        ${needs.length ? `<div class="why" style="margin-top:12px">Doesn't work on its own. It needs
          ${needs.map(n => `<a href="#product/${n.id}" style="text-decoration:underline">${esc(n.name)}</a> (${money(n.price)})`).join(" and ")}
          — ${money(tc.total)} in total.</div>` : ""}
        <div class="cardactions" style="margin-top:14px">
          <button data-add="${it.id}">Add to cart</button>
          <button class="primary" data-buy="${it.id}">Buy now</button>
          <button class="sq" data-fav="${it.id}" aria-pressed="${Shop.isFavourite(it.id)}">${ui("heart",16)}</button>
        </div>
        <div class="small muted" style="margin-top:12px">${ui("truck",15)} In stock · delivery in 2–4 days</div>
      </div>

      ${cmp.ok && cmp.ranked.length > 1 ? `<div class="glass panel">
        <h3 style="font-size:14px;margin-bottom:4px">${ui("swap",16)} Price comparison</h3>
        <p class="tiny muted" style="margin:0 0 10px">${esc(cmp.verdict)}</p>
        ${cmp.ranked.map(r => `<div class="between small" style="padding:7px 0;border-bottom:1px solid var(--edge-2)">
          <a href="#product/${r.id}" style="${r.id===it.id?"font-weight:600":""}">${esc(r.name)}</a>
          <span class="num">${money(r.trueCost)}${r.trueCost>r.price?` <span class="muted tiny">(tag ${money(r.price)})</span>`:""}</span></div>`).join("")}
      </div>` : ""}

      <div class="glass panel">
        <h3 style="font-size:14px;margin-bottom:10px">Related products</h3>
        ${related.map(r => `<div class="listrow" style="padding:9px 0">
          <div class="thumb" style="flex:0 0 42px;height:42px">${pic(r,20)}</div>
          <div style="flex:1 1 auto"><a href="#product/${r.id}" class="small">${esc(r.name)}</a></div>
          <span class="num small">${money(r.price)}</span></div>`).join("")}
      </div>
    </div>
  </div>`;
};
function siblings(id){
  for (const list of Object.values(Store.catalog().needs || {}))
    for (const n of list) if (n.candidates.includes(id)) return n.candidates;
  return [id];
}

/* ---- cart ---- */
views.cart = () => {
  const c = Shop.cart();
  if (!c.lines.length) return emptyState("cart","Your basket is empty",
    "Ask the agent to plan a basket for your budget, or browse the catalogue.",
    `<a class="btn primary" href="#home">Plan with the agent</a>`);
  const d = Shop.delivery(c.total);
  return `<div class="bc"><a href="#home">Home</a> › Basket</div>
  <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,340px);gap:20px;align-items:start" class="pdp">
    <div class="glass panel">
      <div class="between" style="margin-bottom:6px"><h2 style="font-size:18px">Basket (${c.count})</h2>
        <button class="ghost small" id="saveList">Save as list</button></div>
      <div class="tiny muted" style="margin:-2px 0 10px">Open any item for Tally's report on it.</div>
      ${c.lines.map(l => { const it = Store.item(l.id); return `<div class="listrow">
        <div class="thumb" data-card="${it.id}" style="cursor:zoom-in">${pic(it,28)}</div>
        <div style="flex:1 1 auto;min-width:0">
          <button class="linklike" data-card="${it.id}" style="font-weight:500">${esc(it.name)}</button>
          <div class="tiny muted">${esc(CAT[it.category])} · ${money(it.price)} each
            ${Shop.addedByAgent(it.id) ? ` · <span style="color:var(--accent-2)">added by Tally</span>` : ""}</div>
        </div>
        <div class="qty"><button data-qty="${it.id}:-1">−</button><span>${l.qty}</span><button data-qty="${it.id}:1">+</button></div>
        <span class="num" style="min-width:76px;text-align:right">${money(l.line)}</span>
        <button class="ghost" data-del="${it.id}" aria-label="Remove">${ui("trash",16)}</button>
      </div>`; }).join("")}
      ${c.missingRequirements.length ? `<div class="why" style="margin-top:14px">
        ${c.missingRequirements.map(m => `${esc(m.for)} needs ${esc(m.needs)} (${money(m.price)}).
          <button class="sq" data-add="${m.id}" style="padding:4px 10px;font-size:12px">Add it</button>`).join("<br>")}
      </div>` : ""}
    </div>
    <aside class="glass panel">
      <h3 style="font-size:15px;margin-bottom:12px">Order summary</h3>
      <div class="between small" style="padding:5px 0"><span class="muted">Subtotal</span><span class="num">${money(c.total)}</span></div>
      <div class="between small" style="padding:5px 0"><span class="muted">Delivery</span>
        <span class="num">${d.fee ? money(d.fee) : "Free"}</span></div>
      ${d.fee ? `<div class="tiny muted">Free delivery over ${money(d.freeAbove)} — ${money(d.freeAbove - c.total)} to go.</div>` : ""}
      <div class="between" style="padding:12px 0 4px;border-top:1px solid var(--edge-2);margin-top:8px">
        <strong>Total</strong><span class="num" style="font-size:21px;font-weight:650;color:var(--accent-2)">${money(c.total + d.fee)}</span></div>
      <button class="primary" id="goCheckout" style="width:100%;justify-content:center;margin-top:12px">Review and checkout</button>
      <div class="tiny muted" style="margin-top:10px;display:flex;gap:7px">${ui("shield",15,"var(--ink-3)")}
        <span>Tally can fill this basket but never completes a purchase. The last click is yours.</span></div>
    </aside>
  </div>`;
};

/* ---- checkout ---- */
views.checkout = () => {
  const c = Shop.cart();
  if (!c.lines.length) return emptyState("cart","Nothing to check out","Your basket is empty.",`<a class="btn primary" href="#catalog">Browse products</a>`);
  const d = Shop.delivery(c.total);
  return `<div class="bc"><a href="#cart">Basket</a> › Checkout</div>
  <div class="glass panel" style="max-width:620px">
    <span class="pill warn">Irreversible · you confirm</span>
    <h2 style="font-size:20px;margin:10px 0 4px">Confirm this order</h2>
    <p class="small muted">Destination: this store · action: checkout · effect: irreversible</p>
    <div style="margin:14px 0">
      ${c.lines.map(l => `<div class="between small" style="padding:6px 0;border-bottom:1px solid var(--edge-2)">
        <span>${esc(Store.item(l.id).name)} ${l.qty>1?`× ${l.qty}`:""}</span><span class="num">${money(l.line)}</span></div>`).join("")}
      <div class="between small" style="padding:6px 0"><span class="muted">Delivery</span><span class="num">${d.fee?money(d.fee):"Free"}</span></div>
    </div>
    <div class="between"><strong>Total charged</strong>
      <span class="num" style="font-size:22px;font-weight:650;color:var(--accent-2)">${money(c.total + d.fee)}</span></div>
    <div class="row" style="margin-top:18px;flex-wrap:wrap">
      <button class="primary" id="placeOrder">Place the order</button>
      <a class="btn" href="#cart">Back to basket</a>
    </div>
    <p class="tiny muted" style="margin-top:14px">Demo store — nothing is charged and no payment details are taken.</p>
  </div>`;
};

/* ---- favourites ---- */
views.favourites = () => {
  const f = Shop.favourites();
  if (!f.length) return emptyState("heart","No favourites yet",
    "Tap the heart on any product to keep it here.",`<a class="btn primary" href="#catalog">Browse products</a>`);
  return `<div class="bc"><a href="#home">Home</a> › Favourites</div>
  <div class="sectionhead"><h2>Favourites</h2><span class="sub">${f.length} saved</span></div>
  <div class="grid">${f.map(productCard).join("")}</div>`;
};

/* ---- notifications ---- */
views.notifications = () => {
  const ns = Shop.notifications();
  if (!ns.length) return emptyState("bell","Nothing needs you right now",
    "When a cheaper alternative shows up for something in your basket, it lands here.",
    `<a class="btn primary" href="#home">Plan a basket</a>`);
  const tone = { cheaper:["ok","swap"], missing:["warn","plus"], deal:["","tag"], new:["","spark"] };
  return `<div class="bc"><a href="#home">Home</a> › Notifications</div>
  <div class="sectionhead"><h2>Notifications</h2><button class="ghost small" id="clearDismissed">Restore dismissed</button></div>
  <div class="glass panel">
    ${ns.map(n => { const [cls, ic] = tone[n.kind] || ["","bell"]; return `<div class="notif">
      <div class="dot ${cls === "ok" ? "" : ""}" style="background:${cls==="warn"?"rgba(180,69,31,.12)":cls==="ok"?"rgba(47,107,79,.12)":"var(--accent-wash)"}">
        ${ui(ic,17, cls==="warn"?"var(--warn)":cls==="ok"?"var(--ok)":"var(--accent-2)")}</div>
      <div style="flex:1 1 auto;min-width:0">
        <div style="font-weight:600;font-size:14px">${esc(n.title)}</div>
        <div class="small muted">${esc(n.body)}</div>
        ${n.from && n.to ? `<div class="swapviz">
          <span class="box">${pic(n.from,18)} ${esc(n.from.name)} <span class="num">${money(Store.trueCost(n.from.id).total)}</span></span>
          ${ui("swap",16,"var(--ink-3)")}
          <span class="box" style="border-color:rgba(47,107,79,.35)">${pic(n.to,18)} ${esc(n.to.name)} <span class="num">${money(Store.trueCost(n.to.id).total)}</span></span>
        </div>` : ""}
        <div class="row" style="margin-top:9px">
          <button class="sq" data-notif="${esc(n.id)}">${esc(n.action.label)}</button>
          <button class="ghost small" data-dismiss="${esc(n.id)}">Dismiss</button>
        </div>
      </div></div>`; }).join("")}
  </div>`;
};

/* ---- deals ---- */
views.deals = () => {
  const recs = Shop.recommendations(8);
  return `<div class="bc"><a href="#home">Home</a> › Deals</div>
  <div class="sectionhead"><div><h2>Deals worth taking</h2>
    <div class="sub">Every one of these beats a cheaper-looking rival once extras are counted.</div></div></div>
  <div class="recgrid">${recs.map(recCard).join("")}</div>`;
};

/* ---- shopping lists ---- */
views.lists = () => {
  const ls = Shop.state.lists;
  if (!ls.length) return emptyState("check","No saved lists",
    "Plan a basket with the agent, then save it as a list to come back to.",
    `<a class="btn primary" href="#home">Plan a basket</a>`);
  return `<div class="bc"><a href="#home">Home</a> › Shopping lists</div>
  <div class="sectionhead"><h2>Shopping lists</h2></div>
  <div class="stack">${ls.map(l => `<div class="glass panel">
    <div class="between"><div><strong>${esc(l.name)}</strong>
      <div class="tiny muted">${l.items.length} items · budget ${money(l.budget)} · saved ${new Date(l.saved).toLocaleDateString()}</div></div>
      <div class="row"><button class="sq" data-loadlist="${l.id}">Load into basket</button>
        <button class="ghost" data-dellist="${l.id}">${ui("trash",16)}</button></div></div>
  </div>`).join("")}</div>`;
};

/* ---- orders ---- */
views.orders = () => {
  const os = Shop.state.orders;
  if (!os.length) return emptyState("box","No orders yet","Orders you place will appear here with their progress.",
    `<a class="btn primary" href="#catalog">Start shopping</a>`);
  return `<div class="bc"><a href="#profile">Profile</a> › Orders</div>
  <div class="sectionhead"><h2>Order history</h2></div>
  <div class="stack">${os.map(o => `<div class="glass panel">
    <div class="between"><div><strong class="num">${esc(o.ref)}</strong>
      <div class="tiny muted">${new Date(o.placed).toLocaleString()} · ${o.lines.length} items</div></div>
      <div class="row"><span class="pill ok">${esc(o.status)}</span><span class="num">${money(o.total)}</span></div></div>
    <div class="small muted" style="margin-top:10px">${o.lines.map(l => esc(Store.item(l.id)?.name || l.id)).join(" · ")}</div>
    <div style="margin-top:12px;height:6px;border-radius:999px;background:rgba(var(--wash-rgb),.08);overflow:hidden">
      <div style="width:35%;height:100%;background:linear-gradient(90deg,var(--accent),var(--accent-2))"></div></div>
    <div class="between tiny muted" style="margin-top:6px"><span>Packed</span><span>Shipped</span><span>Out for delivery</span><span>Delivered</span></div>
  </div>`).join("")}</div>`;
};

/* ---- profile and settings ---- */
let profileTab = "personal";
views.profile = () => {
  const tabs = [["personal","Personal"],["prefs","Shopping"],["addresses","Addresses"],["orders","Orders"],
                ["payment","Payment"],["currency","Currency"],["notifs","Notifications"],["account","Account"]];
  return `<div class="bc"><a href="#home">Home</a> › Profile</div>
  <div class="glass panel" style="margin-bottom:16px">
    <div class="row"><span class="avatar" style="width:52px;height:52px;font-size:18px">SH</span>
      <div><h2 style="font-size:19px">Sam Highlord</h2>
        <div class="small muted">sam@example.com · member since 2026</div></div>
      <div style="margin-left:auto" class="row">
        <span class="pill">${Shop.state.orders.length} orders</span>
        <span class="pill">${Shop.state.favourites.length} favourites</span></div></div>
  </div>
  <div class="tabs">${tabs.map(([k,l]) => `<button data-ptab="${k}" aria-pressed="${profileTab===k}">${l}</button>`).join("")}</div>
  <div class="glass panel" id="profileBody">${profileBody()}</div>`;
};

function profileBody(){
  const cur = Shop.currencies();
  switch (profileTab){
    case "currency": return `<h3 style="font-size:15px;margin-bottom:4px">Currency</h3>
      <p class="small muted">Every price, budget, basket total and recommendation updates immediately.</p>
      <div class="field"><label for="curSel">Display currency</label>
        <select id="curSel">${Object.keys(cur).map(c => `<option value="${c}" ${Shop.state.currency===c?"selected":""}>${c} — ${cur[c].symbol}</option>`).join("")}</select></div>
      <p class="tiny muted">Rates are fixed sample values for this demo store, not live market rates.</p>`;
    case "prefs": return `<h3 style="font-size:15px;margin-bottom:10px">Shopping preferences</h3>
      <div class="field"><label>Default budget</label><input value="${money(Store.config().budget.default)}" readonly></div>
      <div class="field"><label>Prefer</label><select><option>Best value overall</option><option>Cheapest first</option><option>Highest rated</option></select></div>
      <div class="field"><label>Agent may add to basket</label><select><option>Yes, with explanations</option><option>Only suggest</option></select></div>
      <p class="tiny muted">The agent never completes a purchase whatever this is set to.</p>`;
    case "addresses": return `<h3 style="font-size:15px;margin-bottom:10px">Saved addresses</h3>
      <div class="listrow"><div class="thumb" style="flex:0 0 40px;height:40px">${ui("truck",18,"var(--ink-3)")}</div>
        <div style="flex:1 1 auto"><strong class="small">Home</strong><div class="tiny muted">12 Marina Road, Lagos</div></div>
        <span class="pill">Default</span></div>
      <div class="listrow"><div class="thumb" style="flex:0 0 40px;height:40px">${ui("box",18,"var(--ink-3)")}</div>
        <div style="flex:1 1 auto"><strong class="small">Work</strong><div class="tiny muted">4 Admiralty Way, Lekki</div></div></div>
      <button class="sq" style="margin-top:12px">${ui("plus",15)} Add address</button>`;
    case "orders": return `<h3 style="font-size:15px;margin-bottom:10px">Orders</h3>
      <p class="small muted">${Shop.state.orders.length} order${Shop.state.orders.length===1?"":"s"} placed.</p>
      <a class="btn primary" href="#orders" style="margin-top:8px">View order history</a>`;
    case "payment": return `<h3 style="font-size:15px;margin-bottom:10px">Payment methods</h3>
      <div class="listrow"><div class="thumb" style="flex:0 0 40px;height:40px">${ui("shield",18,"var(--ink-3)")}</div>
        <div style="flex:1 1 auto"><strong class="small">Card ending 4242</strong><div class="tiny muted">Expires 04/29</div></div>
        <span class="pill">Default</span></div>
      <p class="tiny muted" style="margin-top:12px">Demo store. No real payment method is stored, and Tally never asks the agent for card details.</p>`;
    case "notifs": return `<h3 style="font-size:15px;margin-bottom:10px">Notification preferences</h3>
      ${[["Cheaper alternatives for basket items",true],["Missing required extras",true],["Price drops",true],
         ["New arrivals in your categories",false],["Back in stock",true],["Budget-friendly deals",true]]
        .map(([l,on]) => `<div class="between" style="padding:9px 0;border-bottom:1px solid var(--edge-2)">
          <span class="small">${l}</span><span class="pill ${on?"ok":""}">${on?"On":"Off"}</span></div>`).join("")}`;
    case "account": return `<h3 style="font-size:15px;margin-bottom:10px">Account</h3>
      <div class="field"><label>Email</label><input value="sam@example.com"></div>
      <div class="field"><label>Password</label><input type="password" value="••••••••" readonly></div>
      <div class="row" style="margin-top:12px"><button class="sq">Save changes</button>
        <button class="ghost" id="resetAll">Reset demo data</button></div>`;
    default: return `<h3 style="font-size:15px;margin-bottom:10px">Personal information</h3>
      <div class="field"><label>Name</label><input value="Sam Highlord"></div>
      <div class="field"><label>Email</label><input value="sam@example.com"></div>
      <div class="field"><label>Phone</label><input value="+234 800 000 0000"></div>
      <div class="field"><label>Delivery notes</label><input placeholder="Leave with the concierge"></div>
      <button class="sq" style="margin-top:8px">Save</button>`;
  }
}

/* -------------------------------------------------------------- the plan */
const SPLIT = ["var(--accent-2)","#a06a3c","#b99a74","#cfbb9b","#e0d2ba","#efe6d4"];

function runPlan(text){
  const panel = $("#planOut"); if (!panel) return;
  const STEPS = ["Reading your request…","Searching the store…","Comparing true costs…","Balancing the budget…"];
  let si = 0;
  panel.innerHTML = `<div style="margin-top:16px">${loadingBlock(STEPS[0])}</div>`;
  const tick = setInterval(() => {
    const m = panel.querySelector(".msg");
    if (m) m.textContent = STEPS[++si % STEPS.length];
  }, 620);
  setTimeout(() => {
    clearInterval(tick);
    let plan;
    try { plan = Store.planBasket(text); }
    catch (e) { panel.innerHTML = `<div class="why" style="margin-top:16px">I couldn't read that. Try naming a budget, like “$800 for a kitchen”.</div>`; return; }
    Shop.state.lastPlan = plan;
    for (const l of plan.basket) if (!Shop.state.agentAdded.includes(l.id)) Shop.state.agentAdded.push(l.id);
    const total = plan.allocation.reduce((s,a) => s + a.amount, 0) || 1;
    panel.innerHTML = `
      <div style="margin-top:18px">
        <div class="between"><div class="tiny muted" style="letter-spacing:.08em;text-transform:uppercase">Where the money went</div>
          <div class="small"><span class="num" style="font-weight:650;color:var(--accent-2);font-size:17px">${money(plan.total)}</span>
            <span class="muted"> of ${money(plan.budget)}</span></div></div>
        <div class="allocbar">${plan.allocation.map((a,i) => `<span style="width:${a.amount/total*100}%;background:${SPLIT[i%SPLIT.length]}" title="${esc(a.category)}"></span>`).join("")}</div>
        <div class="alloclegend">${plan.allocation.map((a,i) => `<span><i style="background:${SPLIT[i%SPLIT.length]}"></i>${esc(a.category)} <span class="num">${money(a.amount)}</span></span>`).join("")}</div>
      </div>
      <details class="log glass-2"><summary>${plan.log.length} steps — show the agent's working</summary>
        <ol>${plan.log.map(l => `<li>${esc(l)}</li>`).join("")}</ol></details>
      <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,300px);gap:18px;margin-top:16px" class="pdp">
        <div>
          ${plan.swaps.filter(s => s.to).map(s => { const f = Store.item(s.from), t = Store.item(s.to); return `
            <div class="planline swapped"><div class="thumb" style="flex:0 0 40px;height:40px">${pic(f,18)}</div>
              <div style="flex:1 1 auto"><div class="nm small">${esc(f.name)}</div>
              <div class="swapnote" style="text-decoration:none">${esc(s.reason)}</div></div>
              <span class="pr num small">${money(f.price)}</span></div>`; }).join("")}
          ${plan.basket.map(l => { const it = Store.item(l.id); return `
            <div class="planline"><div class="thumb" style="flex:0 0 40px;height:40px">${pic(it,18)}</div>
              <div style="flex:1 1 auto"><a href="#product/${it.id}" class="nm small" style="font-weight:500">${esc(it.name)}</a>
                <div class="tiny muted">${esc(CAT[it.category])}</div></div>
              <span class="pr num small">${money(l.line)}</span></div>`; }).join("")}
        </div>
        <aside class="glass-2" style="padding:16px">
          <div class="tiny muted" style="letter-spacing:.08em;text-transform:uppercase;margin-bottom:8px">Why these</div>
          ${plan.why.map(w => `<p class="small" style="color:var(--ink-2);margin:0 0 9px">${esc(w)}</p>`).join("")}
          <button class="primary" id="planToCart" style="width:100%;justify-content:center;margin-top:8px">Review and checkout</button>
          <button class="sq" id="planSave" style="width:100%;justify-content:center;margin-top:8px">Save as a list</button>
          <div class="tiny muted" style="margin-top:10px">Tally filled this basket. Only you can place the order.</div>
        </aside>
      </div>`;
    paintNav();
  }, 1500);
}


/* ====================== product overlay ====================================
   Clicking a product lifts its photograph out of the card and floats it over
   a blurred, tinted store. A FLIP transition: the image starts exactly on top
   of the card it came from, so nothing jumps, then grows into place. Closing
   plays it back to the same card.                                           */

const PV = { id: null, from: null, busy: false };

const SIZES  = { wear:["S","M","L","XL"], active:["One size"], study:["Standard"] };
const COLOUR = ["#2c2a31","#cfc9bd","#8d9bb0","var(--accent-2)"];

function heroRect(){
  const w = innerWidth, h = innerHeight;
  const narrow = w <= 860;
  const panel  = narrow ? 0 : Math.min(430, w * 0.94);
  const availW = w - panel, availH = narrow ? h * 0.46 : h;
  const size   = Math.min(availW * 0.66, availH * 0.72, 520);
  return { x: (availW - size) / 2, y: (availH - size) / 2 + (narrow ? 16 : 0), size };
}

function openProduct(id, fromEl){
  const it = Store.item(id);
  if (!it || PV.busy) return;
  PV.busy = true; PV.id = id;
  Shop.sawProduct(id);

  const pv = $("#pv"), hero = $("#pvHero");
  PV.from = (fromEl?.querySelector("img") || fromEl)?.getBoundingClientRect() || null;

  hero.src = photo(it);
  hero.alt = it.name;
  placeHero(PV.from || { left: innerWidth/2 - 40, top: innerHeight/2 - 40, width: 80, height: 80 });

  $("#pvBg").style.background = "rgba(var(--veil-rgb),.3)";
  paintStage(it);
  renderPanel(it);
  renderThumbs(it);

  pv.classList.add("on"); pv.setAttribute("aria-hidden","false");
  document.body.style.overflow = "hidden";

  requestAnimationFrame(() => {
    void hero.offsetWidth;                       // commit the start frame
    pv.classList.add("in");
    sizeStage();
    const r = heroRect();
    hero.style.transform = `translate(${r.x}px, ${r.y}px) scale(${r.size / 100})`;
    setTimeout(() => { pv.classList.add("settled"); PV.busy = false; }, 540);
  });
}

/** The seamless studio backdrop, in the grey the photograph was shot on. */
function paintStage(it){
  const shot = it.shot || "#efeeec";
  $("#pvStage").style.background =
    `radial-gradient(closest-side, ${shot} 58%, ${shot}00 100%)`;
  $("#pvTint").style.background =
    `radial-gradient(70% 70% at 42% 48%, ${it.tint || "var(--accent-2)"}3d, transparent 74%)`;
}

/** Keep the backdrop a little larger than the hero, so the feather lands on it. */
function sizeStage(){
  const r = heroRect(), pad = r.size * 0.34, s = $("#pvStage").style;
  s.left = (r.x - pad) + "px"; s.top = (r.y - pad) + "px";
  s.width = s.height = (r.size + pad * 2) + "px";
}

/** Park the hero on a rectangle, at its natural 100px base size. */
function placeHero(rect){
  const hero = $("#pvHero");
  hero.style.width = hero.style.height = "100px";
  hero.style.left = hero.style.top = "0px";
  hero.style.transition = "none";
  hero.style.transform =
    `translate(${rect.left}px, ${rect.top}px) scale(${rect.width / 100}, ${rect.height / 100})`;
  void hero.offsetWidth;
  hero.style.transition = "";
}

function closeProduct(){
  const pv = $("#pv"), hero = $("#pvHero");
  if (!pv.classList.contains("on") || PV.busy) return;
  PV.busy = true;
  pv.classList.remove("settled", "in");

  // Go back to the card it came from, if that card is still on screen.
  const live = PV.id && document.querySelector(`[data-open="${PV.id}"] img`);
  const back = live?.getBoundingClientRect() || PV.from;
  if (back) hero.style.transform =
    `translate(${back.left}px, ${back.top}px) scale(${back.width / 100}, ${back.height / 100})`;

  setTimeout(() => {
    pv.classList.remove("on"); pv.setAttribute("aria-hidden","true");
    document.body.style.overflow = "";
    hero.removeAttribute("src");
    PV.busy = false; PV.id = null;
  }, 460);
}

function renderPanel(it){
  const tc  = Store.trueCost(it.id);
  const need = (it.requires || []).map(Store.item).filter(Boolean);
  const cmp  = Store.compareValue({ candidate_ids: siblings(it.id) });
  const rating  = (3.6 + (it.id.length % 13) / 10).toFixed(1);
  const reviews = 40 + (Math.round(it.price * 7) % 380);
  const sizes   = SIZES[it.category];

  $("#pvPanel").innerHTML = `
    <div class="tiny muted" style="letter-spacing:.08em;text-transform:uppercase">${esc(CAT[it.category])}</div>
    <h2 style="font-size:24px;margin:5px 0 10px;line-height:1.15">${esc(it.name)}</h2>
    <div class="row" style="margin-bottom:4px">
      <span class="num" style="font-size:27px;font-weight:650">${money(it.price)}</span>
      ${tc.total > it.price
        ? `<span class="pill warn">${money(tc.total)} all in</span>`
        : `<span class="pill ok">Nothing else needed</span>`}
    </div>
    <div class="row small muted" style="margin-bottom:14px">
      <span class="pill ok">★ ${rating}</span><span>${reviews} ratings</span>
      <span class="ec-src" title="This is a demonstration catalogue: it carries no real reviews, so this figure is sample data and Tally never reasons from it.">sample</span>
      <span>·</span><span>${ui("truck",14)} In stock</span>
    </div>

    <p class="small" style="color:var(--ink-2)">${esc(it.note || it.name + ".")}</p>

    ${need.length ? `<div class="why" style="margin:14px 0">Doesn't work on its own — it needs
      ${need.map(n => `<button class="sq" data-open="${n.id}" style="padding:3px 9px;font-size:12px">${esc(n.name)} ${money(n.price)}</button>`).join(" and ")}
      — ${money(tc.total)} in total.</div>` : ""}

    ${sizes ? `<div style="margin:16px 0">
      <div class="tiny muted" style="margin-bottom:7px">Choose your size</div>
      <div class="sizes">${sizes.map((s,i) => `<button data-size="${s}" aria-pressed="${i===1||sizes.length===1}">${s}</button>`).join("")}</div>
    </div>` : `<div style="margin:16px 0">
      <div class="tiny muted" style="margin-bottom:7px">Finish</div>
      <div class="swatches">${COLOUR.map((c,i) => `<button class="swatch" style="background:${c}" aria-label="Finish ${i+1}"></button>`).join("")}</div>
    </div>`}

    ${Object.keys(it.attrs || {}).length ? `<div style="margin:16px 0">
      <div class="tiny muted" style="margin-bottom:5px">Specifications</div>
      ${Object.entries(it.attrs).map(([k,v]) => `<div class="between small" style="padding:5px 0;border-bottom:1px solid var(--edge-2)">
        <span class="muted">${esc(k.replace(/_/g," "))}</span>
        <span class="num">${esc(Array.isArray(v) ? v.join(", ") : String(v))}</span></div>`).join("")}
    </div>` : ""}

    ${cmp.ok && cmp.ranked.length > 1 ? `<div class="why" style="margin:16px 0">
      <strong>${ui("swap",14)} ${esc(cmp.verdict)}</strong></div>` : ""}

    <div class="cardactions" style="margin-top:18px">
      <button data-add="${it.id}">Add to cart</button>
      <button class="primary" data-buy="${it.id}">Buy now</button>
      <button class="sq" data-fav="${it.id}" aria-pressed="${Shop.isFavourite(it.id)}" aria-label="Favourite">${ui("heart",16)}</button>
    </div>
    <p class="tiny muted" style="margin-top:12px">Tally can add this for you. Only you can place the order.</p>`;
}

/** Siblings for the same job, so switching compares like with like. */
function renderThumbs(it){
  const sib = siblings(it.id).map(Store.item).filter(Boolean);
  const others = sib.length > 1 ? sib
    : Store.catalog().items.filter(x => x.category === it.category).slice(0, 5);
  $("#pvThumbs").innerHTML = others.slice(0, 5).map(o =>
    `<button data-swap="${o.id}" aria-pressed="${o.id === it.id}" title="${esc(o.name)}">
       <img src="${esc(photo(o))}" alt=""></button>`).join("");
}

/** Swap the product in place, the way the reference moves between jackets. */
function swapProduct(id){
  const it = Store.item(id); if (!it || id === PV.id) return;
  const hero = $("#pvHero"), pv = $("#pv");
  PV.id = id; Shop.sawProduct(id);
  pv.classList.remove("settled");
  const r = heroRect();
  hero.style.opacity = "0";
  hero.style.transform = `translate(${r.x}px, ${r.y + 26}px) scale(${r.size / 100 * .94})`;
  setTimeout(() => {
    hero.src = photo(it); hero.alt = it.name;
    paintStage(it);
    renderPanel(it); renderThumbs(it);
    requestAnimationFrame(() => {
      hero.style.opacity = "1";
      hero.style.transform = `translate(${r.x}px, ${r.y}px) scale(${r.size / 100})`;
      setTimeout(() => pv.classList.add("settled"), 420);
    });
  }, 220);
}

// Keep the hero in place when the window changes size.
addEventListener("resize", () => {
  if (!$("#pv").classList.contains("in")) return;
  const r = heroRect();
  $("#pvHero").style.transform = `translate(${r.x}px, ${r.y}px) scale(${r.size / 100})`;
  sizeStage();
});
addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if ($("#ec").classList.contains("on")) closeCard(); else closeProduct();
});
$("#pvStage").onclick = closeProduct;
$("#pvClose").onclick = closeProduct;
$("#pvBg").onclick = closeProduct;
$("#pvTint").onclick = closeProduct;

/* ------------------------------------------------------------------ router */
function route(){
  const raw = (location.hash || "#home").slice(1);
  const [name, ...rest] = raw.split("/");
  const fn = views[name] || views.home;
  $("#view").innerHTML = fn(rest.join("/"));
  paintSidebar(name === "category" ? rest[0] : null);
  paintNav();
  window.scrollTo({ top:0, behavior:"smooth" });
  afterRender(name);
}

function afterRender(name){
  if (name === "catalog" || name === "category" || name === "search"){
    applyFilters();
    const bind = (id, k, ev = "input") => { const e = $(id); if (e) e.addEventListener(ev, () => { filters[k] = e.value; applyFilters(); }); };
    bind("#fq","q"); bind("#fmin","min"); bind("#fmax","max");
    bind("#fcat","cat","change"); bind("#fsort","sort","change");
    const clear = () => { filters = { cat:"", min:"", max:"", sort:"random", q:"" }; route(); };
    $("#fclear")?.addEventListener("click", clear);
  }
  if (name === "home"){
    (Store.config().examples || []).forEach(t => {
      const b = document.createElement("button"); b.textContent = t;
      b.onclick = () => { $("#askInput").value = t; $("#askInput").focus(); };
      $("#chips").appendChild(b);
    });
    $("#askBtn").onclick = () => runPlan($("#askInput").value || $("#askInput").placeholder);
    $("#reshuffle").onclick = () => { Shop.reshuffle(); route(); };
  }
}

/* --------------------------------------------------------------- actions */

/* ===========================================================================
   The scouting report.
   A basket item opened as an evaluation card: what it costs once everything it
   needs is counted, where it stands against the things that do the same job,
   and what the catalogue cannot tell us. Every line is traceable — see
   evaluate.js. Nothing here is invented.
   =========================================================================== */
const EC = { id: null, busy: false, from: null };

const tick  = '<svg viewBox="0 0 24 24"><path d="M4 12.6l5 5L20 6.5"/></svg>';
const cross = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
/* Where a line came from: stated in the catalogue, or worked out by Tally. */
const srcTag = s => s === "spec"
  ? `<span class="ec-src spec" title="Stated in the catalogue">spec</span>`
  : `<span class="ec-src" title="Worked out by Tally from the catalogue">computed</span>`;

function openCard(id, fromEl){
  const r = Evaluate.evaluate(id, new Set(Shop.cart().lines.map(l => l.id)));
  if (!r || EC.busy) return;
  EC.busy = true; EC.id = id; EC.from = fromEl || null;

  const ec = $("#ec");
  $("#ecTint").style.background =
    `radial-gradient(58% 58% at 50% 42%, ${r.item.tint || "var(--accent-2)"}44, transparent 72%)`;
  $("#ecCard").innerHTML = cardHTML(r);
  ec.classList.add("on"); ec.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";

  requestAnimationFrame(() => {
    ec.classList.add("in");
    // bars fill after the card has landed, so the motion reads as one gesture
    setTimeout(() => {
      for (const b of ec.querySelectorAll(".ec-bar i")) b.style.width = b.dataset.w + "%";
      $("#ecCard").querySelector(".ec-close")?.focus({ preventScroll: true });
      EC.busy = false;
    }, 120);
  });
}

function closeCard(){
  const ec = $("#ec");
  if (!ec.classList.contains("on") || EC.busy) return;
  EC.busy = true;
  ec.classList.remove("in");
  setTimeout(() => {
    ec.classList.remove("on"); ec.setAttribute("aria-hidden", "true");
    $("#ecCard").innerHTML = "";
    // the basket is never touched by opening a report, so the page behind is
    // exactly as it was: restoring the scroll is simply releasing it
    document.body.style.overflow = "";
    EC.busy = false;
    const back = EC.id && document.querySelector(`[data-card="${EC.id}"]`);
    back?.focus?.({ preventScroll: true });
    EC.id = null;
  }, 360);
}

/** Redraw in place, after the basket changed under it. */
function refreshCard(){
  if (!EC.id) return;
  if (!Shop.cart().lines.some(l => l.id === EC.id)) return closeCard();
  const r = Evaluate.evaluate(EC.id, new Set(Shop.cart().lines.map(l => l.id)));
  $("#ecCard").innerHTML = cardHTML(r);
  requestAnimationFrame(() => {
    for (const b of $("#ecCard").querySelectorAll(".ec-bar i")) b.style.width = b.dataset.w + "%";
  });
}

function cardHTML(r){
  const it = r.item;
  const alt = r.alternatives.find(a => a.all < r.all);
  return `
  <button class="ec-close" aria-label="Close report" title="Close (Esc)">
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
  </button>

  <div class="ec-shot" style="background:${it.shot || "#efeeec"}">
    <img src="${esc(photo(it))}" alt="" decoding="async" data-fallback="${esc(it.icon || "box")}">
    <div class="ec-band">
      <div class="ec-eyebrow">${esc(CAT[it.category])}${r.need ? ` · ${esc(r.need)}` : ""}</div>
      <div class="ec-name">${esc(it.name)}</div>
    </div>
  </div>

  <div class="ec-body">
    <div class="ec-prices">
      <span class="ec-price">${money(it.price)}</span>
      ${r.hidden > 0
        ? `<span class="ec-all">${money(r.all)} once everything it needs is counted</span>`
        : `<span class="ec-all">Nothing else needed</span>`}
    </div>

    <div class="ec-verdict">
      <b>Tally's verdict — ${esc(r.verdict.band)}</b>
      <p>${esc(r.verdict.text)}</p>
    </div>

    <div>
      <div class="ec-h">How it measures up</div>
      <div style="display:grid;gap:11px">
      ${r.stats.map(s => `<div class="ec-stat">
        <div class="between"><span>${esc(s.label)}</span>
          <span class="num" style="font-weight:600">${s.value}</span></div>
        <div class="ec-bar"><i data-w="${Math.max(0, Math.min(100, s.value))}"></i></div>
        <div class="ec-note">${esc(s.note)} ${srcTag(s.src)}</div>
      </div>`).join("")}
      </div>
    </div>

    <div class="ec-lists">
      ${r.pros.length ? `<div><div class="ec-h">In its favour</div>
        ${r.pros.map(p => `<div class="ec-li ec-pro" style="margin-bottom:7px">${tick}
          <span style="flex:1 1 auto">${esc(p.text)}</span>${srcTag(p.src)}</div>`).join("")}</div>` : ""}
      <div><div class="ec-h">Against it</div>
        ${r.cons.length
          ? r.cons.map(p => `<div class="ec-li ec-con" style="margin-bottom:7px">${cross}
              <span style="flex:1 1 auto">${esc(p.text)}</span>${srcTag(p.src)}</div>`).join("")
          : `<div class="ec-note">Nothing in the catalogue counts against it: it needs nothing
              else, and nothing that does the same job costs less once everything is added up.</div>`}
      </div>
    </div>

    <div class="ec-gap">Not weighed here: ${esc(listOf(r.missing))}. This shop does not
      hold those figures, so Tally does not guess at them.</div>

    <div class="ec-actions">
      <button class="ghost" data-eckeep="1">Keep in basket</button>
      <button class="ghost" data-ecdel="${it.id}">Remove from basket</button>
      <button class="${alt ? "primary" : "ghost"} wide" data-ecbetter="${it.id}" ${alt ? "" : "disabled"}>
        ${alt ? `Find a better alternative — ${money(r.all - alt.all)} cheaper` : "Nothing here beats it"}
      </button>
      <button class="ghost wide" data-ecfull="${it.id}">View full details</button>
    </div>
  </div>`;
}

const listOf = xs => xs.length < 2 ? (xs[0] || "")
  : xs.slice(0, -1).join(", ") + " or " + xs[xs.length - 1];

$("#ecBg").addEventListener("click", closeCard);
$("#ec").addEventListener("click", e => { if (e.target.id === "ec") closeCard(); });

document.addEventListener("click", e => {
  const t = e.target.closest("[data-fav],[data-add],[data-buy],[data-go],[data-open],[data-swap],[data-size],[data-qty],[data-del],[data-notif],[data-dismiss],[data-ptab],[data-loadlist],[data-dellist],[data-card],[data-eckeep],[data-ecdel],[data-ecbetter],[data-ecfull],.ec-close");
  if (!t) return;
  const d = t.dataset;

  if (t.classList.contains("ec-close")){ e.stopPropagation(); closeCard(); return; }

  if (d.card !== undefined){ e.stopPropagation();
    openCard(d.card, t); return; }

  if (d.eckeep !== undefined){ e.stopPropagation();
    closeCard(); toast("Kept in your basket"); return; }

  if (d.ecdel !== undefined){ e.stopPropagation();
    Shop.removeFromCart(d.ecdel); toast("Removed"); closeCard(); route(); paintNav(); return; }

  if (d.ecbetter !== undefined){ e.stopPropagation();
    const win = Evaluate.better(d.ecbetter, new Set(Shop.cart().lines.map(l => l.id)));
    if (!win) return toast("Nothing here covers this for less");
    Shop.removeFromCart(d.ecbetter); Shop.addToCart(win.item.id, 1, true);
    route(); paintNav();
    EC.id = win.item.id; refreshCard();
    toast(`Swapped to ${win.item.name} — ${money(win.saves)} less, all in`);
    return; }

  if (d.ecfull !== undefined){ e.stopPropagation();
    const id = d.ecfull, from = document.querySelector(`[data-card="${id}"]`);
    closeCard(); setTimeout(() => openProduct(id, from), 380); return; }

  if (d.fav !== undefined){ e.stopPropagation();
    const on = Shop.toggleFavourite(d.fav);
    t.setAttribute("aria-pressed", String(on));
    toast(on ? "Added to favourites" : "Removed from favourites");
    if (!$("#pv").classList.contains("on")) route(); else paintNav();
    return; }

  if (d.add !== undefined){ e.stopPropagation();
    const r = Shop.addToCart(d.add, 1, false);
    toast(r.ok ? `${Store.item(d.add).name} added` : r.reason); paintNav();
    if (location.hash.startsWith("#cart") && !$("#pv").classList.contains("on")) route();
    return; }

  if (d.buy !== undefined){ e.stopPropagation(); Shop.addToCart(d.buy, 1, false);
    closeProduct(); location.hash = "#checkout"; return; }

  if (d.open !== undefined){ e.stopPropagation();
    openProduct(d.open, e.target.closest("[data-open]")); return; }

  if (d.swap !== undefined){ e.stopPropagation(); swapProduct(d.swap); return; }

  if (d.size !== undefined){ e.stopPropagation();
    for (const b of t.parentElement.children) b.setAttribute("aria-pressed", String(b === t));
    return; }

  if (d.go !== undefined && !e.target.closest("button")){ location.hash = "#" + d.go; return; }

  if (d.qty !== undefined){ const [id, delta] = d.qty.split(":");
    const line = Shop.cart().lines.find(l => l.id === id);
    Shop.setQty(id, (line?.qty || 0) + Number(delta)); route(); return; }

  if (d.del !== undefined){ Shop.removeFromCart(d.del); toast("Removed"); route(); return; }

  if (d.notif !== undefined){
    const n = Shop.notifications().find(x => x.id === d.notif); if (!n) return;
    const a = n.action;
    if (a.type === "swap"){ Shop.removeFromCart(a.from); Shop.addToCart(a.to, 1, true); toast("Swapped — you saved " + money(n.saving)); route(); }
    if (a.type === "add"){ Shop.addToCart(a.id, 1, true); toast("Added"); route(); }
    if (a.type === "view"){ location.hash = "#product/" + a.id; }
    return; }

  if (d.dismiss !== undefined){ Shop.dismiss(d.dismiss); route(); return; }
  if (d.ptab !== undefined){ profileTab = d.ptab; route(); return; }
  if (d.loadlist !== undefined){ const l = Shop.state.lists.find(x => x.id === d.loadlist);
    if (l){ Store.clearCart(); l.items.forEach(i => Shop.addToCart(i, 1, true)); toast("Loaded into basket"); location.hash = "#cart"; } return; }
  if (d.dellist !== undefined){ Shop.deleteList(d.dellist); route(); return; }
});

// Buttons that only exist inside one view.
document.addEventListener("click", e => {
  const id = e.target.closest("button")?.id;
  if (!id) return;
  if (id === "goCheckout") location.hash = "#checkout";
  if (id === "planToCart") location.hash = "#cart";
  if (id === "planSave" || id === "saveList"){
    const p = Shop.state.lastPlan;
    Shop.saveList(p ? "Plan for " + money(p.budget) : "Saved basket", p?.budget || Shop.cart().total);
    toast("Saved to your lists");
  }
  if (id === "placeOrder"){
    const r = Shop.placeOrder();
    if (r.ok){ toast("Order " + r.order.ref + " placed"); location.hash = "#orders"; } else toast(r.reason);
  }
  if (id === "clearDismissed"){ Shop.clearDismissed(); route(); }
  if (id === "resetAll"){ localStorage.removeItem("tally.shop.v1"); location.reload(); }
  if (id === "openAgent") $("#agentDrawer").classList.add("open");
  if (id === "agentClose") $("#agentDrawer").classList.remove("open");
});

document.addEventListener("change", e => {
  if (e.target.id === "curSel"){ Shop.setCurrency(e.target.value); toast("Prices now in " + e.target.value); route(); }
});

/* ------------------------------------------------------------------- boot */
$("#searchGo").onclick   = runSearch;
$("#searchInput").addEventListener("keydown", e => { if (e.key === "Enter") runSearch(); });
$("#navNotif").onclick   = () => location.hash = "#notifications";
$("#navFav").onclick     = () => location.hash = "#favourites";
$("#navCart").onclick    = () => location.hash = "#cart";
$("#navProfile").onclick = () => location.hash = "#profile";

/* ------------------------------------------------------------------- theme
   The attribute is already set by the inline script in index.html before the
   first paint; this only flips it and records the choice. Writing to storage
   is what makes the choice stick, and it also means a visitor who has chosen
   is no longer moved by their operating system changing. */
const themeBtn = $("#navTheme");
const syncTheme = () => {
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  themeBtn.setAttribute("aria-pressed", String(dark));
  themeBtn.title = dark ? "Switch to light" : "Switch to dark";
  themeBtn.setAttribute("aria-label", themeBtn.title);
};
themeBtn.onclick = () => {
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  if (dark) document.documentElement.removeAttribute("data-theme");
  else      document.documentElement.setAttribute("data-theme", "dark");
  try { localStorage.setItem("tally.theme", dark ? "light" : "dark"); } catch (e) {}
  syncTheme();
};
syncTheme();

/* Follow the operating system only while the visitor has made no choice. */
try {
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", e => {
    if (localStorage.getItem("tally.theme")) return;
    if (e.matches) document.documentElement.setAttribute("data-theme", "dark");
    else           document.documentElement.removeAttribute("data-theme");
    syncTheme();
  });
} catch (e) {}
$("#agentDrawer").addEventListener("click", e => { if (e.target.id === "agentDrawer") e.currentTarget.classList.remove("open"); });

Shop.onChange(paintNav);
window.addEventListener("hashchange", route);
paintNav();
route();
