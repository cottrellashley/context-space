# The data of the Earth and of history

What the larger data files hold, how to make them again, and where they are weak. Their formats are in
[assets.md](assets.md), under "Larger data". Credits are in `packages/assets/src/sources.ts`.

## The files

In `packages/assets/src/earth/data/`:

| File | What | Made by | From |
| --- | --- | --- | --- |
| `plates.json` | Continents and coasts riding on 322 plates, over 1.8 billion years | `tools/earth/plates.py` | Cao and others (2024), CC BY 4.0 |
| `today.json` | Coasts, ice, ice shelves and lakes of today, finer, for looking at from close to | `tools/earth/today.py` | Natural Earth, public domain |
| `curves.json` | Thirteen amounts through time: sea level, heat, oxygen, carbon dioxide, ice, plants, the Moon and more | `tools/earth/curves.ts` | `tools/earth/evidence/gathered.json` |
| `moments.json` | Forty things that happened, with a sentence for each | `tools/earth/curves.ts` | the same |

In `packages/assets/src/history/data/`:

| File | What | Made by | From |
| --- | --- | --- | --- |
| `borders.json` | Every state, its region and its years, and which file has which years | `tools/history/borders.ts` | Cliopatria (2025), CC BY 4.0 |
| `borders-01.json` to `-15` | The outlines, one file for each stretch of time | the same | the same |
| `reach.json` | How much land each state had, in square kilometres | the same | the same |

Each script says at its top what to download and how to run it. `node tools/earth/globes.ts out.png` and
`node tools/history/maps.ts out.png` draw plain pictures of the data, to look for what is wrong with it.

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
  model and 99 in 100 within one degree. The worst, of small pieces in the Pacific, is 12 degrees out for a few million years.
- **Early climate is mostly guesses.** Heat before 540 million years ago, how much was molten, and how much land was green are
  marked `guess`. The other points name a source, which was read in part for some of them.
- **Heat and carbon dioxide after 482 million years ago come from PhanDA**, whose data has no stated licence. Single values are
  given here with credit. Ask its authors before publishing more of it.
- **Borders are one reading of history.** Historians dispute many of them, and the page has to say so. The source has gaps of its
  own, such as Mexico from 1913 to 1919. It ends in 2024, and its last borders are carried to today.
- **Most of the world is blank for most of history.** The source holds states. ArchaeoGLOBE (Stephens and others, 2019, CC0) says
  how people lived, region by region, and is the best open source found for the rest. It is not in yet.

Every dataset that was looked at, with its licence and why it was used or left, is in `tools/earth/evidence/datasets.json`.
