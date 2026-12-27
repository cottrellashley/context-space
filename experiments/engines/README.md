# Which engine should draw the universe

A trial, not a part of the site, and finished. It drew the same two places in several engines and measured them. What came of it is in
[the handover](../../docs/handover-block-core.md).

- `three.html`, `three-own.html`, `playcanvas.html`, `babylon.html`: Rome, with 90,000 houses and trees that stood in AD 100, or 463,000 over five hundred years.
- `new-york.html`: New York from its forest to its skyline.
- `open.html`: one world to move around in, from orbit to a street. Its core is `src/world`, and what was added to it by recipe is in `added`.

To run it, with Node 22:

```
cd experiments/engines
npm install
npx vite build
```

The data is not kept here. `rome/` and `new-york/` hold the scripts that make it, and each one says where its data comes from.
