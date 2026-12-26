import { defineConfig } from 'vitest/config';

/** The tests that need a browser. They take a while and have their own command, `npm run test:browser`. */
export default defineConfig({
  test: {
    include: ['packages/*/test/browser/**/*.test.ts'],
    // one page at a time, so that what is timed is not timed against another test
    fileParallelism: false,
    testTimeout: 40_000,
    hookTimeout: 60_000,
  },
});
