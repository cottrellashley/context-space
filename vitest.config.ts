import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'packages/*/test/**/*.test.ts',
      'packages/*/src/**/*.test.ts',
      'apps/*/test/**/*.test.ts',
      'tools/**/*.test.ts',
    ],
    // these need a browser, and have a command of their own
    exclude: ['**/node_modules/**', '**/test/browser/**'],
    // the rules draw every asset many times over its life
    testTimeout: 60_000,
  },
});
