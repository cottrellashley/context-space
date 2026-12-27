# What everything has to look like, and what an asset has to meet

This page has two halves. The first is the hand that draws the world. The second is what we ask of an asset, and how a model gets from somebody's computer into the block. The code is in [apps/look](../apps/look).

You can try the look with `npm run look`, and the page that is made from flat pictures with `npm run cape`.

## The hand that draws the world

The world is drawn. It does not try to pass for a photograph, because a picture that tries never quite gets there, and people feel it. The shapes, places and dates are exact. The way they are put on the page is ours.

**One hand, two pages.** By day it is ink and colour on paper. At night and in space it is bright lines on a dark page. The two meet at dusk, and the dark places turn first.

### The rules of the hand

1. **Light comes first.** The light of the scene is worked out as it is in nature. It decides where the shade falls and what colours things have. Nobody paints light by hand.
2. **Colour is laid as a wash.** It goes down in a few flat steps with soft edges. Where the light is strongest the paper stays bare.
3. **Lines lie on the things.** They never lie on the screen. When the view moves, a line stays where it is on the stone.
4. **Lines run the way the thing runs.** Round a column, along a bed of rock, across the wind on water, round the globe from west to east.
5. **A line carries the light.** By day it is thicker where it is darker. On the dark page it is thicker where it is brighter.
6. **Lines keep their distance on the page.** When the view comes closer, new ones grow between the old ones. Their number never jumps.
7. **Only what moves in the world moves on the page.** Water runs to the shore, gusts run over the grass, clouds drift. Still stone stays still.
8. **What comes to be is lines first.** Then its colour runs in. This is how a wall goes up, a town grows and a species appears.

### The numbers

Lengths on the page are in 900ths of the height of the picture, so that the page is the same in every window. Colours are as on a screen, from 0 to 1.

| | Value |
| --- | --- |
| Paper | 0.972, 0.948, 0.892 |
| Ink | 0.070, 0.066, 0.135, with a little of the colour of the thing |
| Dark page | 0.032, 0.038, 0.070 |
| Light lines | 1.000, 0.930, 0.780, and cooler by moonlight |
| Thinnest line | 0.5 |
| Lines apart, on solid things | 4.3 to 6 |
| Steps of a wash | 5, and 6 on leaves |

They are kept in [drawn.wgsl](../apps/look/wgsl/drawn.wgsl). Strokes that follow a flow, such as gas, dust and molten rock, are the work of the Solar System pages and share this page and these lines.

### One angle near the ground

Near the ground everything is seen from one angle: a bird's-eye view, halfway between level and straight down. North is up everywhere on the Earth. The view moves and zooms, but it does not turn. So a building shows the same sides in every year and at every hour.

This is a setting of the universe, and no asset knows it. It is in [build.json](../build.json). The build takes each whole model and leaves out what that angle can never show. For another angle, or for full 3D on stronger computers, the setting changes, and the same models are built again.

## What an asset is

An asset is a folder in `content/assets`. It has a record, a model and the years of its parts.

| File | What it is |
| --- | --- |
| `asset.json` | What it is, where and when it was, how large, from which sources, and what is a guess |
| `*.glb` or `make.ts` | The model. Either a file from a 3D program, or rules that build it |
| `life.csv` | When each part came, when it went, and when it came back |

**A model has no lines, no light and no textures in it.** You give the shape, one plain colour for each part, and what it is made of. The look does the rest. So a simple model is enough, and all assets look as if one hand had drawn them.

**A model is whole.** It has all of its sides, also those that this universe does not show yet. The build cuts a copy down, and never the model itself. If nobody knows what a side looked like, model what is most likely and say that it is a guess.

**One model holds a whole life.** A house that was built, lost its roof and was rebuilt is one model. Its roof is there twice, as two parts with different years. Nothing is modelled again for each date.

## The rules for an asset

`npm run asset` checks all of these and says in plain words what is missing.

