import { defineConfig } from 'vite';

export default defineConfig({
  base: '/block/',
  build: { target: 'es2022', outDir: '../../public/block', emptyOutDir: true },
});
