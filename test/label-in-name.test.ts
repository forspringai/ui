import { describe, expect, test } from "vitest";
import { labelInName } from "../src/audit/audit.js";

// D-104: Label in Name (WCAG 2.5.3), the comparison alone. The browser test holds the computed name.
describe("labelInName", () => {
  test.each([
    ["DA", "Sprog: Dansk", "missing"],
    ["Save", "Submit form", "missing"],
    ["Save", "Saved items", "missing"],
    ["DA", "Sprog: Dansk (DA)", "late"],
    ["DA", "DA, Sprog: Dansk", null],
    ["Plans and prices", "Plans and prices", null],
    ["  Log   ud ", "log ud, Acme", null],
    ["Next »", "Next", null],
    ["Save (3)", "Save 3 items", "missing"],
    ["acme.example.com", "acme. example. com", null],
    ["a/b/c", "a/ b/ c", null],
  ])("visible %j, name %j", (text, name, want) => {
    expect(labelInName(text, name)).toBe(want);
  });
});
