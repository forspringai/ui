import { defineConfig } from "vitest/config";

// The oracle files only (@tanstack/oracles): the gap check runs every file its config includes as its baseline, and the
// main config includes the browser suites.
export default defineConfig({ test: { include: ["test/*.oracle.test.ts"] } });
