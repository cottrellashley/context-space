import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const root = import.meta.dirname;

/** The packed ground, sky and plants lie in `public/look`, beside the page that is made from this. */
export default defineConfig({
  root,
  base: './',
  publicDir: process.env.CAPE ?? resolve(root, '../../public/look'),
  build: { outDir: process.env.OUT ?? resolve(root, 'dist'), emptyOutDir: true, target: 'es2023' },
  server: { fs: { allow: [resolve(root, '../..')] } },
});
