# @hkp/grow

Grows the land that somebody looks at, for any place on the Earth, any date and any distance, from rules that are written as
data. Nothing is stored. The same place at the same date is always the same, because all chance comes from the numbers of the
place and of the thing.

```ts
const land = new Land(nature, {
  known: (at, reach, year) => records.near(at, reach, year),
  hands: hands(nature), // two workers do the growing, so that no frame has to wait for it
});

// once in every frame
const tiles = land.look({ at, eye: [east, north, up], fine, reach, year, speed, sees });
const aim = land.aim(look); // what the reader is coming to, from 600 m on
```

`fine` is how wide one pixel is at a distance of one metre, and `speed` is how many years go by in a second.

## What comes out

A tile is a square of land, at most 384 pixels wide on the screen. None lies on another. Each has:

- `ground`: a net of 33 by 33 points with their height, how much of the ground there is wood, field, town and water (`cover`)
  or else sand, rock, ice and marsh (`bare`), and how soft the borders between them are. `shore` is how many metres inland a
  point is, and less than nothing in the sea and in lakes. `aside` and `half` are for rivers that nobody wrote down, and
  `RIVERED` draws them in a shader. `bank` is the distance to the nearest water of any sort.
- `things`: everything that stands or walks on it, as columns, one kind after another (`runs`), so that each kind can be drawn
  with one call for many copies.
- `streets`: how the streets of a town cross it, for whoever draws the ground.
- `squares`: the open squares of that town that have their middle on the tile, and the great building of each, for whoever looks
  for a good place to stand. Only tiles less than 4 km wide have them. The building itself is with the `things` of the tile that
  it stands on, which can be the next one.

A few trees stand for the whole forest when it is seen from far off. `shown(rank, far, fine)` says how strongly each thing is
there, `drawn(high, far, fine)` how large to draw it, and `grown(year, from, to, grows)` how much of its height it has at a
date. `SHOWN` has the first two for a shader. The finer tiles have the same trees in the same spots, and what only they have is
still at nothing when they take over. So there is no cut on the way in or out.

For a picture of one moment pass `whole: true` to `look`: then everything is grown before it comes back. Without `hands` a few
squares are grown in every frame, right there. That is what the tests do.

Whoever falls to the ground from far up is there before the land can be grown, so somebody has to go ahead. `look` can be asked
for a view that is still to come. With `level` it gives all squares of that one level, as on a map, to find a good spot. And
`land.keep` says how many squares are kept, so that those that were grown early are not forgotten again. The open world does
this in `apps/universe/src/ground/scout.ts`.

A `Land` holds each of its squares for one date only. To go from one age to another without an empty page, take two of them.

## Adding to the world

All rules are data, in the shape of `src/rules.ts`. They are read by the generator, and can be read by people as well: the
side of the mathematics can show the same rows.

- **A new kind** is one row: how high and wide it gets, how long it lives, how long it grows, and what one meets first when one
  goes into it (`made`).
- **A new place or time** is a setting: where, from which year to which, how high the hills are, and its patches. Each patch
  has a share of the land, the width of one piece, and how many of each kind stand on a square kilometre.
- **The whole Earth** is a map (`charts`) with a number for each cell, such as one for each kind of country, and settings that
  say which numbers they are for. Between two of them the border winds. `shores` are the lines where the land ends. They
  decide what is land, and the map only says what sort of it. A shore winds by as much as its line may be wrong.
- **What is known** comes before what is made up. A setting can have rivers and towns as lines and areas (`known`), and records
  keep the spot where they stand to themselves. `towns` is a list of places with how wide a town was there in some years. It has
  the streets and houses of the setting that is there, and more fields round it. No town is made up close to it. It stands on
  the floor of its valley at any date, on nearly level land, and the hills begin outside.

Towns, dams and lakes change in a year that is known. Every tile says in `quiet` since when and until when all of them stay as
they are on it. Woods can follow the date in steps, so `year` in `look` may be some years off, but with the exact `date` beside it
the tiles whose time is over are grown anew, and only those. A town gets larger by a tenth at a time.

In a town some of the blocks have no houses, so that there is a square: 8 on a square kilometre, or as many as the plan says in
`squares`. Whatever is built, at least 15 m wide and rare, such as a temple or a church, stands on a square of its own, on the
side that is furthest north, and looks back over it. `deep` says how deep such a building is against its width. Where the squares
are depends only on the plan of the streets, so from one age to the next they stay where they are.

When one setting follows another, the land turns piece by piece over `comes` years. A patch that is called the same in both
stays in the same spots, and the same trees go on standing there. So use the same names for the same sort of land.

## How it works

The ground is a cube that was blown up to a ball. Each side is cut into four squares, and those again, up to 27 times. A row
that says "so many on a square kilometre" is given the squares that are just large enough for one each, and chance says which of
them have one. Who stood in a square one after another is also chance, so the years can run both ways. A larger square is stood
for by what is in one of the four in it. That is what makes the zoom whole.

| part | what it does |
| --- | --- |
| `rules.ts` | the shape of the data |
| `chance.ts` | numbers and hills by chance, always the same |
| `cells.ts` | the squares of the ground |
| `sown.ts` | turns a row into squares, and says who stood there |
| `ground.ts` | the height and the cover of one setting, with its rivers |
| `chart.ts` | a map of the whole Earth |
| `shore.ts` | how far it is to the sea or to a lake |
| `hands.ts`, `worker.ts` | the growing, beside the page |
| `streets.ts` | the plan of a town |
| `towns.ts` | the towns that are known: which are near, how wide they were and how far a spot is inside one |
| `rivers.ts` | the rivers that are known |
| `fine.ts`, `older.ts` | today's shores from close by, and the shores of older ages |
| `seeds.ts` | which setting a spot is in at a date, and how one follows another |
| `growing.ts` | one tile while it is grown |
| `land.ts` | which tiles a view needs, a few in every frame, and what the reader is coming to |
| `show.ts` | how things come in and grow |
