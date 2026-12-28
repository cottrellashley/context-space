# Where this engine stands

Work on this engine stopped on 28 December 2026. Omnia is now built in [a repository of its own](https://github.com/cottrellashley/omnia), by its own plan, which takes no code from here. This branch, `claude/project-thread-1xpiu2`, was never merged and has no pull request. Nothing on it was deleted.

## What is there

- **The contract** (`packages/contract`): exact time, places in frames, how a thing says where and when it is, and how it draws itself.
- **The engine** (`packages/engine`): a renderer of our own on WebGPU, with the ink look. It draws solid models, gas, strokes, points of light and the ground of a globe from measured maps. Near the ground it keeps what it has drawn as flat pictures.
- **The build** (`tools/build`): it reads whole models and writes only the sides that can be seen from one angle. The angle is set in `build.json`. The models are never changed.
- **The data side** (`packages/data`): sets of data and large measured maps, cut into tiles.

It can be seen on three pages of [the preview](https://context-space-git-claude-project-f5d5f5-human-knowledge-project.vercel.app/bench/):

- [`/bench/`](https://context-space-git-claude-project-f5d5f5-human-knowledge-project.vercel.app/bench/) is the temple of Poseidon at Sounion, from one angle, at any date.
- [`/birth/moon/`](https://context-space-git-claude-project-f5d5f5-human-knowledge-project.vercel.app/birth/moon/) is the young Moon, on the engine's ground.
- [`/birth/whole/`](https://context-space-git-claude-project-f5d5f5-human-knowledge-project.vercel.app/birth/whole/) is the birth of the Solar System, from one view and one date.

They need a browser with WebGPU, such as Chrome. Safari has it only from macOS 26 on.

## What was measured

All of it on one computer, a MacBook Pro with an M4 Pro chip. Nothing was measured on a slower computer or on Windows. Each number is how long the graphics chip took for a whole picture, in milliseconds: the usual one, the one that 95 of 100 stay under, and the worst.

**The temple**, 2400 by 1500 pixels, build `1c91b14`. On the left it is drawn anew in every picture, and on the right flat pictures are kept.

| | drawn anew | kept as flat pictures |
| --- | --- | --- |
| The hour runs | 4.5, 4.7, 5.1 | 1.8, 2.0, 2.1 |
| Moving sideways | 2.8, 4.5, 4.7 | 4.9, 5.3, 5.4 |
| Coming closer | 4.3, 9.8, 10.0 | 4.9, 6.2, 9.2 |
| Going farther | 4.5, 9.8, 10.2 | 4.9, 5.8, 7.7 |
| Two years a second | 4.3, 4.5, 5.0 | 3.9, 5.6, 7.5 |
| A century a second | 4.5, 4.8, 4.9 | 3.9, 6.2, 7.9 |

The model of the temple has 765,412 faces. Without what is finer than 2 cm there are 342,972, and 126,884 of those can be seen from the one angle. That is about 1 in 6 of all. The flat pictures take 400 MB of graphics memory.

**The young Moon**, 2286 by 1788 pixels.

| | | build |
| --- | --- | --- |
| Standing still | 6.0, 7.1, 7.3 | `09c2e04e` |
| Turning | 7.0, 7.2, 12.4 | `09c2e04e` |
| 180 million years a second | 5.1, 7.1, 7.1 | `b2236092` |
| Coming closer | 10.0, 12.5, 14.2 | `b2236092` |

It takes 104 MB of graphics memory.

## What is not done

- The ground of a globe does not lie on the page near the ground yet. So there is no way from the whole Earth down to a place, and the change from one to the other was never tested.
- Nobody can move freely through all places and dates yet. Each page shows its own part.
- Things are not loaded by what a view needs and what it costs.
- No other angle was tried. Changing it in `build.json` and building again should be enough, but nobody has checked.
- The build has no tests. All other tests pass. Those that draw take a minute or two, and they run out of time when they all run at once on a small computer.
- `docs/architecture.md` and `docs/decisions/0001` still tell the first design. 0001 says that every large browser has WebGPU, and that is wrong.

## Faults that are known

- On the whole Moon many craters look like laughing faces. The lines are lifted by five times the height of the ground, and in a steep crater they close into loops.
- A smooth ball shows sharp edges between its five shades.
- The rims of craters have corners when they are seen from close by.

## What it taught

- Taking the hidden sides away halves what has to be sent, from 20.5 to 10.8 MB for the temple. It hardly makes drawing faster: 9.8 instead of 10.0 milliseconds from close by.
- Flat pictures are worth it while the view stands still. While it moves they save little, because new ones have to be drawn.
- On this chip the steps of a picture run at the same time. Only the time of the whole picture says what it costs.
- Ground that lies at a slant to the light has to ask for its shade farther out, or it shades itself.
- The largest cells of a globe cannot be told by a cubic. On the Moon it is off by 43 km on the first level, and by 610 m on the third.
- When a place is made anew between two dates, it has to change on its own day. Then no date jumps.
