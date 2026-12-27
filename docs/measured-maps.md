# How measured maps come in

There are maps of the Moon and of Mars, of the ground and of the sea, that are far too large to be sent to anybody. This page says how such a source is made small, what is lost on the way and how we know, and how it can be made finer later. How to add one is in [content/fields](../content/fields/README.md).

It has been tried on made-up globes only, on which the true height of every place is known. No real source has been fetched yet.

## Tiles

A cube is laid round the globe, and each of its six sides is cut in four, and each part in four again. These are the cells of [the contract](../packages/contract/src/cell.ts). A tile is a net of 257 by 257 numbers on one cell. Each level is twice as fine as the one before.

On the Moon, the numbers of the first level are 11 km apart, and those of the eighth 85 m.

**Tiles fit together.** Each number follows from its place and its level, and from nothing else. So two tiles beside each other have the same numbers on the edge that they share, also where two sides of the cube meet. Outside its edges a tile has one more row, so that light falls the same way on both sides.

**Coarse tiles are means.** A coarse number is the mean of the ground round it, as wide as the grain of its level. Nothing flickers when a view moves away.

**Unless a mean says nothing.** Numbers can stand for names, such as those of owners, or jump from one place to the next. A map says so with `"mean": "nearest"`. Each number of a tile is then one that stands in the source, at every level. `about.mean` tells the engine, which must then take the closest number and never mix two. `value` does so by itself.

## How much is kept

**The grain follows the scale.** A view that is 2,000 km wide has no use for numbers that are 100 m apart. The engine takes the level on which one step is about as wide as one dot on the screen.

**So does the step.** Heights are kept in whole steps. On each level a step is no more than a 128th of the grain, so no slope is off by more than anybody can see. But it is not much finer than the source is sure of. Digits that nobody measured are not kept. On the graphics chip the steps stay whole numbers of 16 bits, so nothing is lost there either, and tiles beside each other meet exactly.

**Where nothing more is known, there is no finer tile.** If a coarse tile is as good as the finest one, to within the error of the source, the finer ones are left out. A calm sea or a flat plain costs almost nothing. Whoever asks for a finer tile there is given the coarse one.

**Every tile says how far off it is.** `error` is the most that any number of the source differs from what the tile says at that place. It is worked out from all the numbers, and not guessed. For numbers that have no mean, an edge that lies a little beside is no error, but an island that is left out is one. The engine can go by it: when the error is smaller than a dot on the screen, the tile is good enough. `least` and `most` hold all that was measured in it, so a peak that is lost in a mean still counts.

**What was not measured stays a hole.** It does not become a height of zero.

## How it gets finer later

A map can begin coarse. When it is built again with a finer grain, only the finer tiles are made. The old files stay as they are, byte for byte, and so do the copies of them in the browsers of readers.

The same goes for a finer map of one part. It lies over the first one, and goes over into it at its edge. If it shows that a coarse tile was further off than was known, the directory says so from then on.

This works because what is known of a tile is kept in the directory and not in the tile.

**A corrected source is another matter.** Its new tiles do not meet the old ones at their edges, so the two must not lie side by side. When a visit comes upon a newer directory, the reader calls `fields.renewed`. The engine then asks `field.stands(tile)` for each tile that it has, and lets go of those that do not. Tiles that only got finer ones beneath them still stand.

## How a tile is found

`fields.json` names every map. For each there is a first page with the tiles of the first four levels, and the names of the other pages. Each page has all the tiles of one part of the globe. So any tile is four trips from nothing: `fields.json`, the first page, one more page, and the tile. The next one takes one or two.

```ts
import { Fields } from '@hkp/data';

const heights = (await Fields.open('/fields')).get('moon-heights');
const tile = await heights.tile({ face: 0, level: 5, x: 3, y: 17 });
```

`tile.cell` says which cell it is of. If there is no finer one, that is a larger cell than the one that was asked for. Until a tile is here, the one that holds it is shown. `heights.cost(line)` says how large a tile is, and names that one under `until`.

## What it was like at another date

A map can come in a row of dates, such as the heights of the Moon from its first crust until today. Each date is a map of its own. Maps that say the same `of` the same globe are a row, and there can be only one for each date.

```ts
const { fields, share, from, to } = maps.at('moon', 'height', when);
```

If a map holds at that date, `fields` has that one. Between two maps it has both, the earlier one first, and `share` says how far the date is from the one to the other. The engine mixes them by that. With `"changes": "in steps"` the earlier one holds until the next begins, as with who owned a province. `from` and `to` say how long it stays with these maps, so the engine knows when to ask for others. Before the first map and after the last there is no answer, because nobody knows.

Between two dates, the ground of a square is asked for with both: `one.under(square, angle, { heights: fields })`. That gives all the ground that is seen in the square at any time between them.

## What a square of the page needs

Close to the ground the engine draws squares of a flat page and not cells of a globe. It asks which tiles have ground in a square:

```ts
const square = { level: 12, x: 2151, y: 1465 };
const lines = await heights.under(square, angle);
const colours = await photograph.under(square, angle, { heights: [heights] });
```

High ground is seen farther away than it stands, so it leans into the squares behind it. The answer has those tiles too. How far to look follows from the lowest and the highest ground of each cell, which the directory knows. A map of colours has to be told where the heights are.

The tiles are as fine as a dot of the square, or as fine as there is. For a square of 512 dots there are about 16 of them, and 25 at most in the test. Where one tile lies inside another, the finer one is the one to read.

## The source stays named

Each map has a list of the sources that it is made of, with their licence, their version and their own error. Every tile says which of them it is from. The hash of the source is part of what decides whether anything has to be built again.

## How large it gets

Measured on a made-up globe of the size of the Moon, with ground that is rough everywhere, on a computer with four cores:

| The source | The tiles, all levels | Time | Memory |
| --- | --- | --- | --- |
| 32,768 by 16,384 numbers, 1.07 GB | 8,190 tiles, 181 MB | 167 seconds | 1.5 GB |

A tile has about 22 kB, so the whole globe from far off is 130 kB.

From this follows what a map of the Moon of 8.5 GB would come to, with 92,160 by 46,080 numbers. This has not been tried.

| `grain` | Level | Tiles | Size |
| --- | --- | --- | --- |
| `5 km` | 2 | 126 | About 3 MB |
| `170 m` | 6 | 32,766 | About 0.8 GB |
| As fine as the source | 7 | 131,070 | About 3 GB, and three quarters of an hour |

`node tools/fields/measure.ts 32768` does this again.

## What is not there yet

- **Pictures packed for the graphics chip.** Colours are kept like heights, without loss. That is good for measured colours, and larger than it needs to be for photographs. [The tools for pictures](../tools/cook/README.md) pack single ones already, and tiles could go the same way.
- **Other forms of file.** Only plain lists of numbers along longitude and latitude are read. GDAL turns others into that.
- **A place to keep them.** The tiles of a whole globe at full grain are gigabytes. They need a store for large files, and nobody has chosen one yet. It has to send parts of files, as [Vercel Blob](https://vercel.com/docs/vercel-blob/examples) does.
- **Maps that change.** Each map has one stretch of time. A globe through the ice ages would be a map for each date.
