import { defineConfig } from 'vite';

// `npx vite build tools/proofs/birth` puts the page at /birth/whole/
export default defineConfig({
  base: './',
  build: {
    ...{ outDir: '../../../public/birth/whole', emptyOutDir: true, target: 'esnext', assetsDir: '.' },
    rolldownOptions: { output: { assetFileNames: '[name][extname]', entryFileNames: '[name].js' } },
  },
});
