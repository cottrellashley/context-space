# The map

One small chart of everything, which is the same beside the universe and on a page. The physical world is a mountain:
scale runs across and complexity runs up. The mind is the sky over its summit, and mathematics is a squared sheet
inside the mind. One part of mathematics is circled, because matter obeys it. A single line runs from that circle down
to the foot of the mountain, where it becomes both axes.

```ts
import '@hkp/minimap/style.css';
import { MiniMap } from '@hkp/minimap';

const map = new MiniMap(element, { fields, subjects, links, kinds, nearest, pick, date, size });
// on each frame
map.room = { where: 'universe', right, foot, rest, full };
map.show({ at, ago, say, across, world, dark, dt });
```

- It is only ever small. `rest` is its width when nobody touches it. Where that leaves no room for words it shows
  shapes and dots, and a touch makes it as wide as `full`.
- From one `where` to another it travels, so that a page and the universe share one map and not two alike.
- Going into the mind or into mathematics happens inside its own frame. The names at the top lead back out.
- A type or a field opens a disc with its kinds at that date, and a touch on one takes the reader there.
- It holds no state of the world. There is one date, and the map asks for another with `date`.
- The types are in `src/types.ts`: a name, the tags that belong to it, when the first was there, and where it stands. To
  split one, such as the bodies in space, give each part its own line with its own tags, and a figure in
  `src/figures.ts`.
- `src/ground.ts` is where everything lies, `src/streams.ts` the flow in the mind, and `src/chart.ts` draws it.
- What the kinds look like on a disc is in `src/looks.ts`. One without a picture is a name with its dates.
