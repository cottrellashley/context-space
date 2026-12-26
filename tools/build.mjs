/**
 * Build everything that is served into `dist/`: the site at the top, and the workbench in `dist/workbench/`.
 *
 *     npm run build
 */
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

// the site goes first, because it empties the folder
await build({ root: at('apps/site'), build: { outDir: at('dist'), emptyOutDir: true } });
await build({ root: at('apps/workbench'), build: { outDir: at('dist/workbench'), emptyOutDir: true } });
