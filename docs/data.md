# The data of the Earth and of history

What the larger data files hold, how to make them again, and where they are weak. Their formats are in
[assets.md](assets.md), under "Larger data". Credits are in `packages/assets/src/sources.ts`.

## The files

In `packages/assets/src/earth/data/`:

| File | What | Made by | From |
| --- | --- | --- | --- |
| `plates.json` | Continents and coasts riding on 322 plates, over 1.8 billion years | `tools/earth/plates.py` | Cao and others (2024), CC BY 4.0 |
| `today.json` | Coasts, ice, ice shelves and lakes of today, finer, for looking at from close to | `tools/earth/today.py` | Natural Earth, public domain |
| `curves.json` | Eighteen amounts through time: sea level, heat, oxygen, carbon dioxide, ice, plants, impacts and more | `tools/earth/curves.ts` | `gathered.json` and `early.json` in `tools/earth/evidence/` |
| `moments.json` | What happened to the Earth, with a sentence for each | the same | the same |

In `universe/`, `galaxy/`, `solar-system/`, `sun/`, `moon/` and `life/`, each with a `data/` of its own:

| File | What | Made by | From |
| --- | --- | --- | --- |
| `curves.json`, `moments.json` | Its amounts through time, and what happened to it | `tools/cosmos/curves.ts` for the first four, `tools/earth/curves.ts` for the Moon and life | `tools/cosmos/evidence/cosmos.json`, and the same two as the Earth |
| `moon/data/basins.json` | Nine great basins: where, how wide, and when | `tools/earth/curves.ts` | `early.json`, with places from Neumann and others (2015) |

[journey.md](journey.md) puts all of these in one order.

In `packages/assets/src/history/data/`:

| File | What | Made by | From |
| --- | --- | --- | --- |
| `borders.json` | Every state, its region and its years, and which file has which years | `tools/history/borders.ts` | Cliopatria (2025), CC BY 4.0 |
| `borders-01.json` to `-15` | The outlines, one file for each stretch of time | the same | the same |
| `reach.json` | How much land each state had, in square kilometres | the same | the same |
| `islands.json` | Small islands that the borders leave out, by the country that has them today, and a spot on its main land | `tools/history/islands.ts` | Whose they are: Natural Earth, public domain. Their outlines: GSHHG, LGPL, see `LICENSE.md` beside it |
| `ways.json` | How common foraging, herding and farming were in 146 regions at eleven dates, and where there were cities | `tools/history/ways.ts` | ArchaeoGLOBE (Stephens and others, 2019), CC0 |

In `public/atlas/`, cut into sheets that are read as the view needs them. `node tools/atlas/build.ts` makes both, and
fetches what it needs:

| Folder | What | Made by | From |
| --- | --- | --- | --- |
| `cities/` | 1,652 cities, with how many people lived in them at each date | `tools/atlas/cities.ts` | Hotham (2026), CC BY 4.0. What they were called, and where the source has a city in the wrong place or twice: `tools/atlas/names.ts`, from Wikipedia and general knowledge |
| `battles/` | 13,593 battles with a date and a place | `tools/atlas/battles.ts` | Hotham (2026), from Wikidata, CC BY 4.0 |

The same run writes `packages/nature/src/data/towns.json`, from which the ground has its towns. `tools/atlas/cities.test.ts` makes sure that a
city has as many people there as on the globe, in the same place.

Each script says at its top what to download and how to run it. `node tools/earth/globes.ts out.png` and
`node tools/history/maps.ts out.png` and `node tools/history/lives.ts out.png` draw plain pictures of the data, to look for what is wrong with it.

## Drawing it

- **Ink every edge first, and lay the land over it.** The model cuts the land into pieces, and pieces of different plates lie
  against each other. Drawn in this order, only the edges that face the sea are left.
- **A border is one line.** Two states that share it name the same line, once forwards and once backwards. Draw the lines of a
  moment once each.
- **`to` is where the next one begins.** A state that ends in 476 has `to: 477`.

## What is weak

- **Before 1.8 billion years ago nobody has a map.** `known` in `plates.json` says where the model stops. Older pieces of land are
  there with their ages, and they lie still where the model leaves them. Where they lay is a guess, and the page should say so.
- **Longitude in deep time is not known.** Old rocks record how far they were from a pole, and not how far round.
- **Coasts in deep time are today's coasts.** The model moves the outlines that land has now. The seas that once covered
  North America and Europe are not in it.
- **A few small plates spin faster than the model is looked at.** Half of the turns are within a hundredth of a degree of the
  model and 99 in 100 within one degree. The worst is a small one, 12 degrees out for a few million years.
- **Early climate is mostly guesses.** Heat before 540 million years ago, how much was molten, and how much land was green are
  marked `guess`. The other points name a source, which was read in part for some of them.
- **Heat and carbon dioxide after 482 million years ago come from PhanDA**, whose data has no stated licence. Single values are
  given here with credit. Ask its authors before publishing more of it.
- **Borders are one reading of history.** Historians dispute many of them, and the page has to say so. The source has gaps of its
  own, such as Mexico from 1913 to 1919. It ends in 2024, and its last borders are carried to today.
- **The borders leave out most small islands, and the tip of Siberia east of 180 degrees.** `islands.json` gives them back. Since 1950 an
  island belongs to whoever has the main land of its country. Before that nobody here knows whose it was, and it stays unpainted. Small
  countries that the borders do not have, such as Samoa and the Maldives, stay unpainted too.
- **Most of the world has no border for most of history.** The source holds states. `ways.json` says how people lived everywhere, and is
  the ground to draw the borders on.
- **`ways.json` is a judgement and not a survey.** 255 archaeologists said how much of a region was used in each way: none, under 1 in 100,
  under 1 in 5, or more. A region is as large as France or Siberia. Its edges are for counting, so let one run into the next and do not
  ink them. Nothing is said about names or peoples.
- **`ways.json` came from the copy that the first author keeps on GitHub,** because the archive at Harvard is closed until January 2027. Its
  counts are the ones that the paper gives. Compare it with the archive when that is open.
- **Hawaii, Polynesia, Micronesia and Melanesia are small six-sided marks in `ways.json`,** and not islands. Use the coasts instead.

Every dataset that was looked at, with its licence and why it was used or left, is in `tools/earth/evidence/datasets.json`.
