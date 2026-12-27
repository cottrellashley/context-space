import { defineConfig } from 'vite';

// `npx vite build tools/proofs/moon` puts the page at /birth/moon/
export default defineConfig({
  base: './',
  build: {
    ...{ outDir: '../../../public/birth/moon', emptyOutDir: true, target: 'esnext', assetsDir: '.' },
    rolldownOptions: { output: { assetFileNames: '[name][extname]', entryFileNames: '[name].js' } },
  },
});
