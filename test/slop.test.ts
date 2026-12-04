// ai-slop (D-100): each pattern finds its phrase, and plain sentences near it are left alone. The examples are invented.
import { describe, expect, test } from "vitest";
import { findSlop, SLOP_RULES } from "../src/audit/slop.ts";

const ids = (text: string, lang: string) => findSlop(text, lang, 50).map((h) => h.id);

describe("English", () => {
  const hits: [string, string][] = [
    ["em-dash", "We build it — you run it."],
    ["spaced-dash", "We build it – you run it."],
    ["not-x-but-y", "It's not just a website, it's a growth engine."],
    ["not-x-but-y", "This is not about tools. It's about results."],
    ["not-just-but", "Not just faster, but also cheaper."],
    ["x-not-y", "We sell results, not promises."],
    ["no-x-no-y", "No setup, no config, no hassle."],
    ["in-todays", "In today's fast-paced world, data matters."],
    ["in-a-world", "In a world where every click counts."],
    ["lets-dive", "Let's dive in."],
    ["heres-the-thing", "Here's the thing: nobody reads it."],
    ["thats-the-power", "That's the power of automation."],
    ["whether-youre", "Whether you're a bakery or a law firm, it works."],
    ["worth-noting", "It's worth noting that prices vary."],
    ["hope-this-helps", "I hope this helps!"],
    ["ai-word", "Delve into a seamless experience."],
    ["ai-word", "Unlock the full potential of your data."],
  ];
  test.each(hits)("%s: %s", (id, text) => expect(ids(text, "en")).toContain(id));
  const clean = [
    "We build the site and you run it.",
    "Prices start at 1.000 kr. a month, 9–17 on weekdays.",
    "Not every page needs a form.",
    "The order is not ready yet.",
    "Whether it rains is not up to us.",
    "No card needed.",
  ];
  test.each(clean)("clean: %s", (text) => expect(ids(text, "en")).toEqual([]));
});

describe("Danish", () => {
  const hits: [string, string][] = [
    ["em-dash", "Vi bygger den — I driver den."],
    ["ikke-x-men-y", "Det er ikke bare en hjemmeside, men en vækstmotor."],
    ["x-ikke-y", "Vi sælger resultater, ikke løfter."],
    ["handler-ikke-om", "Det handler ikke om værktøjer. Det handler om resultater."],
    ["ingen-x-ingen-y", "Ingen opsætning, ingen besvær."],
    ["selve", "Selve løsningen er enkel."],
    ["i-dagens", "I dagens digitale verden skal alt gå hurtigt."],
    ["i-en-verden", "I en verden hvor alt går hurtigt."],
    ["dykke-ned", "Lad os dykke ned i tallene."],
    ["uanset-om-du", "Uanset om du er bager eller advokat, virker det."],
    ["vaerd-at-bemaerke", "Det er værd at bemærke, at priserne varierer."],
    ["ai-ord", "En sømløs og banebrydende oplevelse."],
    ["ai-ord", "Løft din forretning til det næste niveau."],
  ];
  test.each(hits)("%s: %s", (id, text) => expect(ids(text, "da")).toContain(id));
  const clean = [
    "Vi bygger siden, og I driver den.",
    "Åbent 9–17 på hverdage.",
    "Ordren er ikke klar endnu.",
    "Ikke alle sider skal have en formular.",
    "Det koster ikke noget at prøve.",
    "Selvfølgelig kan du skrive til os.",
  ];
  test.each(clean)("clean: %s", (text) => expect(ids(text, "da")).toEqual([]));
});

// D-124: machine text in front of a person (Peter, 4 Dec 2026: "never lead with JSON for humans"), in any language.
describe("machine-text", () => {
  const hits: [string, string][] = [
    ["en", 'The flow finished: {"status":"ok","sent":12}'],
    ["da", 'Svar: [{"id": 1}]'],
    ["en", "Proposal flw_01m8xmwznzv19b4v2fzts3txfs was approved."],
    ["da", "Se audit_event_id i loggen."],
    ["en", "Deployed 9fe26ea060e3caa379cb092d13d1d8dcd8729e2019807b028c4c26d5d4c72f0e to production."],
    ["en", "Run $ pnpm publish to ship it."],
    ["da", "Kør sitespring deploy --site-id forspring for at udgive."],
  ];
  test.each(hits)("%s: %s", (lang, text) => expect(ids(text, lang)).toContain("machine-text"));
  const clean: [string, string][] = [
    ["en", "The flow ran and sent 12 mails."],
    ["da", "Flowet kørte og sendte 12 mails."],
    ["da", "Prisen er 1.234,50 kr. om måneden {inkl. moms}."],
    ["en", "Your user id is on the settings page."],
    ["en", "We use git to keep every version of your site."],
    ["da", "Mødet er kl. 14:00, lokale 2."],
    ["en", "Order 2026-12-04, invoice 17."],
  ];
  test.each(clean)("clean %s: %s", (lang, text) => expect(ids(text, lang)).toEqual([]));
});

test("a language's patterns stay in it: Danish selve is not read on an English page, and vice versa", () => {
  expect(ids("Selve løsningen.", "en")).toEqual([]);
  expect(ids("Let's dive in.", "da")).toEqual([]);
});

test("at most `max` hits, each match trimmed to 80 characters", () => {
  const many = "We build it — you run it. ".repeat(20);
  expect(findSlop(many, "en", 5)).toHaveLength(5);
  for (const h of findSlop("It's not just " + "a".repeat(55) + ", it's " + "b".repeat(55), "en")) expect(h.match.length).toBeLessThanOrEqual(80);
});

test("D-104: a hit's fix is in the block's language", () => {
  const danish = /[æøå]|\b(?:sig|slet|start|brug|punktum|et almindeligt ord|én)\b/i;
  for (const text of ["Vi bygger den — I driver den.", "Vi bygger den – I driver den.", "Selve løsningen.", "Resultater, ikke løfter."])
    for (const h of findSlop(text, "da")) expect(h.fix, `${h.id}: ${h.fix}`).toMatch(danish);
  expect(findSlop("We build it — you run it.", "en")[0]!.fix).toMatch(/^a full stop/);
  for (const r of SLOP_RULES) if (r.lang === "any") expect(typeof r.fix === "object" && r.fix.da && r.fix.en).toBeTruthy();
  for (const r of SLOP_RULES) if (r.lang === "da") expect(typeof r.fix).toBe("string");
});

test("every rule has an id, a global regex and a fix", () => {
  const seen = new Set<string>();
  for (const r of SLOP_RULES) {
    expect(r.re.flags).toContain("g");
    for (const f of typeof r.fix === "string" ? [r.fix] : Object.values(r.fix)) expect(f.length).toBeGreaterThan(5);
    seen.add(r.id);
  }
  expect(seen.size).toBe(SLOP_RULES.length);
});

test("D-103: the rule is exported as @forspring/ui/slop, and its built file imports nothing (it runs in a Worker)", async () => {
  const { readFileSync } = await import("node:fs");
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  expect(pkg.exports["./slop"]).toEqual({ types: "./dist/audit/slop.d.ts", default: "./dist/audit/slop.js" });
  const built = readFileSync(new URL("../dist/audit/slop.js", import.meta.url), "utf8");
  expect(built).not.toMatch(/^\s*import\b|\brequire\(|\bimport\(/m);
  const mod = await import("../dist/audit/slop.js");
  expect(mod.findSlop("Vi sælger resultater, ikke løfter.", "da").map((h: { id: string }) => h.id)).toEqual(["x-ikke-y"]);
  expect(mod.SLOP_RULES.length).toBeGreaterThan(20);
});
