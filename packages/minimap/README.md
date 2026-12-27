# The map

The home page's chart, made small enough to travel with. It has two axes, scale across and complexity up, and a stack
of sheets for time. It shows types, one step more general than what the universe and the mind can go to. A disc opens
round a type and holds its kinds at that date, and a touch on one takes the reader there.

```ts
import '@hkp/minimap/style.css';
import { MiniMap } from '@hkp/minimap';

const map = new MiniMap(element, { kinds, nearest, pick, date });
map.large = true; // it lies over the page, and folds away when something is chosen
// on each frame
map.room = { large: [left, top, width, height], small: [left, foot, height] };
map.show({ at, ago, say, dark, dt });
```

- It holds no state of the world. There is one date, and the map asks for another with `date`.
- The types are in `src/types.ts`: a name, the tags that belong to it, when the first was there, and where it stands. To
  split one, such as the bodies in space, give each part its own line with its own tags, and a figure in
  `src/figures.ts`.
- The sheets are in the same file, and `src/chart.ts` draws them.
- What the kinds look like on a disc is in `src/looks.ts`. One without a picture is a name with its dates.
- The space behind it is the field of `@hkp/solid`. It opens round a type with the same mapping that moves everything
  else, so nothing on the sheet jumps.
