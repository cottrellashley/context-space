import { read } from './markdown.ts';
import type { Page, Source } from './types.ts';

/** The part of a recipe that a page needs: who points to it, and what they are taken from. */
export interface From {
  readonly assets: readonly { readonly page?: string; readonly source?: string }[];
  readonly sources?: Readonly<Record<string, Source>>;
}
/** A page in a recipe names its sources in the recipe, and may add some of its own. */
export function sourced(page: Page, { assets, sources = {} }: From): Page {
  const all = [
    ...(page.sources ?? []),
    ...assets.flatMap((a) => (a.page === page.id && a.source ? (sources[a.source] ?? []) : [])),
  ];
  const once = all.filter((s, i) => all.findIndex((o) => o.url === s.url) === i);
  return once.length ? { ...page, sources: once } : page;
}

const idOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1, -3);
const own = import.meta.glob<string>('./written/*.md', { query: '?raw', import: 'default' });
const added = import.meta.glob<string>('../../records/src/data/added/*/pages/*.md', {
  query: '?raw',
  import: 'default',
});
const recipes = import.meta.glob<From>('../../records/src/data/added/*/recipe.json', { import: 'default' });

/** Every page that somebody has written, here or in a recipe. Each is fetched when it is opened. */
export const pages: ReadonlyMap<string, () => Promise<Page>> = new Map([
  ...Object.entries(own).map(
    ([path, get]) => [idOf(path), async () => read(idOf(path), await get())] as const,
  ),
  ...Object.entries(added).map(([path, get]) => {
    const recipe = recipes[path.replace(/pages\/[^/]+$/, 'recipe.json')];
    const open = async (): Promise<Page> => {
      const [text, from] = await Promise.all([get(), recipe?.()]);
      const page = read(idOf(path), text);
      return from ? sourced(page, from) : page;
    };
    return [idOf(path), open] as const;
  }),
]);
