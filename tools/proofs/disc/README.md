# The disc, drawn from its form

A small throwaway that draws one form, [dust-disc](../../../content/forms/dust-disc/dust-disc.ts), as the contract tells it. It shows what gas and strokes cost on a real graphics chip. It is not the engine, and it can go once the engine draws the disc.

| | |
| --- | --- |
| `npx vite build tools/proofs/disc` | Makes the page at `/birth/form/`. In the console, `await bench.measure(120)` says how long each part of a picture takes |
| `npx vitest run tools/proofs/disc` | Holds the light against steps eight times finer, and checks that one date always looks the same |
| `STILL='[{"m":2.2,"az":118,"el":17,"d":15}]' npx vitest run tools/proofs/disc` | Leaves pictures in `/tmp` |

## What it showed

- A line of sight needs few steps when the form gives the mean over each step exactly. The disc is a bell of dust over each spot, and the light that comes to it fades in step with the dust. Both sums are known in closed form (`bell` and `falls` in `dust.wgsl`).
- What is finer than a step leaves bands in the light. So the gas has only broad swirls, and the strokes show the fine ones.
- Strokes come from the chip in any order. They need a sum in which the order does not matter, and a page with 10 bits for each colour. With 8 bits a still picture shimmers.
- One step in brightness for about every three in the light keeps both the star and the edge of the disc in sight.
