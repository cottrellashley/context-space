import { defineConfig } from 'vite';

export default defineConfig({
  base: '/open/',
  worker: { format: 'es' },
  build: { target: 'es2022', outDir: '../../public/open', emptyOutDir: true },
});
