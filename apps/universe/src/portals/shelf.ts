import type { Asset, Shelf } from '@hkp/core';
import { since, subjects } from '@hkp/portals';

/**
 * The ideas that the Earth has portals to. They are in the mind and nowhere else, so whoever goes to one of them stays
 * where they are on the Earth.
 */
export function ideaShelf(): Shelf {
  const known = new Map(
    subjects.flatMap((s) =>
      s.ideas.map((i): [string, Asset] => {
        const from = since(i.id);
        const asset = {
          ...{
            id: i.id,
            name: i.name,
            type: 'idea',
            kind: 'idea',
            tags: [s.id],
            say: i.say,
            source: i.source,
          },
          ...{ from, to: Number.POSITIVE_INFINITY, across: 1, over: Number.POSITIVE_INFINITY },
          arrive: { year: from, across: 1 },
          links: [],
        };
        return [i.id, asset];
      }),
    ),
  );
  const nowhere = (): undefined => undefined;
  return {
    loose: [...known.values()].map((asset) => ({ asset, holders: () => [] })),
    asset: (id) => known.get(id),
    where: nowhere,
  };
}
