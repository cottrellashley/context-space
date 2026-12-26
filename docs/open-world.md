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

## The second model: one universe to move through

`apps/universe`, served at `/universe/`. It opens on the Earth with time running. There is one eye and one clock, and
everything is reached by them: the other galaxies, the Milky Way, the black hole in the middle of it, the young Sun and its
planets, and the Earth. A small map shows what can be chosen, by type, and moves the same eye.

**The eye** looks at one place from some way off. A drag turns it and a pinch changes how far off it is. A journey only
changes those numbers, so there is no cut anywhere, and the same code goes to the Earth and to the black hole. Each place is
measured from the one that carries it, and only what two places do not share is added up. Ten metres on the Moon and the
width of the galaxy can stand in the same sum.

**The clock** has one rule, in `pace.ts`. Whatever is in view asks for a speed at which its own changes can be seen.

- Continents ask for the speed at which a plate, going five centimetres a year, crosses the page.
- Nations ask for about five beginnings or endings a second in the part of the world in view.
- Planets and stars ask for a share of the time they take to go round at the distance being looked at. This gives years among
  the planets and minutes beside the black hole, with the mass as the only difference.

The slowest wish wins. Outside its own stretch of time a wish grows with the distance to it, so the clock slows down before it
gets there. This is what settles the whole Earth being in view for both continents and nations: the date decides, because
before 12,000 years ago there are no nations to ask. The lens can take a wish away. The line of time is that speed added up,
so one centimetre is always the same number of seconds of watching.

**What is what**

| Seen | From |
| --- | --- |
| Continents, coasts, ice, plants, borders, farming | Data |
| Paths of the stars round the black hole, planets, bent light | Worked out from measured numbers |
| Where each galaxy and each star of the Milky Way is, clouds, jets, the pattern in the gas | Made up to look right |

**Not yet right**: plates have no mountains or sea bed; days and nights are left out, because they pass too quickly to look at;
the gas round the black hole is drawn thinner than it is; and nothing here has been timed on a real phone.

## One thing is held

The view is always centred on one of a few things: the universe, the Milky Way, the black hole in it, five stars, the Solar
System, the Earth and the Moon. Everything else is scenery. The reader turns it, zooms, and moves time.

**Where to stand** is a function of the thing and the date (`standing` in `main.ts`, `stand` in `stars.ts`). When the thing is
not there yet it gives the smallest thing it was part of where something can be seen to change. Holding the Earth from the
Big Bang therefore goes through the web of galaxies, the Milky Way, the cloud, the ring of dust, the meeting that made the
Moon, the drifting lands and the nations, in about eight and a half minutes, with nothing staged but two moments: the
meeting itself, and how the clouds of burst stars are drawn. What the reader chose is kept in proportion to it, and **time
waits while the eye is still catching up**, so that nothing is over before it can be seen.

**A star is a row of data.** Its birth, widths, heats, cloud and stages, with their sources, come from `packages/chosen`.
`stars.ts` adds only how it is shown: how it ends, and where time has to slow so that a change can be seen. The four are real
stars on the same clock as everything else, so the future is a date like any other. The date of Betelgeuse's end is a guess and says so.

**The Moon, Mars, Venus and TRAPPIST-1 e** take their words and their pace from the same histories (`worlds.ts`). The Moon is
drawn in `moon.ts`: its basins open where and when `packages/assets` has them, and lava then fills the dark lands. Nothing that
is still to come to these four is drawn, so their time ends today.

**The black hole on the map is one that was a star**, Cygnus X-1. Its place holds a pair: the star that falls in, and the one
that stays beside it. How heavy, wide and far apart they are now comes from Miller-Jones and others (2021). How far apart they
were before, how the gas is bent and when the star fell in are ours. Rays of light are followed round the hole and end on the
other star, so it is seen drawn out along the edge. The giant one in the middle of the galaxy, Sagittarius A*, is a place of
its own, reached by its name in the galaxy.

**An explosion** can not be approached by the same rule as an age: it lasts a moment, so its stretch says how quickly time may
come in to it.

## One state, and everything else is an asset

`apps/universe/src/universe.ts` holds the state: what is held, how far off the eye is, the date and the lens. A thing
says where in that space it is found, with a `Fit`: held with what, from how near to how far off, from when until when,
and through which lens. What it leaves out does not matter. Names, the words at the head of the page and the states of
history all use this one form, and the ways into the world of the mind will too (`mind` on an asset, `doors` on the
universe). Nothing is placed on the page by hand.

To add something on the ground of a planet, add one entry to `apps/universe/src/things.json`. It then has a name that
comes and goes with the date, can be touched and gone to, and slows time down if its date is recent. Mars was added
this way: three old places and three landings. To add something new that can be held, give it a place in `places.ts`, a
line in `assets.ts` and its words in `tellings.ts`, and a look if it has a new one.

Two kinds of thing still bring their own rules, because there are thousands of them: the states and the records. They
come in as guests (`guest.ts`), and say with the same `Fit` when they should be asked.

Whatever stands beside the universe reads the state, is told of changes with `watch`, and says in `room` how much of
the page it covers, so that the held thing stays in the middle of what is left.

Not true to life: the small craters on Mars, and the changes on it over time, which were set by eye.

## Pages beside the universe

`packages/pages` draws the page. The universe gives it four things: `go`, `stand`, `back`, and `read`, which makes a
plain page from any record that nobody has written about yet (`plain.ts`). So everything in the records can be read
about. "Read about it" under the heading opens the page of whatever the reader is with: something they touched, somebody
they follow, or what is held. `reach(id)` in `main.ts` goes to anything by its name, and is what every link in a page
uses. The middle of the view moves over, so the page never covers what is held.
