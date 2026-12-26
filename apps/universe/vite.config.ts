import { defineConfig } from 'vite';

export default defineConfig({
  base: '/universe/',
  worker: { format: 'es' },
  build: { target: 'es2022', outDir: '../../public/universe', emptyOutDir: true },
});
