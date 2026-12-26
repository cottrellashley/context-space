# The mini-map

A small drawn map of the kinds of thing the universe can go to. It follows the reader and takes them places. It holds
no state of the world.

```ts
import '@hkp/minimap/style.css';
import { platesFrom } from '@hkp/assets/solid';
import { MiniMap } from '@hkp/minimap';

// the land on its Earth
platesFrom(async () => (await import('@hkp/assets/plates')).default as unknown as Plates);

const map = new MiniMap(element, { pick: (id) => goTo(id), has: (id) => canGoTo(id) });
// on each frame
map.show({ selected, going, ago, age, dark, dt });
```

- Give the element a size in CSS. When it is more than about twice as wide as it is high, everything stands in one row.
- The kinds are in `src/kinds.ts` and their pictures in `src/looks.ts`. The dates and sizes are first guesses, until the
  list of types with its sources takes their place.
- To look at it alone: `npx vite packages/minimap/demo`.
