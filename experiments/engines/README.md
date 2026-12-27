# Which engine should draw the universe

A trial, not a part of the site. It draws the same two places in several engines and measures them.

- `three.html`, `three-own.html`, `playcanvas.html`, `babylon.html`: Rome, with 90,000 houses and trees that stood in AD 100, or 463,000 over five hundred years.
- `new-york.html`: New York from its forest to its skyline.

To run it, with Node 22:

```
cd experiments/engines
npm install
npx vite build
```

The data is not kept here. `rome/` and `new-york/` hold the scripts that make it, and each one says where its data comes from.
