# The sky

Between the whole universe and the Sun there are seventeen powers of ten. This is what comes past on that way, and what of it is known.

## What is near is what is drawn

There are far more galaxies and stars than a page can show. So the tables hold about as many for every step of distance, where one step is 1.26
times as far as the one before, and of each step the brightest. A row has an `order` in its step, from 0 for the brightest to 1.

A thing is drawn when `order < (r / h) ^ 3`, with `r` its distance from home and `h` the height of the eye. Then about as many are on the page
at every zoom, they lie evenly in it, and they come one by one as the eye goes in. Two things keep to other powers. The disc of our galaxy is flat, so
it has 2. The cloud of comets has 1.3, so that it has the shape of a cloud from outside.

A star is also drawn when it is brighter than magnitude 5.5 from where the eye is. So near the Sun the constellations are the true ones.

## What is measured and what is grown

| From | To | What | How it is known |
| --- | --- | --- | --- |
| the edge | 300 million parsecs | Threads of galaxies with knots where they meet, and at the edge the first light | Grown. Only its pattern is like what has been measured, and it is drawn coarser than it is |
| 300 million parsecs | our own galaxy | 13,192 galaxies where they are, 4,072 of them with their measured shape and tilt | Measured. The others are given a kind by how bright they are, and a tilt by chance |
| 6,500 parsecs | 420 parsecs | Stars of the disc, along its arms | Grown |
| about 1,000 parsecs | the Sun | 9,024 stars where they are, with how bright and how hot they are | Measured |
| 100,000 times as far as the Earth | 60 times as far | The cloud that comets come from | A guess. Nobody has seen it |

- Behind the disc of our own galaxy its dust hides the others. That strip is filled with galaxies from both sides of it, turned over.
- The galaxies of a group move about in it, which makes them seem nearer or further than they are. They are all put at one distance.
- Small galaxies are drawn larger than they are, as planets are on a map of the Solar System. Once they are more than a few pixels wide they have their true size.
- Everything keeps today's place, apart from the Sun, which goes round the galaxy, and the galaxies, which were closer together when space was smaller.
- None of it can be clicked, apart from the few places in `places.ts`.

## Directions

`galactic(sun)` in `places.ts` turns galactic longitude and latitude into the world. The axis of the Earth and the paths of the planets have their true
directions among the stars, so the Sun stands highest over the north in June.

## The files

| File | What it has |
| --- | --- |
| `packages/assets/src/universe/data/around/` | `galaxies.json` and `stars.json`, with [where they come from and their licence](../packages/assets/src/universe/data/around/LICENSE.md) |
| `tools/cosmos/around.py` | makes both, in two seconds |
| `apps/universe/src/around.ts` | reads them, grows the rest and says when each is drawn |
| `LIGHTS` and `GALAXIES` in `apps/universe/src/shaders.ts` | draw them |
| `apps/universe/src/sky.ts` | the disc of our own galaxy, the dust round the young Sun and the paths of the planets |
