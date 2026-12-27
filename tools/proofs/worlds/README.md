# The small worlds, drawn from their form

This is a proof, and not part of the site. It draws [the small worlds](../../../content/forms/small-worlds/small-worlds.ts) with the room of the new engine, and with [the pens of the proofs](../pens/pens.ts) for what the engine cannot draw yet.

```sh
npx vitest run tools/proofs/worlds        # is each world where it should be, on any date?
npx vite build tools/proofs/worlds        # puts the page at /birth/worlds/
```

## What it showed

- **A few numbers are enough for any day of 45 million years.** The ways are told at 213 moments, in 245 kB. Between two moments a world goes round a whole number of times and a bit. The whole turns are multiplied as whole numbers, so nothing is rounded, and each world is within 750 km of where 64-bit numbers put it.
- **Two that meet are in the same place when they meet.** The ways are bent a little so that they pass through the place where the run had them meet.
- **The pace decides what can be seen.** Year by year, a world is a dot on the way that it has come. When it goes round too quickly to follow, its whole way is seen. When thousands of years go by in a second, the way itself turns, and it is drawn as a band.
- **It ends where the great impact begins.** The Earth is where its own frame has it, and the other world comes from where the great impact needs it to come from.

## What the engine needs for it

- A stroke that comes back to where it began is a ring, and has no thin ends.
- A stroke bends as finely as it is long. These have 192 pieces, and those of the great impact have 8.
- A point of light keeps the lines behind it a little way off.
- `circle` in [rounds.wgsl](../../../content/forms/small-worlds/rounds.wgsl) gives the cosine and the sine of an angle in turns, as exact as the numbers are. A chip may be wrong by a two-thousandth, which shows when the view is close. It could be one of the words of the contract.
