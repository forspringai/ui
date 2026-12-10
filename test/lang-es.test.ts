// Spanish (es-MX, written `es`) in every table keyed by Lang (D-150): each table has the same keys for da, en and es, a function
// entry takes the same arguments in all three, and every exported component that takes `lang` draws an es page with no unfilled
// {placeholder}, no "undefined" and no "[object". The words themselves are the brand lead's sheet; this file holds their shape.

import { describe, expect, test } from "vitest";
import {
  ACCESS_LEVEL_NAMES,
  approval,
  bar,
  button,
  chipFilter,
  confirmDestructive,
  cutoff,
  diff,
  errorRef,
  errorSummary,
  explain,
  field,
  help,
  holdToConfirm,
  LANG_TABLES_FOR_TEST,
  notice,
  orgList,
  pagination,
  revisions,
  shell,
  state,
  table,
  taskRow,
  timeLeft,
  toast,
  toastRegion,
  type Html,
  type Lang,
} from "../src/html.ts";
import { CONNECT_WORDS_FOR_TEST, connectPanel } from "../src/connect.ts";
import { PAGES_WORDS_FOR_TEST, chooseOrgPage, noOrgPage, orgPicker, refusedPage, signInFailedPage, accountUnavailablePage } from "../src/pages.ts";
import { agentFix, REFUSAL_REASONS, REFUSALS, SIGN_IN_REFUSAL_FALLBACK, SIGN_IN_REFUSAL_REASONS, SIGN_IN_REFUSALS, signInRefusal } from "../src/refusals.ts";

const LANGS = ["da", "en", "es"] as const;

/** The shape of a value: object keys recursively; a function is "fn" with its arity; any other leaf is its type. */
function shape(v: unknown): unknown {
  if (typeof v === "function") return `fn/${v.length}`;
  if (typeof v === "object" && v !== null) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)]));
  return typeof v;
}

/** Every leaf (string or called function) of a words table, with its path, so the checks read the real words. */
function leaves(v: unknown, path = ""): [string, string][] {
  if (typeof v === "string") return [[path, v]];
  if (typeof v === "function") {
    const out = v(...Array.from({ length: v.length }, (_, i) => `ARG${i}`));
    return [[path + "()", String(out)]];
  }
  if (typeof v === "object" && v !== null) return Object.entries(v).flatMap(([k, x]) => leaves(x, path ? `${path}.${k}` : k));
  return [];
}

