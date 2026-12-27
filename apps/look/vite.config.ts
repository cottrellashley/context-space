import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = import.meta.dirname;

/** `CAPE` is where the packed ground lies. It is data, so it is not kept with the code. */
export default defineConfig({
  root,
  base: './',
  publicDir: process.env.CAPE ?? resolve(root, 'data'),
  build: { outDir: process.env.OUT ?? resolve(root, 'dist'), emptyOutDir: true, target: 'es2023' },
  server: { fs: { allow: [resolve(root, '../..')] } },
});
