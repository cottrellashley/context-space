import { defineConfig } from 'vite';
import { olderSite } from './build/plugin.ts';

export default defineConfig({
  // addresses are counted from the page itself, so that it works in any folder
  base: './',
  publicDir: 'static',
  plugins: [olderSite()],
  build: { target: 'es2022' },
});
