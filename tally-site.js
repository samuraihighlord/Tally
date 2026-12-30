// Boots the agent runtime inside Tally's page.
// Points the runtime at this folder, so agent-manifest.json, tally.network.json and
// site-actions.js all load from the same origin as the page.
//
// Before any irreversible action the runtime shows a confirmation written for the
// visitor. The model cannot skip it and cannot change an action's effect.
import { boot } from "./runtime/index.js";

export class TallyAssistant {
  static GREETING =
    "Tell me what you need and what you can spend — \u201cmoving into a bare flat, \u20a6200,000, cooking and sleeping matter most\u201d. " +
    "I'll split the budget, fill a basket from this shop, and show you what I traded away. You press the last button.";

  /** The confirmation dialog's words. Each button says what it does. */
  static DIALOGS = {
    checkout: {
      title: "Place this order?",
      sentence: "Everything in the basket below will be ordered. This is a demo shop: nothing is charged and no payment details are taken.",
      confirm: "Place the order",
      decline: "Don't order"
    }
  };

  static engine = null;
  static defaultReview = null;

  /** Show Tally's own wording for an irreversible action, then hand back to the runtime. */
  static async review(request) {
    const words = TallyAssistant.DIALOGS[request?.action?.name];
    const next = words ? { ...request, dialog: { ...(request.dialog || {}), ...words } } : request;
    return TallyAssistant.defaultReview.call(TallyAssistant.engine, next);
  }

  static needsKey(engine) {
    try { return Boolean(engine?.needsByokKey?.()); } catch { return false; }
  }

  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = location.origin + location.pathname.replace(/[^/]*$/, "");
    try {
      const booted = await boot("#agent-app", {
        originUrl: siteBase.replace(/\/$/, ""),
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href
      });
      TallyAssistant.engine = booted.engine;
      TallyAssistant.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = TallyAssistant.review;

      const needsKey = TallyAssistant.needsKey(booted.engine);
      if (status) {
        status.textContent = needsKey
          ? "The assistant needs an AI provider key. Add one in AI settings — or use the budget planner above, which needs no key."
          : "Assistant ready.";
      }
      return booted.engine;
    } catch (error) {
      // The shop must keep working without the assistant.
      if (status) status.textContent = "The assistant could not load. The budget planner above still works, and you can browse the catalogue as usual.";
      console.error("Tally assistant startup failed", error);
      return null;
    }
  }
}

TallyAssistant.start();
