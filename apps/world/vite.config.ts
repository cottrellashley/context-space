import { defineConfig } from 'vite';

export default defineConfig({
  // it is served from a folder of the site, and works in any
  base: '/world/',
  build: { target: 'es2022', outDir: '../../public/world', emptyOutDir: true },
});
