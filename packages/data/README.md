# Reading the data

This package finds what is at an event, and fetches it. It runs in a browser and in Node, has no dependencies but [the contract](../contract/README.md), and knows nothing of what it reads.

| For | Use |
| --- | --- |
| The engine | `new Shelves(block, frames)`. It is the `Store` of the contract: `want` says which tiles to fetch for the events ahead, and `fetch` brings one |
| A page that draws a map | `block.outline(id, 'rough')`. It gives the rings of a place in degrees |
| A page or an agent | `near(block, frame, view)`. It gives the nearest things from each set, the closest set first |
| One record | `block.find('battles/q48965466')` |
| What a view does not show one by one | `block.gathered(view)`. It says how much there is, where, and why it is not shown |
| A measured map, such as heights | `(await Fields.open('/fields')).get('moon-heights')`. `tile(cell)` brings a tile, and `value(up)` a single number. When `fields.renewed` is called, `stands(tile)` says which tiles to let go. `forChip(tile)` makes a tile ready for a texture |

```ts
import { moment } from '@hkp/contract';
import { Block, lookAt, near, sayNear } from '@hkp/data';

const block = await Block.open('/block');
const when = moment('1912-11-05');
const view = lookAt({ in: 'earth', at: [-73.97, 40.75, 0], across: 60_000, when }, earth, { stretch: 5 });
for (const { about, best } of await near(block, earth, view)) {
  for (const one of best) {
    const { name } = await block.record(one.pack, one.key);
    console.log(about.name, name, sayNear(one, view));
  }
}
```

`npm run data -- build` writes the files that it reads. What is in them is in [files.ts](src/files.ts), and why it is so is in [How data is kept and found](../../docs/data.md). For measured maps that is [field.ts](src/field.ts) and [How measured maps come in](../../docs/measured-maps.md).

Before the engine fetches a tile, it knows what it costs: `bytes` over the line, `room` in memory, and what else it `needs`.

A date is a `Moment` of the contract. In a tile it is a number of seconds from the start of a day, and that day is the `epoch` of the tile. In a record it is the number of its day, or `[day, second]`, and `unwritten` turns that into a `Moment`.
