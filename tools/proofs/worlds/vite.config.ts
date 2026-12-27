import { defineConfig } from 'vite';

// `npx vite build tools/proofs/worlds` puts the page at /birth/worlds/
export default defineConfig({
  base: './',
  build: {
    ...{ outDir: '../../../public/birth/worlds', emptyOutDir: true, target: 'esnext', assetsDir: '.' },
    rolldownOptions: { output: { assetFileNames: '[name][extname]', entryFileNames: '[name].js' } },
  },
});
