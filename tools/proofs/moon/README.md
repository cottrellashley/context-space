# The young Moon, drawn from its form

This is a proof, and not part of the site. It draws [the young Moon](../../../content/forms/moon-blows/moon-blows.ts) with the engine: its ground from measured maps, and the rims of its craters with a pen.

```sh
npx vitest run tools/proofs/moon        # does each crater come on its own day, and does no date jump?
npx vite build tools/proofs/moon        # puts the page at /birth/moon/
```

The page and the tests read the maps in `public/birth/moon-maps/`. [The asset](../../../content/assets/moon-blows/README.md) says how to make them again.

## What it showed

- **Twelve dates are enough for 1,300 million years.** Each map says for every place how long before its date the ground there was made anew. So a crater comes on its own day, though no map was made for that day. Nothing fades in.
- **The same number says how fresh the ground is.** A blow lights up when millions of years go by in a second, and is long cold when time stands still.
- **A change that is left out shows as a jump.** At first the thin edge of what a blow throws out did not count as new. It then came at once, on the date of the map before. Now all that is higher or lower by 40 metres counts. What is less than that goes over slowly from one date to the next.
- **What the first map tells was true before its date.** The first map of the lava is from 3,700 million years ago, and most of that lava was older. Each place says since when it was there, so it comes on its own day and not all at once.
- **Where two blows fell on one place between two dates, one of them has to give way.** The wider one keeps its day. If the later one kept its day, the old ground would show through the wide one until then.
- **The maps can be coarse.** They hold a number every 5.5 km. The pen makes the rims sharp, and knows for each part of a rim which later blow broke it.

## What it costs

On a Mac with a real graphics chip, 2720 by 1536 pixels: 6 to 7.5 ms for a picture, of which the ball takes about half. The maps are 17 MB in all, and 1.5 MB for a date.
