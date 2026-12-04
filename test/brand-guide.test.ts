// The brand guide (D-120) is generated from the package's sources: it shows every role, accent and chart value the tokens
// hold, links only files the package ships (relative, so it works on any host), never links a private repository, and
// names no customer (the guide is public).

import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { expect, test } from "vitest";
import { brandGuidePage } from "../demo/brand-guide.ts";
import { MODES, model } from "../src/emit.ts";
import { findHits } from "../scripts/name-guard.ts";

const root = join(import.meta.dirname, "..");
const m = model(join(root, "tokens"));
const page = brandGuidePage();

test("every role, product accent and chart slot the guide lists is the token's value", () => {
  for (const role of ["background", "card", "muted", "foreground", "body-foreground", "muted-foreground", "border", "input", "primary", "success", "warning", "danger"])
    for (const mode of MODES) expect(page, `${role} ${mode}`).toContain(m.colors[role]![mode]);
  for (const p of m.products) for (const mode of MODES) expect(page, `${p} ${mode}`).toContain(m.product[p]!.primary[mode]);
  for (let i = 1; i <= 8; i++) for (const mode of MODES) expect(page, `chart-${i} ${mode}`).toContain(m.colors[`chart-${i}`]![mode]);
});

test("every relative link and image is a file the package ships (host-agnostic: no root-absolute path)", () => {
  // The page is dist/demo/brand/index.html; a published host mirrors dist/ and fonts/ around it.
  const here = join(root, "dist/demo/brand");
  const refs = [...page.matchAll(/(?:href|src)="([^"#]+)"/g)].map((x) => x[1]!).filter((u) => !/^(https?:|mailto:|data:)/.test(u));
  expect(refs.length).toBeGreaterThan(10);
  for (const u of refs) {
    expect(u, "no root-absolute path").not.toMatch(/^\//);
    if (u === "forspring-brand.zip") continue; // made by the publish step
    const file = resolve(here, u);
    const shipped = existsSync(file) || existsSync(file.replace(join(root, "dist/fonts"), join(root, "fonts"))) || existsSync(join(root, u.replace(/^(\.\.\/)+/, "")));
    expect(shipped, u).toBe(true);
  }
  expect(dirname(here)).toBe(join(root, "dist/demo"));
});

test("no link into a private repository", () => {
  expect(page).not.toMatch(/github\.com\/forspringai\/(?!ui\b)/);
});

// The names never live in this public repository, not even in a test: the name guard's hashes come from UI_NAME_GUARD on
// ui-ci (D-55, D-57), and without it the check is skipped, as the guard itself is.
test.skipIf(!process.env.UI_NAME_GUARD)("no customer name on the page (the name guard's hashes)", () => {
  const hashes = new Set(process.env.UI_NAME_GUARD!.split(",").map((h) => h.trim()).filter(Boolean));
  expect(findHits(page, hashes)).toEqual([]);
});

test("the voice section draws its tables as tables, not as text", () => {
  expect(page).not.toMatch(/<p>\|/);
});
