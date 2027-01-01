// What Tally shares with other agent sites, through its action bridge.
//
// A partner's agent calls these from the partner's page. Each one runs here, in a
// hidden frame on Tally's origin, with Tally's own rules and a fresh store. There is
// no page in this frame and no visitor: nothing here can see a basket, and nothing
// here changes anything.
//
// Only reads are shared. The basket and the checkout stay on Tally's own page, where
// the visitor confirms them — a write is never shared with "*".

import * as Store from "../store.js";

// The shop page loads these by relative path. This module sits a folder deeper, so the
// paths are resolved against this file instead, or they would point inside /bridge/.
const ready = Store.load(
  new URL("../catalog.json", import.meta.url).href,
  new URL("../config.json", import.meta.url).href
);

class BridgeActions {
  /**
   * Every site on the web.
   *
   * These three reads return only what Tally's own public pages already show: the
   * catalogue, its prices, and the true cost worked out from them. Nothing here
   * belongs to a visitor. The guidance asks for exact origins whenever a read could
   * expose more than the public page, and allows "*" when it cannot — which is the
   * case here, and is also the only way a read reaches someone who arrived from a
   * directory or a partner Tally has never heard of.
   */
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register(BridgeActions.readStoreStateAction());
    actions.register(BridgeActions.searchProductsAction());
    actions.register(BridgeActions.compareValueAction());
  }

  /** The shop itself, without the basket, which does not exist in this frame. */
  static readStoreStateAction() {
    return {
      name: "get_store_state",
      description:
        "Read the shop: its categories, what each category is for (the needs list, ranked 1 essential to 3 optional, with the candidate items for each), the currency, and the budget range this shop accepts. Call it first. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: async () => {
        await ready;
        const cat = Store.catalog();
        return {
          ok: true,
          store: cat.store,
          disclaimer: cat.disclaimer,
          currency: Store.config().currency,
          budget: Store.config().budget,
          categories: cat.categories,
          needs: cat.needs,
          itemCount: cat.items.length
        };
      }
    };
  }

  static searchProductsAction() {
    return {
      name: "search_products",
      description:
        "Find items in this shop. Returns each item's price AND its trueCost, which adds anything it cannot be used without — a pan sold without its lid, a frame without its slat base, a lamp without a bulb. Those extras are listed in alsoNeeds. Always compare on trueCost, never on price. Sorted cheapest trueCost first. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          category: { type: "string", maxLength: 40, description: "Category id from get_store_state." },
          max_price: { type: "integer", minimum: 0, description: "Only items whose trueCost is at or below this." },
          query: { type: "string", maxLength: 80, description: "Words to match in the name or description." },
          limit: { type: "integer", minimum: 1, maximum: 50, description: "How many to return. Default 25." }
        }
      },
      execute: async args => { await ready; return Store.searchProducts(args || {}); }
    };
  }

  /** The one other agents are most likely to want: what something really costs. */
  static compareValueAction() {
    return {
      name: "compare_value",
      description:
        "Rank candidate items for one need and say why one beats another. Counts required extras, works out cost per unit (per each, per piece, per litre, per wash), and flags small capacity, short battery life and anything with a running cost after purchase. Give candidate_ids, or a need taken from the needs list in get_store_state. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          candidate_ids: { type: "array", maxItems: 12, items: { type: "string" }, description: "Item ids to compare." },
          need: { type: "string", maxLength: 60, description: "A need from the needs list, instead of candidate_ids." }
        }
      },
      execute: async args => { await ready; return Store.compareValue(args || {}); }
    };
  }
}

export const registerActions = BridgeActions.registerActions;
export default BridgeActions;
