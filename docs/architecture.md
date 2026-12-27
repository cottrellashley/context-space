# How it is built

The Human Knowledge Project is one continuous world that a reader moves about in. Scrolling moves through time. Zooming
moves closer or further away. Everything drawn comes from one library of assets, and one engine shows them.

This page says how the parts fit together and why. [assets.md](assets.md) is the guide to making an asset,
[workflow.md](workflow.md) is how a change gets in, and [decisions/](decisions/) holds the choices that would be
expensive to change.

## The parts

| Folder | What it is | What it may know about |
| --- | --- | --- |
| `packages/engine` | The clock, the camera, the asset format, the pen and the stage. No picture of its own. | Nothing else here |
| `packages/assets` | The library. One folder for each asset, and one list of sources. | The engine |
| `packages/field` | The living background that runs through every blank space. | The engine |
| `packages/look` | The two surfaces and the type: colours as tokens, and the fonts. `npm run look` makes the stylesheets. | Nothing else here |
| `packages/knowledge` | What there is to learn and what leans on what: fields, plates, ideas, paths. Data and checks. | Nothing else here |
| `packages/guide` | What a language model can see and do in the universe, and the rules a story keeps to. No picture of its own. | Nothing else here |
| `content` | The words and facts themselves, one folder for each idea and one file for each field. No code. | |
| `apps/site` | The site people visit: the Space, the plates and the lessons. | All of the above |
| `apps/workbench` | One asset at a time, with a hand on every dial. For making assets and checking them. | The engine and the assets |
| `tools` | Scripts that turn published data into the files an asset loads, and the checks on this repository. | Anything |

The arrows only ever point one way. An asset cannot import the site, and the engine cannot import an asset. A test in
`tools/boundaries.test.ts` fails if one does.

## One picture

Every picture follows from four things, and from nothing else:

1. **the clock**, which holds a moment in years before today;
2. **the camera**, which holds one thing and knows where that thing is on the screen;
3. **the seconds** the reader has been watching, which stand still for a reader who asks for less motion;
4. **what the reader has done** to the things on it.

So any moment can be reached from either side and held there. A picture can be made again exactly, in a test or for a
link. A drawing that has not changed can be printed again and not drawn again, which is what keeps a phone quick.

```mermaid
flowchart LR
  controls[Controls] --> clock[Clock]
  controls --> camera[Camera]
  controls --> hands[Hands]
  clock --> world[World]
  camera --> world
  hands --> world
  library[(Library of assets)] --> world
  world -->|bodies| field[Field layer]
  world -->|bodies| ink[Ink layer]
  world -->|bodies| names[Names and captions]
```

The world is asked once for each picture what is on the screen, and answers with a list of **bodies**: which asset, where
its middle is, how tall it is, how much of it there is. Every layer is given the same list. The ink layer draws the
bodies, the field parts round them, a finger is on one of them or is not, and names are set beside them. A layer needs
nothing more than the list, so a new asset bends the field without any code of its own.

A layer is also told how far the reader has come since the last picture, so that what runs on under everything can be
carried along without knowing what the camera holds. Before anything is drawn each layer says where its words will be, so
that what lies behind can make room for them.

## The engine, folder by folder

| Folder | What is in it |
| --- | --- |
| `time` | `Ago`, a moment. `Curve`, a value that changes through time. `Tempo`, how fast time passes under the hand. `Clock`. |
| `space` | `Placement` and `Frame`, a thing within another and on the screen. `Camera` and its flights. |
| `asset` | The format (`types.ts`), how it is read at a moment (`evaluate.ts`), the `Library`, and the rules of the space. |
| `world` | `Node`, an asset in a place. `World`, which says what is on the screen. |
| `draw` | `Pen`, the marks a drawing can ask for. `CanvasPen`, which makes them. `Inks`, the colours of the surface. |
| `stage` | `Stage`, which runs it all. `Layer`, one sheet of the picture. The ink layer, and the governor that keeps it quick. |
| `hand` | `controls`, which turn fingers, wheels and keys into time, depth and gestures. |
| `geo` | The sphere: turning, projecting, cutting at the horizon, unrolling into a map. |
| `data` | Things that are fetched when they are needed. |
| `testing` | Pictures without a browser, and the search for jumps. |

