import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: import.meta.dirname,
  base: './',
  publicDir: false,
  build: {
    outDir: process.env.OUT ?? resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    target: 'es2023',
  },
});
