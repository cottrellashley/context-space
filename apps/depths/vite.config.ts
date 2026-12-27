import { defineConfig } from 'vite';

export default defineConfig({
  base: '/depths/',
  build: { target: 'es2022', outDir: 'dist', emptyOutDir: true },
});
