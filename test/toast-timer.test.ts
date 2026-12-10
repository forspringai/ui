// The toast's auto-hide timer (TOAST_SCRIPT) and the help script's lack of one, tick y9l, run against a stand-in for the page with a clock that runs when told: no test waits.

import { describe, expect, test } from "vitest";
import { HELP_SCRIPT, TOAST_SCRIPT } from "../src/html.ts";

type Handler = (e: any) => unknown;

// A clock that runs when told. setTimeout returns an id; clearTimeout cancels it.
function clock() {
  let next = 1;
  let now = 0;
  const live = new Map<number, { at: number; f: () => void }>();
  return {
    setTimeout: (f: () => void, ms = 0) => {
      const id = next++;
      live.set(id, { at: now + ms, f });
      return id;
    },
    clearTimeout: (id: number) => void live.delete(id),
    get live() {
      return live.size;
    },
    advance(ms: number) {
      const to = now + ms;
      for (;;) {
        const due = [...live.entries()].filter(([, t]) => t.at <= to).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        now = due[1].at;
        live.delete(due[0]);
        due[1].f();
      }
      now = to;
    },
  };
}


// ---------------------------------------------------------------------------------------------
// 3. Toast auto-hide timer: start, wait, fire (tick y9l)
//    The help dialog has no hover or focus timers: HELP_SCRIPT never sets one.
// ---------------------------------------------------------------------------------------------

function toastPage(reduce = false) {
  const clk = clock();
  const handlers: Record<string, Handler> = {};
  const t: any = {
    hover: false,
    focus: false,
    removed: false,
    classList: { contains: () => false },
    getAttribute: (a: string) => (a === "role" ? "status" : null),
    matches: () => t.hover || t.focus,
    addEventListener: (type: string, f: Handler) => (handlers[type] = f),
    parentElement: null,
    querySelector: () => null,
    remove() {
      t.removed = true;
    },
  };
  const document = {
    addEventListener() {},
    querySelectorAll: (sel: string) => (sel === ".toast[data-toast-autohide]" ? [t] : []),
    querySelector: () => null,
  };
  class Element {}
  new Function("document", "matchMedia", "setTimeout", "clearTimeout", "history", "Element", TOAST_SCRIPT)(
    document,
    () => ({ matches: reduce }),
    clk.setTimeout,
    clk.clearTimeout,
    { state: null, replaceState() {} },
    Element,
  );
  // An event the way a browser orders it: the state first, then the listener.
  const ev = {
    enter: () => ((t.hover = true), handlers.pointerenter?.({})),
    leave: () => ((t.hover = false), handlers.pointerleave?.({})),
    focusin: () => ((t.focus = true), handlers.focusin?.({})),
    focusout: () => ((t.focus = false), handlers.focusout?.({})),
  };
  return { t, clk, ev, handlers };
}

describe("toast auto-hide: one timer, 8 s, paused by hover and focus", () => {
  test("untouched, it hides at 8000 ms", () => {
    const p = toastPage();
    p.clk.advance(7999);
    expect(p.t.removed).toBe(false);
    p.clk.advance(1);
    expect(p.t.removed).toBe(true);
  });

  test("pointer in, wait, pointer out: the 8 s count again from the leave", () => {
    const p = toastPage();
    p.clk.advance(5000);
    p.ev.enter();
    expect(p.clk.live).toBe(0);
    p.clk.advance(60_000);
    expect(p.t.removed).toBe(false);
    p.ev.leave();
    p.clk.advance(7999);
    expect(p.t.removed).toBe(false);
    p.clk.advance(1);
    expect(p.t.removed).toBe(true);
  });

  test("focusout then pointerleave (both restart) leave one timer, 8 s from the last restart", () => {
    const p = toastPage();
    p.ev.enter();
    p.ev.focusin();
    p.ev.focusout();
    p.clk.advance(4000);
    p.ev.leave();
    expect(p.clk.live).toBe(1);
    p.clk.advance(7999);
    expect(p.t.removed).toBe(false);
    p.clk.advance(1);
    expect(p.t.removed).toBe(true);
  });

  test("pointerleave while focus is still inside: the callback finds focus-within and keeps the toast", () => {
    const p = toastPage();
    p.ev.focusin();
    p.ev.enter();
    p.ev.leave();
    p.clk.advance(8000);
    expect(p.t.removed).toBe(false);
    p.ev.focusout();
    p.clk.advance(8000);
    expect(p.t.removed).toBe(true);
  });

  test("focusin while the callback is pending cancels it", () => {
    const p = toastPage();
    p.clk.advance(7000);
    p.ev.focusin();
    expect(p.clk.live).toBe(0);
    p.clk.advance(10_000);
    expect(p.t.removed).toBe(false);
  });

  test("the callback fires with hover true and no leave seen: it keeps the toast and the next leave restarts", () => {
    const p = toastPage();
    p.t.hover = true; // the pointer is over it at load; no pointerenter ran
    p.clk.advance(8000);
    expect(p.t.removed).toBe(false);
    expect(p.clk.live).toBe(0);
    p.ev.leave();
    p.clk.advance(8000);
    expect(p.t.removed).toBe(true);
  });

  test("reduced motion: no timer at start, and no event makes one", () => {
    const p = toastPage(true);
    expect(p.clk.live).toBe(0);
    expect(Object.keys(p.handlers)).toEqual([]);
    p.clk.advance(60_000);
    expect(p.t.removed).toBe(false);
  });

  test("the help script sets no timer of its own", () => {
    expect(HELP_SCRIPT).not.toMatch(/setTimeout|setInterval|requestAnimationFrame/);
  });
});
