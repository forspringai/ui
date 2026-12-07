// @forspring/ui/basics-measures (D-110): the UI basics checks as plain DOM functions a product bundles into its own frame
// (AppSpring's region check). Their behaviour is tested in the browser (test/audit.test.ts, "UI basics"); here, the export.
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("the export points at the built file, which imports nothing (it runs in a frame or a Worker-free page)", async () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  expect(pkg.exports["./basics-measures"]).toEqual({ types: "./dist/audit/basics-measures.d.ts", default: "./dist/audit/basics-measures.js" });
  const built = readFileSync(new URL("../dist/audit/basics-measures.js", import.meta.url), "utf8");
  expect(built).not.toMatch(/^\s*import\b|\brequire\(|\bimport\(/m);
  const mod = (await import("../dist/audit/basics-measures.js")) as unknown as Record<string, unknown>;
  for (const f of ["checkShape", "rowActionCentre", "controlPadding", "lineClip", "kitLeak", "controlWrap", "viewportSpacing", "radiusConsistency", "measure", "basicsMeasures"]) expect(typeof mod[f]).toBe("function");
});

// radiusConsistency (D-130) runs inside a page that may not load tokens.css, so it carries the radius tokens as values: they must
// be the package's.
test("radiusConsistency's radius tokens are tokens/geometry.json's", async () => {
  const { radius } = (await import("../dist/tokens.js")) as unknown as { radius: Record<string, number> };
  const mod = (await import("../dist/audit/basics-measures.js")) as unknown as Record<string, unknown>;
  const m = /const TOKENS = (\{[^}]*\})/.exec(String(mod.radiusConsistency));
  expect(m).not.toBeNull();
  expect(JSON.parse(m![1]!.replace(/(\w+):/g, '"$1":'))).toEqual(radius);
});
