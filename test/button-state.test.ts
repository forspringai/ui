// The button's working/done/reset machine (BUTTON_SCRIPT), tick 5zi, run against a stand-in for the page with a clock that runs when told: no test waits.

import { describe, expect, test } from "vitest";
import { BUTTON_SCRIPT } from "../src/html.ts";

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
// 1. Button progress: idle, working, done, back to idle (tick 5zi)
// ---------------------------------------------------------------------------------------------

class FakeEl {
  attrs = new Map<string, string>();
  html = "idle";
  parentElement: any = null;
  textContent = "";
  tag: string;
  constructor(tag = "button") {
    this.tag = tag;
  }
  getAttribute(a: string) {
    return this.attrs.get(a) ?? null;
  }
  setAttribute(a: string, v: string) {
    this.attrs.set(a, v);
  }
  removeAttribute(a: string) {
    this.attrs.delete(a);
  }
  hasAttribute(a: string) {
    return this.attrs.has(a);
  }
  get innerHTML() {
    return this.html;
  }
  set innerHTML(v: string) {
    this.html = v;
  }
  replaceChildren(...nodes: unknown[]) {
    this.html = nodes.map((n: any) => (typeof n === "string" ? n : (n?.label ?? "?"))).join("|");
  }
  matches(sel: string) {
    return sel === "button[data-working]" && this.tag === "button" && this.attrs.has("data-working");
  }
  closest(sel: string) {
    return this.matches(sel) ? this : null;
  }
  querySelector() {
    return null;
  }
}

function buttonPage() {
  const clk = clock();
  const listeners: Record<string, Handler[]> = {};
  const status = new FakeEl("span");
  const b = new FakeEl();
  b.setAttribute("data-working", "Arbejder…");
  b.setAttribute("data-done", "Færdig");
  b.innerHTML = "Udgiv";
  b.parentElement = {
    querySelector: (sel: string) => (sel === '[role="status"]' ? status : null),
  };
    const document = {
    createElement: () => new FakeEl("span"),
    createTextNode: (t: string) => ({ label: t }),
    querySelectorAll: (sel: string) => (sel.includes('aria-busy="true"') && b.getAttribute("aria-busy") === "true" ? [b] : []),
    addEventListener: (type: string, f: Handler) => (listeners[type] ??= []).push(f),
  };
  const win: Record<string, Handler[]> = {};
  new Function("document", "Element", "setTimeout", "clearTimeout", "addEventListener", BUTTON_SCRIPT)(
    document,
    FakeEl,
    clk.setTimeout,
    clk.clearTimeout,
    (type: string, f: Handler) => (win[type] ??= []).push(f),
  );
  const fire = (type: string, e: Record<string, unknown> = {}) => {
    const ev = { type, target: b, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...e };
    for (const f of listeners[type] ?? []) f(ev);
    return ev;
  };
  const submit = () => fire("submit", { submitter: b });
  const click = () => fire("click");
  const pageshow = (persisted: boolean) => {
    for (const f of win.pageshow ?? []) f({ persisted });
  };
  const state = () => ({ state: b.getAttribute("data-state"), busy: b.getAttribute("aria-busy"), label: b.html, said: status.textContent });
  return { clk, b, submit, click, fire, pageshow, state };
}

const IDLE = { state: null, busy: null, label: "Udgiv", said: "" };
const WORKING = { state: "working", busy: "true", label: "?|Arbejder…", said: "Arbejder…" };
const DONE = { state: "done", busy: null, label: "Færdig", said: "Færdig" };

describe("button progress: idle, working, done (the 2 s reset against presses and events)", () => {
  test("submit, then done, then the 2 s timer puts the first label back", () => {
    const p = buttonPage();
    expect(p.state()).toEqual(IDLE);
    p.submit();
    expect(p.state()).toEqual(WORKING);
    p.fire("ui:button-done");
    expect(p.state()).toEqual(DONE);
    p.clk.advance(1999);
    expect(p.state()).toEqual(DONE);
    p.clk.advance(1);
    expect(p.state()).toEqual(IDLE);
    expect(p.clk.live).toBe(0);
  });

  test("a press inside the done window starts working and the old timer cannot reset it", () => {
    const p = buttonPage();
    p.submit();
    p.fire("ui:button-done");
    p.clk.advance(1500);
    const ev = p.submit();
    expect(ev.defaultPrevented).toBe(false);
    expect(p.state()).toEqual(WORKING);
    p.clk.advance(5000);
    expect(p.state()).toEqual(WORKING);
    // and what it saved is still the first label, not the done label
    p.fire("ui:button-done");
    p.clk.advance(2000);
    expect(p.state()).toEqual(IDLE);
  });

  test("a press while working is refused, in click and in submit", () => {
    const p = buttonPage();
    p.submit();
    expect(p.click().defaultPrevented).toBe(true);
    expect(p.submit().defaultPrevented).toBe(true);
    expect(p.state()).toEqual(WORKING);
  });

  test("ui:button-reset inside the done window restores at once and leaves no timer to fire later", () => {
    const p = buttonPage();
    p.submit();
    p.fire("ui:button-done");
    p.clk.advance(1000);
    p.fire("ui:button-reset");
    expect(p.state()).toEqual(IDLE);
    expect(p.clk.live).toBe(0);
    p.submit();
    p.clk.advance(5000);
    expect(p.state()).toEqual(WORKING);
  });

  test("ui:button-done on a button that never worked saves its label and resets to it", () => {
    const p = buttonPage();
    p.fire("ui:button-done");
    expect(p.state()).toEqual(DONE);
    p.clk.advance(2000);
    expect(p.state()).toEqual(IDLE);
  });

  test("two ui:button-done in a row keep one timer, counted from the last", () => {
    const p = buttonPage();
    p.fire("ui:button-done");
    p.clk.advance(1500);
    p.fire("ui:button-done");
    expect(p.clk.live).toBe(1);
    p.clk.advance(1500);
    expect(p.state()).toEqual(DONE);
    p.clk.advance(500);
    expect(p.state()).toEqual(IDLE);
  });

  test("ui:button-working twice keeps the first label, and reset still restores it", () => {
    const p = buttonPage();
    p.fire("ui:button-working");
    p.fire("ui:button-working");
    p.fire("ui:button-reset");
    expect(p.state()).toEqual(IDLE);
  });

  test("a restored page (pageshow persisted) resets a working button, not one that is done or idle", () => {
    const p = buttonPage();
    p.submit();
    p.pageshow(false);
    expect(p.state()).toEqual(WORKING);
    p.pageshow(true);
    expect(p.state()).toEqual(IDLE);
    p.fire("ui:button-done");
    p.pageshow(true);
    expect(p.state()).toEqual(DONE);
  });
});

