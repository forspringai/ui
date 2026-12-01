import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    // test/fixtures holds inputs for the checks, some named *.test.ts on purpose (the overrides check skips test
    // files; a fixture so named proves it). They are not test files.
    exclude: [...configDefaults.exclude, "test/fixtures/**"],
  },
});
