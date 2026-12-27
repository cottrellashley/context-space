import { defineConfig } from 'vite';

/** Puts what runs on the server in one file, because nothing is installed where the site is built. */
export default defineConfig({
  ssr: { noExternal: true },
  build: {
    ...{ ssr: 'server/guide.ts', target: 'node22', outDir: '../../api', emptyOutDir: true, minify: false },
    rollupOptions: { output: { entryFileNames: 'guide.js', codeSplitting: false } },
  },
});