const clean = (raw: string, what: string) => {
  // A data-* attribute carries "{n}" on purpose where a script fills the number in (the help panel's data-wait, the
  // selectable table's data-select-text).
  const out = raw.replace(/ data-[a-z-]+="[^"]*\{n\}[^"]*"/g, "");
  expect(out.match(/.{0,40}\{[A-Za-z]+\}.{0,20}/)?.[0], `${what}: an unfilled {placeholder}`).toBeUndefined();
  expect(out.match(/.{0,40}(undefined|\[object |NaN).{0,20}/)?.[0], `${what}: undefined`).toBeUndefined();
};

describe("every Lang table has da, en and es with the same keys", () => {
  for (const [name, t] of Object.entries(LANG_TABLES_FOR_TEST)) {
    test(name, () => {
      const table = t as Record<Lang, unknown>;
      for (const lang of LANGS) expect(table[lang], `${name}.${lang}`).toBeDefined();
      expect(shape(table.es), `${name}: es against da`).toEqual(shape(table.da));
      expect(shape(table.en), `${name}: en against da`).toEqual(shape(table.da));
      // HELP.waitMinutes and SELECT.count hold "{n}" / take n on purpose (the scripts fill the number in).
      for (const [path, text] of leaves(table.es)) if (!(name === "HELP" && path === "waitMinutes")) clean(text.replace(/ARG\d/g, "x"), `${name}.es.${path}`);
    });
  }

  test("the standard pages' words (pages.ts) and the connect panel's (connect.ts)", () => {
    for (const [name, t] of [["pages T", PAGES_WORDS_FOR_TEST.T], ["pages LOCALE", PAGES_WORDS_FOR_TEST.LOCALE], ["connect T", CONNECT_WORDS_FOR_TEST]] as const) {
      const table = t as unknown as Record<Lang, unknown>;
      expect(shape(table.es), `${name}: es against da`).toEqual(shape(table.da));
      expect(shape(table.en), `${name}: en against da`).toEqual(shape(table.da));
    }
  });

  test("the refusals (refusals.ts): every reason has da, en and es text with the same keys", () => {
    for (const r of REFUSAL_REASONS) {
      for (const lang of LANGS) expect(Object.keys(REFUSALS[r][lang]).sort(), `${r}.${lang}`).toEqual(Object.keys(REFUSALS[r].da).sort());
      expect(agentFix(r, "es")).toBe(REFUSALS[r].es.fix + ("agent" in REFUSALS[r].es ? ` ${(REFUSALS[r].es as { agent: string }).agent}` : ""));
    }
    for (const r of SIGN_IN_REFUSAL_REASONS) {
      for (const lang of LANGS) expect(Object.keys(SIGN_IN_REFUSALS[r][lang]).sort(), `${r}.${lang}`).toEqual(["fix", "text", "title"]);
      expect(signInRefusal(r, "es").title).toBe(SIGN_IN_REFUSALS[r].es.title);
    }
    expect(signInRefusal("nope", "es").title).toBe(SIGN_IN_REFUSAL_FALLBACK.es.title);
  });

  test("the locale is es-MX, the access levels and the language's own name are Spanish", () => {
    expect(LANG_TABLES_FOR_TEST.LOCALE.es).toBe("es-MX");
    expect(LANG_TABLES_FOR_TEST.LANG_NAMES.es).toBe("Español");
    expect(ACCESS_LEVEL_NAMES.es).toEqual({ owner: "propietario", admin: "administrador", member: "miembro", viewer: "lector" });
  });

  test("the selected count is one invariant template", () => {
    expect(LANG_TABLES_FOR_TEST.SELECT.es.count(3)).toBe("Seleccionados: 3");
    expect(LANG_TABLES_FOR_TEST.SELECT.es.count(1)).toBe("Seleccionados: 1");
  });
});

// One call per exported component that takes `lang`, drawn in Spanish.
const org = { slug: "acme", name: "Acme", role: "owner" } as const;
const BAR_OPTS = {
  lang: "es" as const,
  product: "sitespring" as const,
  productLabel: "SiteSpring",
  org: { current: org, orgs: [org, { slug: "globex", name: "Globex", role: "viewer" as const }], path: "/o/acme/runs", peopleHref: "/o/acme/people" },
  products: { items: [{ name: "SiteSpring", href: "/", current: true }, { name: "DataSpring", href: "/d" }], accountHref: "/o/acme" },
  userMenu: {
    name: "Ana Example",
    email: "ana@example.com",
    accountHref: "/account",
    agentsHref: "/agents",
    languages: { da: "?lang=da", en: "?lang=en", es: "?lang=es" },
    signOut: { action: "/out", fields: { csrf: "x" } },
  },
  tasks: { count: 3, href: "/tasks" },
  help: { lang: "es" as const, product: "SiteSpring", org: "Acme" },
};
const NOW = new Date(Date.UTC(2026, 11, 10, 12, 0));
const CALLS: Record<string, () => Html | string> = {
  bar: () => bar(BAR_OPTS),
  "bar without org": () => bar({ lang: "es", productLabel: "Forspring", userMenu: { ...BAR_OPTS.userMenu, languages: { es: "?lang=es" } }, products: { items: [], accountHref: "/a" } }),
  shell: () => shell({ ...BAR_OPTS, title: "Inicio", body: "Hola" }),
  orgList: () => orgList({ lang: "es", links: [{ name: "Acme", role: "admin", href: "/o/acme" }, { name: "Globex", role: "member", href: "/o/globex" }] }),
  "button progress": () => [button({ label: "Publicar", progress: { lang: "es" } }), button({ label: "Publicar", progress: { lang: "es", state: "done" } })].map(String).join(""),
  "field required": () => field({ id: "n", label: "Nombre", control: "<input id=n>", lang: "es", required: true } as never),
  "field optional": () => field({ id: "n", label: "Nombre", control: "<input id=n>", lang: "es", optional: true } as never),
  errorRef: () => errorRef({ lang: "es", ref: "4bf92f35" }),
  notice: () => (["info", "success", "warning", "error"] as const).map((tone) => String(notice({ tone, text: "Texto", lang: "es", ref: tone === "error" ? "4bf92f35" : undefined }))).join(""),
  errorSummary: () => errorSummary({ lang: "es", errors: [{ field: "n", message: "Escribe un nombre." }] }),
  state: () => state({ kind: "failed", title: "No se pudo", ref: "4bf92f35", lang: "es" }),
  taskRow: () => {
    const r = taskRow({ lang: "es", id: "t-1", title: "Nuevo color", source: "AppSpring", by: "Pedido por Ana", detailHref: "/d", high: true, approve: { action: "/go" }, reject: { action: "/no" } });
    return String(r.name) + String(r.meta) + String(r.action);
  },
  revisions: () => revisions({ lang: "es", id: "v", items: [{ title: "Versión 12", current: true }, { title: "Versión 11", restore: { action: "/r" } }] }),
  chipFilter: () => chipFilter({ lang: "es", label: "Tipo", items: [{ label: "Todos", href: "?", count: 1248, current: true }] }),
  pagination: () => pagination({ lang: "es", from: 1, to: 6, total: 1248, nextHref: "?page=2" }),
  table: () =>
    table({
      label: "Páginas",
      columns: [{ label: "Nombre", sort: { href: "?s=n", dir: "asc" } }, { label: "Total", num: true }],
      rows: [["A", "1"], ["B", "2"]],
      controls: { lang: "es", search: {}, filters: [{ label: "Todos", href: "?", count: 2, current: true }], paging: { from: 1, to: 2, total: 1248, nextHref: "?page=2" } },
    }),
  "table sorted desc": () =>
    table({ label: "Páginas", columns: [{ label: "Nombre", sort: { href: "?s=n", dir: "desc" } }], rows: [["A"]], controls: { lang: "es", paging: { from: 1, to: 1, total: 1 } } }),
  "table selectable": () =>
    table({
      label: "Páginas",
      columns: [{ label: "Nombre" }],
      rows: [["Bager Hansen"], ["Acme"]],
      selectable: { lang: "es", name: "ids", ids: ["1", "2"], labels: ["Bager Hansen", "Acme"], form: { action: "/x" }, actions: button({ label: "Borrar", type: "submit" } as never), selected: ["1"] },
    }),
  confirmDestructive: () =>
    [
      confirmDestructive({ lang: "es", id: "d", title: "¿Eliminar?", losses: ["181 páginas", "4 formularios", "62 redirecciones"], irreversible: true, confirmName: "acme.example", action: "/del", confirmLabel: "Eliminar" }),
      confirmDestructive({ lang: "es", id: "d2", title: "¿Eliminar?", losses: ["a", "b", "c", "d", "e"], action: "/del", confirmLabel: "Eliminar" }),
    ].map(String).join(""),
  help: () => help({ lang: "es", product: "SiteSpring", org: "Acme", appVersion: "1.0.0", signInHref: "/in" }),
  toast: () => (["success", "warning", "danger", "info"] as const).map((tone) => String(toast({ lang: "es", tone, text: "Hecho.", dismissHref: "/", id: `t-${tone}` }))).join("") + String(toast({ lang: "es", text: "Hecho.", dismissHref: "/", undo: { action: "/u" }, id: "t-u" })),
  toastRegion: () => toastRegion({ lang: "es", toasts: "" }),
  approval: () =>
    approval({
      lang: "es",
      id: "a",
      agent: "Spring",
      onBehalfOf: "Ana (Finanzas)",
      title: "Spring quiere enviar 14 recordatorios",
      expires: NOW,
      why: { text: "Hay facturas vencidas.", links: [{ label: "la regla A", href: "/a" }, { label: "la regla B", href: "/b" }] },
      changes: { items: [["A", "1"], ["B", "2"]], total: 14, moreHref: "/all" },
      effects: [{ text: "Envía 14 correos" }],
      approve: { action: "/ok" },
      edit: { href: "/edit" },
      reject: { action: "/no" },
      draftHref: "/draft",
    }),
  "approval decided": () => (["approved", "rejected", "expired"] as const).map((status) => String(approval({ lang: "es", id: `a-${status}`, agent: "Spring", title: "T", changes: { items: [] }, approve: { action: "/ok" }, outcome: { status, by: "Ana", at: NOW } } as never))).join(""),
  "approval nothing": () => approval({ lang: "es", id: "a0", agent: "Spring", title: "T", changes: { items: [] }, expires: NOW, approve: { action: "/ok" } } as never),
  diff: () => diff({ lang: "es", fields: [{ label: "Nombre", before: "A" }, { label: "Plan", after: "B" }], lines: [{ kind: "same", text: "x" }, { kind: "added", text: "y" }, { kind: "removed", text: "z" }] }),
  explain: () => explain({ lang: "es", agent: "Spring", steps: [{ text: "Leyó la factura", used: { label: "Factura 1", href: "/f" }, at: NOW }], follows: [{ label: "A", href: "/a" }, { label: "B", href: "/b" }, { label: "C", href: "/c" }] }),
  holdToConfirm: () => holdToConfirm({ lang: "es", id: "h", label: "Eliminar el sitio", dialog: "d", href: "/c", action: "/del" }),
  cutoff: () => [cutoff({ lang: "es", at: new Date(NOW.getTime() + 80 * 60000), now: NOW }), cutoff({ lang: "es", at: new Date(NOW.getTime() - 60000), now: NOW }), cutoff({ lang: "es", at: new Date(NOW.getTime() + 30000), now: NOW })].map(String).join(""),
  timeLeft: () => [timeLeft(0, "es"), timeLeft(20 * 60000, "es"), timeLeft(80 * 60000, "es"), timeLeft((2 * 1440 + 3 * 60) * 60000, "es")].join(" | "),
  chooseOrgPage: () => String(chooseOrgPage({ lang: "es", orgs: [{ ...org, href: "/o/acme", lastUsed: NOW }, { slug: "g", name: "Globex", role: "member", href: "/o/g" }], product: "DataSpring", lastHere: "acme" }).body),
  orgPicker: () => orgPicker({ lang: "es", links: [{ name: "Acme", role: "owner", href: "/o/acme" }], connecting: { kind: "Slack", name: "Acme" } }),
  "orgPicker empty": () => orgPicker({ lang: "es", links: [] }),
  noOrgPage: () => [noOrgPage({ lang: "es", email: "ana@example.com", product: "DataSpring", accountHref: "/a", ask: [{ email: "boss@example.com" }] }), noOrgPage({ lang: "es", accountHref: "/a" })].map((p) => String(p.body)).join(""),
  accountUnavailablePage: () => String(accountUnavailablePage({ lang: "es", ref: "4bf92f35", command: "x auth login" }).body),
  signInFailedPage: () => [signInFailedPage({ lang: "es", reason: "expired", retryHref: "/s" }), signInFailedPage({ lang: "es", reason: "unknown-thing", retryHref: "/s", ref: "4bf92f35" })].map((p) => String(p.body)).join(""),
  connectPanel: () => connectPanel({ lang: "es", product: "sitespring", org: { slug: "acme", name: "Acme" }, mcpUrl: "https://example.com/mcp", keysHref: "/keys", createKey: { action: "/k" } }),
};

describe("every component that takes lang draws Spanish", () => {
  for (const [name, call] of Object.entries(CALLS)) {
    test(name, () => {
      const out = String(call());
      expect(out.length, name).toBeGreaterThan(0);
      clean(out, name);
    });
  }

  for (const reason of REFUSAL_REASONS) {
    test(`refusedPage: ${reason}`, () => {
      const p = refusedPage({ lang: "es", reason, org: "Acme", roleNeeded: "admin", credentialOrg: "Globex", people: [{ name: "Ana", email: "ana@example.com" }], orgs: [{ ...org, href: "/o/acme" }], billingHref: "/b", signInHref: "/s", command: "x auth login", ref: "4bf92f35" });
      expect(p.title).toBe(REFUSALS[reason].es.title);
      clean(String(p.body), `refusedPage ${reason}`);
    });
  }
});

describe("the places where the code chooses a form", () => {
  test("the Spanish words come out as the sheet says", () => {
    const h = (c: string) => c;
    expect(h(String(bar(BAR_OPTS)))).toContain("propietario en Acme");
    expect(String(bar(BAR_OPTS))).toContain("Español");
    expect(String(bar(BAR_OPTS))).toContain("Cerrar sesión en Forspring");
    expect(String(table({ label: "T", columns: [{ label: "N", sort: { href: "?s=n", dir: "desc" } }], rows: [["a"]], controls: { lang: "es", paging: { from: 1, to: 1, total: 1248 } } }))).toContain("ordenado por N, descendente");
    expect(String(pagination({ lang: "es", from: 1, to: 6, total: 1248 }))).toContain("1–6 de 1,248");
    expect(String(cutoff({ lang: "es", at: new Date(NOW.getTime() + 80 * 60000), now: NOW }))).toContain("Vence en 1 h 20 min");
    expect(timeLeft(0, "es")).toBe("menos de 1 min");
    expect(String(notice({ tone: "warning", text: "x", lang: "es" }))).toContain("Advertencia");
  });

  test("a help panel in Spanish draws its error notices in Spanish too (notice() is given es)", () => {
    const out = String(help({ lang: "es", product: "SiteSpring" }));
    expect(out).toContain("No pudimos enviar tu mensaje");
    expect(out).not.toContain("Fejl");
  });
});
