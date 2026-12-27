import { defineConfig } from 'vite';

// `npx vite build tools/proofs/disc` puts the page beside the old one, at /birth/form/
export default defineConfig({
  base: './',
  build: { outDir: '../../../public/birth/form', emptyOutDir: true, target: 'esnext', assetsDir: '.' },
});
