# Handover from the block core trial

27 December 2026. For whoever builds the engine next. The trial is over, and nothing more will be added to it.

| Where | What |
| --- | --- |
| [`experiments/engines`](../experiments/engines) | The source, the scripts that made the data, and the scripts that measured. Read it for its ideas and do not build on it. Its core, `src/world`, has 131 lines longer than 300 characters. It has no tests, and the checks of the repository leave it out |
| `public/block` | The page built from it, 36 MB with its data |
| [Note 11](decisions/0011-a-block-core-of-our-own-and-three-js-to-draw-it.md) | The engines compared. Its choice is withdrawn and its numbers stand |

**In short.** Holding the world as a block of space and time worked. How it looks did not. And the core never left the Earth: its view
goes from 12 metres to 26,000 kilometres, over two cities, New York from 1600 and Rome from 100 BC to AD 400.

## What was measured

Everything was measured on four processor cores that also did the drawing. The page's own time is a fair number. **How fast a real
graphics chip draws this was never measured.** The page has a button for it, and no result has come back.

| What | Result |
| --- | --- |
| Our engine in `apps/universe`, page time for a picture | 6 to 12 ms of the 16.7 there are |
| The same engine, a city the size of Rome at another date | Grown again in 9 to 35 s |
| The block core, dragging Rome through 500 years, 463,259 things | About 1 ms a picture, 8 at most, nothing rebuilt |
| The block core, flying between New York and Rome and through time | 0.5 ms a picture, 6.3 at most. Everything came in time, except one parcel at three times the speed |
| What it holds on the chip | 274 MB, set aside at the start, and at most 1.5 MB more sent with one picture |
| What a place weighs | New York from 1600 to 2030 is 19.7 MB in 812 parcels. Rome is 6 MB |
| Dragging with the hand | The spot under the pointer slips 0.2 m when 2.6 km are in view |

The flights were timed with the drawing switched off. They show that the data came in time and that the page never stalled. They show nothing
about the picture, and there the way is broken, as the next part but one says.

## What worked in the block core

1. **The event is the only state**: a time, a point, a scale, and how the eye is turned. Names, the line of time, loading and the camera all follow from it.
2. **Every thing carries the years it stood.** A date is one number on the chip, so any date is a lookup and time runs both ways.
3. **Parcels.** Things that are close in place, time and size lie together, up to 2,048 of them, so a view fetches only what it touches.
4. **A fixed room.** Memory and sending have a limit from the start. Under load only the fineness of the picture gives way.
5. **The coarse comes first.** Every form has four grades. A thing starts at about one pixel, so nothing jumps in.
6. **The way between two events** is the shortest one through place and scale (van Wijk and Nuij, 2003), with time as a third part. It runs only as fast as what lies ahead has arrived.
7. **The pace of time follows what is seen to change.** Each place knows how much of it changed in which year. Time runs so that a like share of the picture changes each second, and the line of time is drawn to the same measure.
8. **Adding by filling in one folder.** A recipe with a place, dates, a source, and a model file or a small program. The name, the card, the mark on the line of time and the way there follow from it. Eleven things came in like this. For one of them, a windmill, the engine first had to learn that something can turn. Nobody new to it has tried.
9. **What is made up gives way to what is known.** A record can say which ground it keeps clear and since when, and made-up houses there end on that date.

## What looks poor, and why

![New York today: many plain boxes in few colours](images/handover/new-york-today.jpg)

![A street today: flat walls, shadows in navy blue, no people or cars](images/handover/street-today.jpg)

![Sixty kilometres in view: a grey square lies round New York, and the sea in it is drawn as land](images/handover/middle-of-the-way.jpg)

![The whole Earth: smeared clouds and a grey smudge for the sun on the sea](images/handover/whole-earth.jpg)

- **It looks like toy blocks, because it is made of them.** There is not one texture in it. Walls and windows come from a formula and houses from a few lines of code. Only the Statue of Liberty is a modelled thing.
- **Chance stood in for design.** Twenty-two kinds of things, with random sizes and tints, make four hundred years of New York. Repeated hundreds of thousands of times, that reads as a pattern and not as a place.
- **Nothing lives in it.** No people, cars, doors, shops or trees along the streets.
- **The light is thin.** Shadows are navy blue, the sky is one gradient, the sea is one sheet with small waves, and there is no weather and no night.
- **The middle of the way is broken.** With 30 to 1,000 kilometres in view a square lies round New York. The colours from afar come from a satellite picture and the ones from near by from my own rules, and the two never matched. I saw it only when I looked again for this note.
- **The Earth from space is soft and false.** The picture has 10 km to a pixel, the clouds are noise, and it shows the Earth of today at every date.
- **Kerbs wobble**, because the map of the streets has pixels of 6 by 11 metres.
- **The history of single houses is made up.** Only the buildings that stand today are records.
- **The ink look was never finished.** Its strokes lie on the screen and not on the things, so they slide when the view moves.

## What I would do differently

