# The look

A bench for one landscape and one building, drawn in the way the whole world will be drawn. It goes from space down to a single column of the temple of Poseidon at Sounion, at any hour and in any year.

`npm run look` starts it. The keys 1 to 8 are places to stand. The two lines at the foot are the year and the hour. Drop a `.glb` file on the page to see a model of your own in this world.

| Folder | What is in it |
| --- | --- |
| `src` | What to draw, in which order, and how finely |
| `wgsl` | The passes. [drawn.wgsl](wgsl/drawn.wgsl) is the hand that draws the world |

What things look like is not here. It is in `content`: the ground, the sea, the air, the clouds, the stars, the wind, the grass and the shrubs are forms, and the temple is an asset.

The packed ground, sky and plants lie in `public/look`, with [a list of their sources](../../public/look/SOURCES.md). The scripts that made them are in `tools/earth` and `tools/sky`, and each names its sources at the top. The page in `public/look` is made with `npm run look:page`.

This bench has a renderer of its own, because the engine was not ready when the look was found. When the engine can take the last pass, this folder goes.