1. **It says what it is.** An id that is the name of its folder, a kind, a name, and one or two plain sentences.
2. **It says where and when.** A point, how much room it takes, the way it faces, and from when to when.
3. **It names its sources.** Each is in `content/sources.json`. A model that somebody else made needs a licence that lets us use it.
4. **It says what is known and what is a guess.** Every asset has both lists. If nothing is guessed, it says so. For something that was computed, the lists are what was `measured`, what was `computed` and what was `chosen`.
5. **It is true to size.** Its length, width and height come from a source, and the model agrees with them to 3 in 100.
6. **Every part has its years.** No part comes before the asset does, and none goes before it came.
7. **Its shapes are clean.** Faces look outwards. No textures. The name of each material says what it is made of: stone, mudbrick, wood, plaster, tile, metal, earth or cloth.
8. **It is no heavier than it has to be.** A thing the size of a house has at most a million triangles close by, 400,000 from some way off and 150,000 from far away. The coarser ones are made for you, and the outline has to stay the same.
9. **It is whole.** It is closed on all sides, so that one never looks into it from outside. Only what it stands on may be open. For its front, back, left, right, top and inside it says how sure we are: `measured`, `worked out`, `disputed` or `guess`. Left and right are those of somebody who stands in its front and looks out.
10. **Land, water and worlds bring numbers instead of a model.** A form in `content/forms` draws them. It is the one for their kind, unless they name another. They give the numbers that it asks for, each as it changed through time. Rules 1 to 4 hold for them too. The rest are for models.

One rule no program can check: **look at it.** Near and far, early and late, by day and by night. If you would not stop to look at it, it is not finished.

## From your computer into the block

1. **Model it** in metres, in any 3D program. Give each part that has years of its own a name, such as `roof 1` or `column 4`.
2. **Export it** as glTF Binary, which is a `.glb` file.
3. **See it.** Run `npm run look` and drop the file on the page, together with `life.csv` if you have it. It stands on the ground before you, drawn like everything else. Drag the line of years and watch it change.
4. **Make its folder** in `content/assets`, with `asset.json`. Copy [the temple](../content/assets/temple-of-poseidon/asset.json) and change it.
5. **Run `npm run asset`** until it says that your asset meets the standard.
6. **Open a pull request** with four pictures: near, far, early and late.

You never need to know how the engine works.

## How an asset changes through its life

`life.csv` has one line for each part. A star at the end stands for all parts whose names begin the same way. The first line that fits is the one that counts.

```csv
part,from,until,again,sure,note
column 4,444 BC,1825,1958,measured,Put up again
column*,444 BC,1500,,guess,Gone when the first travellers came
roof*,440 BC,600,,guess,
```

| Column | Meaning |
| --- | --- |
| `from` | The year it came |
| `until` | The year it went. Leave it out if it is still there |
| `again` | The year it was put back |
| `sure` | `measured`, `worked out`, `disputed` or `guess` |

Something that changes its shape and not only its parts, such as a coast or a wood, needs a form of its own. That is in [the contract](../packages/contract/README.md).

## Land and sea

[The land of Attica](../content/assets/land-of-attica/asset.json) is a list of numbers: how much of the ground was wood, scrub, olives and fields, from 6000 BC until today. Everything else follows. Each spot has a luck of its own that never changes, so when the woods grow, their edge creeps over the hill and nothing jumps. The corn is green in March and cut in June. To do the same for another land, copy the file and change the numbers. No code is needed.

[The sea](../content/assets/sea/asset.json) has one number, which is how high it stood. In the last ice age that was 134 metres lower, so the coast lay far out.

## The first one

The temple of Poseidon at Sounion is made this way. It has 4,354 parts, and each stone knows when it was set and when it fell. It is built by rules, because the rules take 30 kB and the finished model would take 19 MB.

Its weak places are known. Its ruins lie too neatly, the older temple under it is missing, and the headland looks the same in every century.

## What it may cost

The same Mac laptop drew the same place in two ways, at the same year and hour. The first is the solid page in `apps/look`, which draws the whole temple and every bush anew for each picture. The second is the flat page in `apps/cape`, which has all of it drawn beforehand from the one angle.

| Beside the temple | Solid | Flat |
| --- | --- | --- |
| Pixels in the picture | 2,400 by 1,500 | 3,200 by 2,000 |
| Time on the graphics chip for one picture | 24 ms | 1.5 ms, and never more than 2 |
| Pictures a second | 40 | 120, which is all that the screen can show |
| Memory on the graphics chip | 776 MB | 271 MB |
| Download for the first view | 25 MB | 14 MB |

The flat page kept its 120 pictures a second while it moved, while it zoomed, and while the temple went up and fell.

This is the measure for everything near the ground. **A place may take 2 ms for one picture on such a laptop, and no more than 15 MB before it can be seen.**

Smoothness comes first. When there is not time for everything, the detail gives way.
