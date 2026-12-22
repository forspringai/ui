import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // Everything the run makes in the temporary folder is removed with it.
    globalSetup: ['test/helpers/tmp-root.ts'],
    // test/fixtures holds inputs for the checks, some named *.test.ts on purpose (the overrides check skips test
    // files; a fixture so named proves it). They are not test files.
    exclude: [...configDefaults.exclude, 'test/fixtures/**'],
  },
})