`time`, `space`, `asset`, `world`, `geo` and `math` do not touch the page, so all of them run in a test.

## Time

A moment is one number, the years before 2026. History books count from AD 1 and have no year 0, so calendar years go
through `fromYear` and `fromBC` and are never worked out by hand.

A **tempo** says where one step of the hand leads. For the whole Space the stops are the ten ages, and a step can be four
billion years. The Earth has stops of its own, and a city would have centuries. As the reader goes in to a thing the
clock leans towards that thing's tempo, so time slows down on the way in and speeds up on the way out. A step forward
and a step back always lead to the same moment.

Seen from far away a picture stands for a stretch of time and not an instant. The clock says how long that stretch is, and
a value is averaged over it. So from the whole Space the ice ages are one long winter, and from close to they come one by
one. Without this they would flicker.

For the same reason nothing blinks out. A thing is all there whenever it truly was, and takes at least an eighth of a step
to go.

## Depth

The camera has to reach from a particle to the universe, which is more than forty powers of ten. No single set of numbers
holds that. So the camera has no place in a great system of coordinates. It holds one thing, and everything else is worked
out from that thing, outwards through what it is in and inwards through its parts. As the reader goes in the camera takes
hold of something smaller. Nothing on the screen moves when it does.

A thing opens to show its parts when it is tall enough on the screen. The parts are assets themselves.

What something is in can be asked for as well as what is in it, so the world may go round in a circle. That is how zooming
out past the edge of everything will reach mathematics, then a mind, and then the physical world again.

## Layers

A stage holds canvases on top of each other, and each layer has one. A layer says whether it wants a 2D canvas, WebGL2, or
no canvas because it is made of page elements. The field is WebGL2 and lies at the back. The ink is 2D, because an engraved
line and good lettering are what a 2D canvas does best.

Drawings never touch the canvas. They ask a `Pen` for marks: a contour, a wash, hatching, dots, letters. So the hand of the
site is kept in one file, and a faster pen can take over later without a drawing being touched.

The stage draws only when there is something new to see. It uses fewer pixels when a device cannot keep up, and takes them
back when it can.

| Budget | |
| --- | --- |
| One picture on a recent phone, all layers | 8 ms |
| Script for the first page, compressed | 120 KB without assets |
| One asset's drawing, compressed | 12 KB |
| An asset's data at first sight, compressed | 60 KB, and the rest when it is needed |

## How the Space, the plates and the lessons use it

**The Space** is a world whose first asset is the chart. The things on it are its parts, placed by scale across and
complexity up. A field and a plate are places to go in to.

**A plate** is a map of ideas. Its ideas are drawn by assets too, so that an idea looks the same on the map and in its
lesson.

**A lesson** holds small stages inside its text. A figure is one asset with some of its dials given to the reader, and a
step of the lesson is a state to reach. Because what the reader does to an asset is one plain value, a lesson can check an
answer by looking at the thing itself: has the arrow been turned the right way, does the pendulum swing as it was asked to.

**One stage lasts from page to page.** That is what lets a thing on the chart become the figure at the head of a page, with
the field running on behind it.

## Moving the site across

The site was written before the engine. Its parts move across one at a time, and it works at every step.

1. *Done here.* Its source is back in the repository, split into files that can be read, and the build puts them together.
2. The Earth of the engine takes the place of the four Earths on the chart, and is the Earth in the lesson on manifolds.
3. The field layer runs behind the chart and the plates.
4. The other drawings on the chart become assets, and then the chart itself becomes a world.
5. The figures in the lessons become assets as their lessons are turned into steps.

Two things hold throughout. What a reader has saved (`ts.progress.v1`, `ts.notes.v1`, `ts.surface.v1`) goes on working, and
so does every address that has ever worked.

## Checks

`npm run check` runs all of it, and so does GitHub on every pull request.

- **Types and style.** TypeScript in its strict setting, and Biome.
- **The engine.** Tests of time, space, the camera and the world.
- **The rules of the space**, for every asset in the library. See [assets.md](assets.md#the-rules).
- **The knowledge.** Every plate and idea that something leans on exists, and nothing leans on itself by a long way round.
- **The boundaries** between the parts.