1. **Finish one picture first.** Take one event to its final beauty, with modelled things, real materials and good light, on a computer with a graphics chip. Then measure that, and build the engine that it needs. I compared engines on plain boxes, which says nothing about what the final look costs.
2. **Let things be modelled and not coded.** The tool that takes in a model keeps its shape and plain colours and drops its textures. Programs are good at placing and varying. They should not be what a thing looks like.
3. **One ground for the whole Earth.** Tiles inside tiles, each with its span of time, and one recipe for its colour at every distance. Mine was up to five maps for a place, set by hand, with room for two places.
4. **The number of draws must not grow with the number of forms.** Mine makes one draw for each form, each grade and each range of shadow: 360 with one city near and 840 with two. A thing names its form in 8 bits, so there can be 256.
5. **One index for all data, and what is drawn apart from it.** I had two fixed kinds of row, for things and for buildings, with dates in 16 bits that reach 655 years. Deep time, people who move, borders and plain numbers fit neither. Place, time, scale, weight, tags and source belong in one index for everything.
6. **Join the scales at the start.** Space and the inside of things exist only in `apps/universe`, in scenes of their own. Begin with three events that lie far apart, such as the young Solar System, the Earth three billion years ago, and a street.
7. **Look at every scale after every change.** Keep a list of events that is photographed and compared by itself. The broken square would not have lasted a day.
8. **Get a graphics chip early.** Here it takes 8 to 45 seconds to open the page and get one picture of 1280 by 720, so I looked too seldom.

## Where each engine held me back

The whole core was built on Three.js. On PlayCanvas and Babylon.js I built only the crowd of Rome, without the ground, the air or the flights, so
what I say of them is thin.

**Three.js 0.188**

- Its public way to change a part of a buffer needs a second copy of the whole buffer in the page, and there is none for a strip of a texture out of a worker's data. `chip.js` and `forms.js` reach inside it for both.
- Its shadows in several ranges come from an add-on that expects one set of things for all of them. Giving each range its own took layers set by hand.
- Its own trial of drawing by small clusters took 624 MB of memory for scripts and 4 to 9 ms a picture.
- Every release can break something, so the version has to be pinned.
- What helped: one shader language for the chip's sums and for its pictures, so the rule of where a thing stands is written once. Soft shade in corners, smooth edges and tone came ready made.

**PlayCanvas 2.25**

- To place things from a buffer I had to replace parts of its own shaders by name, tied to one version of them, and then write the same rule again for the chip's sums. The layout of every buffer is declared by hand.
- Its matrices are in single precision, so places on a whole Earth have to be measured from the eye before they reach it.
- What helped: the least page time, 0.9 to 1.3 ms against 1.4 to 1.8. Writing a part of a buffer is public. It seldom breaks.
- **Not looked at:** its editor, its textures and packed models, and its splats. They count for more now that things are to be modelled.

**Babylon.js 9.40** took 3.9 to 5.1 ms for the same crowd. It has a mode for large worlds, which I did not try.

## Data and models

| Source | Gave | Worth |
| --- | --- | --- |
| [NYC Open Data, gathered at Zenodo](https://zenodo.org/records/24217751), CC BY 4.0 | Outline, height, floor area and year of the buildings of Manhattan, and its streets | The best of all. 45,156 real buildings, each with its year |
| [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) | Heights of the land and the sea floor, everywhere | Good, and quick to fetch. How fine it really is differs: New York is good, Rome is much softer than its pixels, though its hills and river are plain to see |
| [Blue Marble, NASA](https://visibleearth.nasa.gov/collection/1484/blue-marble), from the package `basemap-data` on PyPI | The colours of the Earth | From space only. Too coarse from nearer, and wrong for any other age |
| [GSHHG](https://www.soest.hawaii.edu/pwessel/gshhg/), LGPL | Shores | Good from afar |
| [Angel and Lamson-Hall](https://marroninstitute.nyu.edu/uploads/content/Manhattan_Densities_High_Res,_1_January_2015.pdf) | How much of Manhattan was built on, by year | Good for the size of the town at a date. No terms are given |
| Wikipedia, one page for each landmark | Place, size and years | Quick, and enough for some dozens of landmarks. [Rome's are gathered](../experiments/engines/rome/facts.md) and not yet used |

Models, all from Zenodo and first published on Sketchfab, all CC BY 4.0. **None of the three has a texture.**

| Model | Worth |
| --- | --- |
| [Statue of Liberty, a scan](https://zenodo.org/records/10355435), Metron3D | Good, and in use |
| [Colosseum](https://zenodo.org/records/10357365), vladicom08 | 763,406 faces, with its outer ring whole. It is round and has to be stretched to 189 by 156 m |
| [Roman temple](https://zenodo.org/records/10289663), StarTrekGuy | 97,139 faces, simple |

I did not look for scans of materials. The sites that are known for them are not among the hosts that this environment may reach, so the owner would have to allow
them. The deep past, borders and ways of life are in [data.md](data.md) and [nature.md](nature.md), and the block core used none of them.

## Known faults in what may be used again

- **Water, clouds and ships** in the trial follow the clock on the wall, so the same date looks a little different on each visit.
- **`tools/add.mjs`** does not make forms again when only a colour in `stuff.mjs` has changed.
- **Safari and Firefox** were never tried, nor were a hundred random pairs of events.
- **`packages/nature` and `apps/universe`:** 58 of 1,652 towns lie in water. Some may be in the wrong place: Lucheng, Rangpur, Taluqan, Bhimavaram, Berwick, Wuxi, Thatta. Lakes lie under the ice of the ice age, and there is a straight edge in the land of 90 million years ago near 24 E, 31 N.
- **The values of physics** in `space.ts` and `pool.ts` of `apps/universe` were never checked against a source.
- The newest code of the old universe is on the branch `claude/project-thread-bd4166`, and not on this one.
