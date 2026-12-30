// Registers Tally's shop operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Every action wraps a function in store.js, so the assistant and the page share one
// set of rules. Operations return {ok:false, reason} when they refuse, before changing
// anything. A throw is reported to the model as "unknown".
import * as Store from "./store.js";

const ready = Store.load();

/** Tally's operations, as actions the agents can call. */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.readStoreStateAction());
    actions.register(SiteActions.searchProductsAction());
    actions.register(SiteActions.compareValueAction());
    actions.register(SiteActions.addToCartAction());
    actions.register(SiteActions.removeFromCartAction());
    actions.register(SiteActions.checkoutAction());
  }

  static categoryField() {
    return {
      type: "string",
      enum: Store.catalog().categories.map(c => c.id),
      description: "Category id from website_get_store_state."
    };
  }

  /* ----------------------------------------------------------------- reads */

  static readStoreStateAction() {
    return {
      name: "get_store_state",
      description:
        "Read the shop: its categories, what each category is for (the needs list, ranked 1 essential to 3 optional, with the candidate items for each), the currency, the budget range this shop accepts, and the basket as it stands with its total and anything in it that is missing a required extra. Call it first, and again in any turn that needs the basket: the visitor can also change the basket on the page.",
      effect: "read",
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
          itemCount: cat.items.length,
          basket: Store.getCart()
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
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          category: SiteActions.categoryField(),
          max_price: { type: "integer", minimum: 0, description: "Only items whose trueCost is at or below this." },
          query: { type: "string", maxLength: 80, description: "Words to match in the name or description." },
          limit: { type: "integer", minimum: 1, maximum: 50, description: "How many to return. Default 25." }
        }
      },
      execute: async args => { await ready; return Store.searchProducts(args); }
    };
  }

  static compareValueAction() {
    return {
      name: "compare_value",
      description:
        "Rank candidate items for one need and say why one beats another. Counts required extras, works out cost per unit (per each, per piece, per litre, per wash), and flags small capacity, short battery life and anything with a running cost after purchase. Give candidate_ids, or a need taken from the needs list in website_get_store_state. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          candidate_ids: { type: "array", maxItems: 12, items: { type: "string" }, description: "Item ids to compare." },
          need: { type: "string", maxLength: 60, description: "A need from the needs list, instead of candidate_ids." }
        }
      },
      execute: async args => { await ready; return Store.compareValue(args); }
    };
  }

  /* ------------------------------------------------------ reversible writes */

  static addToCartAction() {
    return {
      name: "add_to_cart",
      description:
        "Put an item in the basket. Returns the basket, its total, and missingRequirements: anything in the basket that needs an extra you have not added. Add those too. Does not buy anything.",
      // "write" runs immediately: the visitor can take it out again on the page.
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["item_id"],
        properties: {
          item_id: { type: "string", maxLength: 40, description: "Item id from a search result." },
          qty: { type: "integer", minimum: 1, maximum: 10, description: "How many. Default 1." }
        }
      },
      execute: async args => { await ready; return Store.addToCart(args); }
    };
  }

  static removeFromCartAction() {
    return {
      name: "remove_from_cart",
      description: "Take an item out of the basket, to trade down or drop it. Leave qty out to remove it entirely. Returns the basket and its total.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["item_id"],
        properties: {
          item_id: { type: "string", maxLength: 40 },
          qty: { type: "integer", minimum: 1, maximum: 10, description: "Leave out to remove all of them." }
        }
      },
      execute: async args => { await ready; return Store.removeFromCart(args); }
    };
  }

  /* ----------------------------------------------------------- irreversible */

  static checkoutAction() {
    return {
      name: "checkout",
      description:
        "Place the order for everything in the basket. In the same turn, first call website_get_store_state and pass its basket total as expected_total: the shop refuses if the basket has changed since you read it. The browser shows the visitor the whole basket and asks them to confirm; you must not ask for confirmation yourself. Demo store: nothing is charged and no payment details are taken.",
      // "irreversible" makes the runtime show destination and arguments and wait for
      // the visitor before execute runs. The model cannot change this.
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["expected_total"],
        properties: {
          expected_total: { type: "integer", minimum: 0, description: "The basket total you last read, to catch a basket that changed underneath you." }
        }
      },
      execute: async args => { await ready; return Store.checkout(args); }
    };
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
