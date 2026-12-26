# The open world

What we learned from building one flight, from the map of the Solar System down to the ground of the early Earth. The model is at `/open/` and its code is in `apps/open`. It is made to be reacted to and thrown away. The physical world is one world. The world of the mind is another, and nothing here assumes there is only one.

## Universe Simulator

We looked at [universesimulator.org](https://universesimulator.org) on 26 December 2026, by running it and by searching the names and words in the code it sends to the browser.

| Question | What we found |
| --- | --- |
| How it draws | WebGL2 and three.js, in 183 script files. It does not use WebGPU |
| How it covers every scale | Places are measured from the eye, and depth is stored by powers of ten |
| What moves | Planets and moons follow known orbits. We found little sign of bodies pulling on each other |
| What it does well | Real star and planet lists, a flight without cuts, walking on other planets, a clear reading of height and scale |
| What it leaves out | You cannot land on the Earth. Time runs near today, so nothing forms, cools, lives or ends |
| Its licence | **None is given.** The page says "© 2026 By Zachary Golinger" and there is no licence file. Some of its pictures have licences of their own |

With no licence, its code cannot be reused without the author's permission. We used none of it. The two ideas in the second row are common practice in games and belong to nobody.

## What makes it possible

| Problem | What works | How we know |
| --- | --- | --- |
| A number on the graphics chip has about seven figures, and the way from Neptune's orbit to a stone needs more than twelve | Places are kept in long numbers and measured from the eye just before they are drawn. Each piece of ground is measured from its own middle | A test finds less than a millimetre of error on the ground |
| Detail at every distance | The ground is a cube blown up into a sphere, and each face is cut in four again and again near the eye. The smallest piece is about twenty metres along its side. A piece changes shape into its parent before they swap, so nothing pops | A test compares the two, point for point |
| The same rock and lava at every size | One small block of pattern is read at three sizes at once. It repeats, so no large number is ever needed | Seen in the flight |
| Travel through empty space | The eye covers the same number of powers of ten in each second, and the distances stay true once the map's picture has opened out | Seen in the flight |
| Things too small to see | They are never drawn smaller than a dot, and the Earth has a ring round it. The page says so | Seen in the flight |

One journey can go from outside the Solar System to standing height, which is thirteen powers of ten. The same method reaches the whole universe, because each step is measured from what is near. Smaller than a grain of sand it needs a new middle to measure from, such as a cell, and that has not been tried.

## What is simulated, what follows data, and what is staged

| Simulated as you watch | Follows our data | Staged |
| --- | --- | --- |
| The crust on the lava near you. It freezes by Stefan's law, and is torn and piled up as the lava turns over | The date of each phase, how much is molten, when the rain and the sea come | The shape of the land. No rock is left from then |
| Whatever flies: stones, splashes, lava from the volcanoes | How far away the Moon is, and the length of the day | The clear air. It was probably too thick with steam to see through |
| The Moon's path and the turning sky, from the pull of the Earth and the length of the day | The continents on the way down | Speeds. The sky runs ten times too fast, and the crust freezes sixty times too fast |

A whole Earth cannot be simulated from its atoms upward, on any computer. What can be done is a layered Earth: data says what is true at a place and date, a simple rule fills in between, and a real simulation runs only in the few hundred metres round the reader. Each layer reads the ones below it. In this model the crust reads how molten the Earth is, and the sea takes the place of the lava at the same level.

## For the laws

- **O9, one shared state.** The map and the open world can share a date and a subject. In this model they have two renderers, because the map stretches space and the open world has a real camera. One renderer could do both if the engine keeps the drawing of a surface apart from the camera.
- **O10, full simulation only near the reader.** It works. The crust is worked out on a square 460 metres wide, and beyond it a pattern stands in.
- **O11, true sizes.** It holds from the moment the planets have moved out. Before that the picture is the map's.
- **C9, drawn or realistic.** The drawn line carries over to a ground you can stand on, on paper and on the blackboard. No realistic version was made to compare with.
- **Time needs more than one speed.** The date, the sky and the things that fly each need a speed of their own. A single clock that is hurried for one of them breaks the others.
- **Controls.** One finger looks round, a hold walks, a tap acts, a pinch goes through scale, and a line at the foot goes through time. These have not been tried by hand on a phone.
