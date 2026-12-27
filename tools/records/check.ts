/**
 * Checks a folder before it is added: `npm run assets:check -- packages/records/src/data/added/electron`. Without a
 * folder, it checks all that is here.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { createServer } from 'vite';
import type { Recipe } from '../../packages/records/src/index.ts';

const ADDED = resolve('packages/records/src/data/added');
const vite = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true } });
const { check, shelf } = (await vite.ssrLoadModule(
  '/packages/records/src/index.ts',
)) as typeof import('../../packages/records/src/index.ts');
const { readPages, siteHas } = (await vite.ssrLoadModule(
  '/tools/records/pages.ts',
)) as typeof import('./pages.ts');
const all = shelf();
const site = siteHas(
  new URL('../../', import.meta.url),
  all.assets.map((e) => e.id),
);

function read(folder: string): { recipe: Recipe; files: Record<string, string> } {
  const files: Record<string, string> = {};
  for (const f of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!f.isFile()) continue;
    const path = join(f.parentPath, f.name);
    const name = relative(folder, path).replaceAll('\\', '/');
    files[name] = /\.(json|md|ts)$/.test(name) ? readFileSync(path, 'utf8') : '';
  }
  return { recipe: JSON.parse(readFileSync(join(folder, 'recipe.json'), 'utf8')) as Recipe, files };
}

let wrong = 0;
function look(name: string, recipe: Recipe, files: Record<string, string>, inside: boolean): void {
  // what is here already is not to be found to be its own double
  const own = new Set(inside ? recipe.assets.map((e) => e.id) : []);
  const tags = Object.entries(all.tags).filter(([id]) => !inside || !recipe.tags?.[id]);
  const here = {
    ...all,
    assets: all.assets.filter((e) => !own.has(e.id)),
    tags: Object.fromEntries(tags),
  };
  for (const f of [...check(recipe, here, { files }), ...readPages(files, recipe, site)]) {
    console.log(`${f.is === 'no' ? 'No ' : 'Ask'}  ${name}  ${f.id}  ${f.say}`);
    if (f.is === 'no') wrong++;
  }
}

const asked = process.argv[2];
const folders = asked ? [resolve(asked)] : readdirSync(ADDED).map((f) => join(ADDED, f));
if (!asked) look('all', { assets: all.assets }, {}, true);
for (const folder of folders) {
  const { recipe, files } = read(folder);
  look(basename(folder), recipe, files, folder.startsWith(ADDED));
}
console.log(
  wrong
    ? `${wrong} to put right.`
    : 'Nothing is wrong with the form. Whether it is true is for a reader to check.',
);
await vite.close();
process.exitCode = wrong ? 1 : 0;
