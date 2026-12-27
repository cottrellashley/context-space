import { readdirSync, readFileSync } from 'node:fs';
import { addressesIn, read } from '../../packages/pages/src/markdown.ts';
import type { Finding, Recipe } from '../../packages/records/src/index.ts';
import { faults } from '../../packages/view/src/forms/index.ts';

/** Everything that a page can lead to, by the first word of the address. */
export type Known = Readonly<Record<string, ReadonlySet<string>>>;

/** What the site has already, and so what a page can lead to besides the things in its own folder. */
export function siteHas(root: URL, assets: Iterable<string>): Known {
  const at = (path: string): URL => new URL(path, root);
  const site = JSON.parse(readFileSync(at('public/data.json'), 'utf8')) as Record<
    'nodes' | 'plates',
    { id: string }[]
  >;
  const names = (path: string, end: string): string[] =>
    readdirSync(at(path)).flatMap((f) => (f.endsWith(end) ? [f.slice(0, -end.length)] : []));
  const sims = readFileSync(at('public/sims.js'), 'utf8').matchAll(/TS\.sim\("([^"]+)"/g);
  const added = 'packages/records/src/data/added/';
  const pages = readdirSync(at(added), { recursive: true, encoding: 'utf8' }).flatMap(
    (f) => /[\\/]pages[\\/]([^\\/]+)\.md$/.exec(f)?.[1] ?? [],
  );
  return {
    go: new Set(assets),
    page: new Set([...names('packages/pages/src/written/', '.md'), ...pages]),
    figure: new Set(names('packages/pages/src/figures/', '.ts').filter((n) => n !== 'index')),
    lesson: new Set(site.nodes.map((n) => n.id)),
    plate: new Set(site.plates.map((p) => p.id)),
    sim: new Set([...sims].map((m) => m[1]!)),
  };
}

/** Reads the pages of a folder as the site will, and follows every address on them. */
export function readPages(files: Readonly<Record<string, string>>, recipe: Recipe, site: Known): Finding[] {
  const out: Finding[] = [];
  const own = (dir: string): string[] =>
    Object.keys(files).flatMap((f) => (f.startsWith(dir) ? [f.slice(dir.length).replace(/\.\w+$/, '')] : []));
  const more: Readonly<Record<string, readonly string[]>> = {
    go: recipe.assets.map((e) => e.id),
    page: own('pages/'),
    sim: own('sims/'),
    plate: own('plates/'),
  };
  for (const path of Object.keys(files))
    if (/^(sims|plates)\//.test(path))
      out.push({
        id: path,
        is: 'ask',
        say: 'The site can not show this yet. A reader sees only its caption.',
      });
  // what a simulation asks for has to be something that the engine has, with numbers that it takes
  for (const [path, text] of Object.entries(files)) {
    if (!/^sims\/.*\.json$/.test(path)) continue;
    const { object, numbers } = JSON.parse(text) as { object?: string; numbers?: Record<string, unknown> };
    for (const wrong of faults(object ?? '', numbers))
      out.push({ id: path, is: 'no', say: `${wrong[0]!.toUpperCase()}${wrong.slice(1)}.` });
  }
  for (const [path, text] of Object.entries(files)) {
    if (!/^pages\/.*\.md$/.test(path)) continue;
    const id = path.slice(6, -3);
    const no = (say: string): void => void out.push({ id: path, is: 'no', say });
    try {
      const page = read(id, text);
      for (const { way, id: to, ago } of addressesIn(page)) {
        if (!site[way]?.has(to) && !more[way]?.includes(to))
          no(`It leads to "${way}:${to}", and that is not here.`);
        if (ago !== undefined && !Number.isFinite(ago))
          no(`Its link to "${to}" has a date that is not a number.`);
      }
      for (const { id: idea } of page.minds ?? [])
        if (!site.go?.has(idea) && !more.go?.includes(idea)) no(`There is no idea "${idea}".`);
      const has = recipe.assets.some((e) => e.page === id && e.source);
      if (!page.sources?.length && !has) no('It has no source.');
    } catch (e) {
      no((e as Error).message);
    }
  }
  return out;
}
