# The disc, drawn from its form

This is a proof, and not part of the site. It draws [the disc of dust](../../../content/forms/dust-disc/dust-disc.ts) with the new engine, at one place and one time.

```sh
npx vitest run tools/proofs/disc        # is the light right, and is a date always the same?
npx vite build tools/proofs/disc        # puts the page at /birth/form/
```

In the console of the page, `await bench.measure(120)` says how long each part of a picture takes.

## What it showed

- A line of sight needs few steps when the form gives the mean over each step exactly. The disc is a bell of dust over each spot, and the light that comes to it fades in step with the dust. Both sums are known in closed form (`bell` and `falls` in `dust.wgsl`).
- What is finer than a step leaves bands in the light. So the gas has only broad swirls, and the strokes show the fine ones.
- Close to the star even thin gas is bright, and it begins all at once. A line of sight has to go slowly there.
- Strokes come from the chip in any order. They need a sum in which the order does not matter, and a page with 10 bits for each colour. With 8 bits a still picture shimmers.
- One step in brightness for about every three in the light keeps both the star and the edge of the disc in sight.
