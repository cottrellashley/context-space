# 11. A block core of our own, and Three.js to draw it

27 December 2026. **Withdrawn the same day.** The engine is being rebuilt from the ground up, and that work chooses what draws it. The numbers below
stand. What they do not show is in the [handover](../handover-block-core.md).

**The choice.** The universe is held as a block of space and time by a small core that is ours. Three.js draws it, through
WebGPU, on computers only. PlayCanvas and Babylon.js would draw it as fast. The gain is in how the world is held and not in who
draws it.

The trial is in [`experiments/engines`](../../experiments/engines), and a page of it to move around in is built to `/block/`.

## Where today's design breaks the block

| The law | What we have today |
| --- | --- |
| At any date the universe has one state (U7) | Each scale has a scene of its own, and `main.ts` joins them with fades set by hand |
| The view is at an event: a time, a point and a scale (U9) | The view hangs on a chosen object. 38 lines ask which one it is |
| Going to a date is a lookup | A city is grown for one date. For another it has to be grown again, which takes 9 to 35 seconds for a city the size of Rome |
| The way between two events is smooth (U10) | The ground is one patch at one date, so another age needs another ground |
| Only what the view touches is loaded (O19, O20) | Nothing says what a place may cost. The page has used 6 to 12 of the 16.7 milliseconds there are for a picture before the graphics chip has begun |

## The engines, on equal ground

The same Rome, with 90,012 houses and trees and shadows in four ranges, 480 by 270 pixels, drawn without a graphics chip. The page's
own time is in milliseconds a picture, as the middle and as nine of ten.

| | In a street | Over the roofs | The whole city | Scripts held |
| --- | --- | --- | --- | --- |
| Three.js 0.188, own culling | 1.8, 2.7 | 1.4, 1.6 | 1.8, 2.0 | 47 MB |
| PlayCanvas 2.25, own culling | 0.9, 1.0 | 1.3, 1.8 | 1.1, 1.6 | 68 MB |
| Babylon.js 9.40, own culling | 5.1, 7.2 | 4.2, 6.7 | 3.9, 6.2 | 92 MB |
| Three.js with its trial meshlets | 3.7 to 8.9 | | | 624 MB |

- Drawing took about the same time in all three, because the same faces are drawn: 1.5 to 1.7 seconds in software.
- Dragging time through five hundred years, over 463,259 records, took about 1 ms a picture in Three.js and in PlayCanvas, and 8 at
  most. Nothing is rebuilt.
- All three send about 280 to 300 KB of script, packed.

| | Three.js | PlayCanvas | Babylon.js |
| --- | --- | --- | --- |
| Licence | MIT | MIT | Apache 2.0 |
| Numbers exact enough for the whole Earth | In the page, and we keep the eye at the middle | Single precision in the page as well | Has a mode for large worlds |
| One language for all shaders | Yes, its own, and WGSL inside it | GLSL and WGSL side by side | Its own, or both |
| Writing a part of a buffer on the chip | Only by reaching inside | Public | Public |
| Sky, air, ambient shade, tiles of the Earth | Most to choose from | Some | Some |
| Changes that break things | With every release | Seldom | Seldom |

Unity and Godot were read about and left out: their WebGPU is a trial or missing. Cesium draws the Earth and nothing else.

**Why Three.js, then.** One shader language for the chip's sums and its picture made the ground, the crowds and the light one
program each. The page's sums are exact enough by themselves. Most people who could add to this know it. Its price is that it
changes often, so its version is pinned, and that two places in our core reach inside it (`chip.js`). If either becomes a burden,
the core can go to PlayCanvas: the state, the parcels, the way, the clock and the loader know nothing of who draws.

## The core

- **Event.** `{ when, lon, lat, scale }`, and how the eye is turned. It is the only state there is.
- **Parcel.** Up to 2,048 things that lie close together in place, time and size. Each thing knows the years it stood, so a date is
  one number on the chip, and any date is a lookup.
- **Boundary.** The chip has a fixed room, about 250 MB, set aside at the start. At most 1.5 MB goes over with one picture. A parcel
  is worth the size it has on the screen, now and at the events that come next.
- **The way.** The shortest path in place, scale and time together. It runs only as fast as what lies ahead has come, and slows down
  long before anything would be missing.
- **The pace of time.** Each place knows in which years how much of it changed. Time runs so that a like share of the picture changes in
  each second, and the line of time is drawn to the same measure.
- **Detail.** A thing has four grades, from its full form to a box or a lump of leaves, and grows out of nothing at about one pixel. The
  budget changes how finely it is drawn. It never changes whether it is there, nor its state.

## What the trial shows

| From event to event, 1920 by 1080 | Takes | Page, middle | Nine of ten | Longest | Came late |
| --- | --- | --- | --- | --- | --- |
| New York 1890 to Rome in AD 100 | 14.0 s | 0.5 ms | 0.7 | 5.6 | nothing |
| Rome in AD 100 to New York today | 14.3 s | 0.4 ms | 0.6 | 5.0 | nothing |
| New York 1660 to today, three times as fast | 3.9 s | 0.5 ms | 1.1 | 6.3 | one parcel, 5 pixels large |
| To Rome in AD 300, three times as fast | 7.3 s | 0.5 ms | 1.0 | 5.3 | nothing |

- On a line of 1 MB a second the same journeys took as long, and nothing was missing.
- **What an event costs.** New York today is 45,156 real buildings and what stood before them, 1.7 million faces a picture. New York in 1890
  is 1.4 million, Rome in AD 300 is 0.8, and the whole Earth almost none. That is 360 draws with one city near, and 840 with two.
- **What a place weighs.** New York from 1600 to today is 19 MB in 788 parcels, and a view fetches a few of them. Rome from 100 BC to AD
  400 is 6 MB.

## What is not proven

- **Speed on a real graphics chip.** There is none where this was made. The page has a button that measures it.
- **One thing beyond plain WebGPU is needed:** draws whose first thing the chip sets (`indirect-first-instance`). The page says so when it
  is missing.
- **Safari and Firefox** have not been tried.
- Leaps from the Big Bang to a street, the generator inside the core, and forms from files.

## What moving costs

| Stays | Goes |
| --- | --- |
| What a place grows from (`grow`, `nature`), the levels inside things (`depths`), records and the finder, the rule of what is seen, the mini-map, the border, pages. About 1,050 KB of code, and all the data | Everything that draws the open world: the scenes and shaders in `apps/universe`, `solid` and `view`. About 920 KB of code. The core that takes its place is 190 KB so far |

It can go in steps, each one a page that works: the Earth through its ages, then any town from the generator, then space, then the way
into things, and last the records and the mini-map. The old world stays where it is until the new one does as much.

## Sources

[Three.js](https://github.com/mrdoob/three.js/releases), [PlayCanvas](https://playcanvas.com/products/engine),
[Babylon.js, large worlds](https://doc.babylonjs.com/features/featuresDeepDive/scene/large_world),
[Babylon.js 9](https://blogs.windows.com/windowsdeveloper/2026/03/30/part-2-babylon-js-9-0-tooling-updates-and-new-geospatial-features/),
a [comparison of the three](https://www.utsubo.com/blog/threejs-vs-babylonjs-vs-playcanvas-comparison), and the way between two views from van
Wijk and Nuij, Smooth and efficient zooming and panning, 2003.
