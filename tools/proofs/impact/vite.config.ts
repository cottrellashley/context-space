import { defineConfig } from 'vite';

// `npx vite build tools/proofs/impact` puts the page at /birth/impact/
export default defineConfig({
  base: './',
  build: {
    ...{ outDir: '../../../public/birth/impact', emptyOutDir: true, target: 'esnext', assetsDir: '.' },
    rolldownOptions: { output: { assetFileNames: '[name][extname]', entryFileNames: '[name].js' } },
  },
});
