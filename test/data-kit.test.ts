// D-112: every element-level selector in forspring.base carries the data-kit guard, so a class-less element inside a [data-kit] root takes no
// ui base style. Parsed from the BUILT css (dist/components.css): a new base rule on a bare element without the guard fails here.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const GUARD = ":where(:not([data-kit] *), [class])";
const css = readFileSync(join(import.meta.dirname, "../dist/components.css"), "utf8");

/** The text inside the braces that follow `start` (balanced). */
const block = (text: string, start: number) => {
  const open = text.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) return text.slice(open + 1, i);
  }
  throw new Error("unbalanced");
};

/** Every style rule's selector in a block of rules (the base layer holds no declarations at its top level), media queries flattened. */
const selectors = (body: string): string[] => {
  const clean = body.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: string[] = [];
  let i = 0;
  for (;;) {
    const open = clean.indexOf("{", i);
    if (open < 0) return out;
    const prelude = clean.slice(i, open).trim();
    let depth = 0;
    let close = open;
    for (; close < clean.length; close++) {
      if (clean[close] === "{") depth++;
      else if (clean[close] === "}" && --depth === 0) break;
    }
    if (prelude.startsWith("@")) out.push(...selectors(clean.slice(open + 1, close)));
    else out.push(prelude);
    i = close + 1;
  }
};

const parts = (sel: string) => {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const c of sel) {
    if ("([".includes(c)) depth++;
    if (")]".includes(c)) depth--;
    if (c === "," && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  out.push(cur.trim());
  return out.filter(Boolean);
};

/** The rightmost compound of a selector part. */
const subject = (part: string) => {
  let depth = 0;
  let last = 0;
  for (let i = 0; i < part.length; i++) {
    const c = part[i]!;
    if ("([".includes(c)) depth++;
    else if (")]".includes(c)) depth--;
    else if (depth === 0 && " >+~".includes(c)) last = i + 1;
  }
  return part.slice(last);
};

const baseStart = css.indexOf("@layer forspring.base {");
const base = block(css, baseStart);
const all = selectors(base).flatMap(parts);
/** What the guard leaves alone: the token scopes, the universal selector, html and body (the inheritance a kit still gets), the focus ring, and anything that is not a bare element (a ui class). */
const exempt = (s: string) => /^(?::root|\[data-product\]|\[data-theme\]|\*|html|body|:focus-visible|\[data-focus-ring\]|[.#\[:])(?![\w-])/.test(s) && !/^:is\(/.test(s);
const bare = (s: string) => /^(?:[a-z][a-z0-9]*|:is\([a-z])/.test(s);

describe("the data-kit guard (D-112)", () => {
  test("the base layer has the element rules this test is about", () => {
    expect(all.length).toBeGreaterThan(40);
    expect(all.filter((p) => bare(subject(p))).length).toBeGreaterThan(35);
  });
  test("every selector part that targets a bare element ends in the guard", () => {
    const missing = all.filter((p) => bare(subject(p)) && !/^(html|body)(?![\w-])/.test(subject(p)) && !p.endsWith(GUARD));
    expect(missing).toEqual([]);
  });
  test("the exempt parts are exactly the token scopes, *, html, body and the focus ring", () => {
    const exemptParts = all.filter((p) => !bare(subject(p)) || /^(html|body)(?![\w-])/.test(subject(p)));
    expect([...new Set(exemptParts)].sort()).toEqual([":focus-visible", "*", "*::after", "*::before", ":root", "[data-focus-ring]", "[data-product]", "[data-theme]", "body", "html", ".org-picker-choices::after"].sort());
    expect(all.some((p) => exempt(p))).toBe(true);
  });
  test("the guard adds no specificity: it is a :where()", () => {
    expect(GUARD.startsWith(":where(")).toBe(true);
    expect(css).not.toMatch(/:not\(\[data-kit\] \*\)(?!, \[class\]\))/);
  });
  test("the components layer carries the guard in exactly two places: the phone's touch floor for class-less buttons and fields (everything else there is a ui class)", () => {
    const components = css.slice(css.indexOf("@layer forspring.components {"));
    expect(components.match(/data-kit/g)).toHaveLength(2);
    expect(components.match(/:where\(:not\(\[data-kit\] \*\), \[class\]\)/g)).toHaveLength(2);
  });
});
