import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = import.meta.dirname;

/** What `make.ts` has built lies in `.cache/bench`, and goes out as it is. */
export default defineConfig({
  root,
  base: './',
  publicDir: resolve(root, '../../.cache/bench'),
  build: { outDir: resolve(root, '../../public/bench'), emptyOutDir: true, target: 'esnext' },
  server: { fs: { allow: [resolve(root, '../..')] } },
});
