/**
 * Where what was served before there was a build differs from what the build makes of `content/`, and nobody can see it: the
 * ideas in the order they were once written down in, names that nothing reads, 1.0 where 1 is meant. With this the new files
 * are the old ones to the byte, which is how the build was proved, and it is for nothing else.
 */
import { readFileSync } from 'node:fs';
import { type Id, inOrder, type Knowledge, type Place, partsOf } from '@hkp/knowledge';
import type { dataOf } from './data.ts';
import type { frontOf } from './front.ts';

interface Was {
  readonly ideas: readonly Id[];
  readonly reading: readonly Id[];
  readonly sources: readonly Id[];
  readonly places: Readonly<Record<Id, Place['at']>>;
  readonly parts: Readonly<Record<Id, Place['at']>>;
  readonly chapters: Readonly<Record<Id, readonly (readonly Id[])[]>>;
}
const was: Was = JSON.parse(readFileSync(new URL('as-it-was.json', import.meta.url), 'utf8'));

/** A number as it is written here and in no other way. */
const raw = (text: string): unknown => (JSON as unknown as { rawJSON(text: string): unknown }).rawJSON(text);
/** A number that is written with a point even when it is whole. */
const pointed = (value: number): unknown => (Number.isInteger(value) ? raw(value.toFixed(1)) : value);

const reordered = <T>(things: Iterable<readonly [Id, T]>, order: readonly Id[]): [Id, T][] => {
  const all = new Map(things);
  return inOrder(all.keys(), order).map((id) => [id, all.get(id)!]);
};

/** The ideas and the sources one after another as they were in the file. The arrows were drawn in that order too. */
export const orderAsItWas = (knowledge: Knowledge): Knowledge => ({
  ...knowledge,
  ideas: new Map(reordered(knowledge.ideas, was.ideas)),
  sources: new Map(reordered(knowledge.sources, was.sources)),
});

export function dataAsItWas(data: ReturnType<typeof dataOf>, knowledge: Knowledge) {
  const { ideas, books } = knowledge;
  const parts = partsOf(knowledge);
  const mapOf = (id: Id): Id | undefined => parts.get(ideas.get(id)!.part)?.map.id;
  return {
    regions: data.regions.map(({ id, name, blurb, plate, order }) => {
      const [x, y] = was.parts[id] ?? [];
      return x === undefined ? { id, name, blurb, plate, order } : { id, name, blurb, x, y, order, plate };
    }),
    mapHeight: 800,
    mapWidth: 1240,
    nodes: data.nodes.map(({ keywords, feeds, plan, books, ...first }) => {
      const drawn = [...(ideas.get(first.id)?.lesson?.matchAll(/data-sim="([^"]+)"/g) ?? [])].map(
        (m) => m[1],
      );
      const sims = ideas.get(first.id)?.lesson === undefined ? undefined : drawn;
      const [x, y] = was.places[first.id] ?? [];
      if (x !== undefined) return { ...first, books, keywords, sims, x, y, lab: 'r' };
      if (mapOf(first.id) !== 'geometry') return { ...first, keywords, books, woven: true, sims };
      return { ...first, keywords, feeds: feeds ?? [], plan: plan ?? [], books, sims };
    }),
    routes: data.routes,
    library: {
      generated: '2026-12-05',
      items: data.library.items,
      readings: Object.fromEntries(reordered(Object.entries(data.library.readings), was.reading)),
    },
    books: Object.fromEntries(
      Object.entries(data.books).map(([id, { chapters, lectures, ...first }]) => {
        const nodes = (i: number) => was.chapters[id]![i]!;
        return [
          id,
          {
            ...first,
            source: books.get(id)!.found,
            chapters: chapters?.map((it, i) => ({
              num: it.num,
              title: it.title,
              page: it.page,
              sections: [],
              nodes: nodes(i),
            })),
            lectures: lectures?.map((it, i) => ({ ...it, nodes: nodes(i) })),
          },
        ];
      }),
    ),
    labOpts: {},
    plates: data.plates.map(({ w, h, nodes, parts, edges, streams, ...first }) => {
      if (!nodes) return { ...first, planned: true };
      const places = Object.entries(nodes).map(
        ([id, at]) => [id, { ...at, ly: pointed(at.ly) }] as [Id, typeof at],
      );
      // three of the maps were laid out by hand from left to right, and the other two idea by idea
      if (['flow', 'gauge', 'geometry'].includes(first.id))
        places.sort(([, a], [, b]) => a.x - b.x || a.y - b.y);
      return { ...first, w, h, flow: 'x', nodes: Object.fromEntries(places), parts, edges, streams };
    }),
    old_plates: data.old_plates,
  };
}

export function frontAsItWas(front: ReturnType<typeof frontOf>) {
  const { folds, ...lines } = front.geo.brain;
  // the last place of each of its long lines was written by hand, without the point
  const line = (numbers: readonly number[]) => [...numbers.slice(0, -2).map(pointed), ...numbers.slice(-2)];
  const brain = {
    ...Object.fromEntries(Object.entries(lines).map(([name, numbers]) => [name, line(numbers)])),
    folds: folds.map((fold) => fold.map(pointed)),
  };
  return {
    ...front,
    fields: Object.fromEntries(
      Object.entries(front.fields).map(([id, field]) => [
        id,
        { ...field, figures: field.figures.map((figure) => ({ ...figure, up: pointed(figure.up) })) },
      ]),
    ),
    ago: front.ago.map((years) => (years === 6e-6 ? raw('6e-06') : years)),
    geo: { ...front.geo, brain },
  };
}
