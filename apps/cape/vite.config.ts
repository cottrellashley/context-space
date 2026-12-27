import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = import.meta.dirname;
const online = resolve(root, '../../public/cape');

/** The plates lie in `public/cape/plates`, and `npm run pages` puts the page beside them. */
export default defineConfig(({ command }) => ({
  root,
  base: './',
  publicDir: command === 'serve' ? online : false,
  build: { outDir: process.env.OUT ?? online, emptyOutDir: false, target: 'es2023' },
  server: { fs: { allow: [resolve(root, '../..')] } },
}));
