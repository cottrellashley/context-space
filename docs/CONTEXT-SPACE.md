# Context Space: the model behind the picture

The page at `#studies` is one picture that fills the screen. The owner intends it to become the home page: a map
above the plates, wide enough to hold more than physics and mathematics. This note records what the picture means,
how it is built, which calls were taken without asking, and what is still open.

The idea is the owner's. Their own description is in `owner-brief-context-space.md`; read it before changing the
model. The sources of its form are named on the page: Roger Penrose's three worlds, and the cube of physical
theories on the constants c, G and ħ.

## The claim the picture makes

There are three worlds: the physical world, mind and mathematics. Each lives within a small part of the next: mind
within a small part of the physical world, the physical world within a small part of mathematics, mathematics
within a small part of mind. So the three form a loop with no bottom.

Where two worlds meet there is no border. Each runs through the other, and most of what people study lives in those
meshes: culture between the physical world and mind, proof between mind and mathematics, the laws (the owner's
word is frameworks) between mathematics and the physical world.

## One image for all of it

Everything follows from one picture, and nothing is drawn that does not belong to it:

**Every world is a globe, and is found inside a small part of the world before it.**

So the page itself is mathematics. In it is the globe of the physical world, in that is the globe of mind, and in
that is a globe of mathematics, which has a globe of the physical world in it, and so on without end. The owner asked
for exactly this, in comments on the picture before: that mathematics "LIVES WITHIN the Mind", and that "the
mathematics underlying the physical world is only a subset OF the whole of mathematics". Whatever is changed here,
those two things must stay plain at a glance, in every view and on a phone.

- **A rim** is where one world ends inside another, and each world's name is set round the inside of its rim like the
  legend on a coin. The name of the world it lies in is set round the outside.
- **The water at the foot of a globe** has the colour of the world outside, because it is the part of that world the
  globe takes in: the mesh. In the physical world it is the laws, "the part of mathematics matter obeys", and all the
  rest of mathematics is outside.
- **The mountain** in a globe is that world's own: twenty-four contour lines, each its skyline as it might have stood
  when it was lower, over a ramp from mist at the foot to dark at the summit. Matter's skyline is what is known: the
  most organised thing at each size, from the owner's axes of size and complexity. Mind's (a run of waves) and
  mathematics' (a bell) are placeholders.

There are three colours, one for each world (ink on paper, violet, teal), and they change places as you go round. The
yellow highlighter is the reader's own: the view, the path, the thing chosen.

**The forms outside.** Six forms of mathematics are adrift about the globe (three on a phone): the Hopf fibration, a
Möbius strip, the roots of E8, an icosahedron, a trefoil, a hypercube. They are there because most of mathematics lies
outside the laws. Each can be turned by hand, says what it is, and offers the page of the atlas that treats it. They
are `FORMS` in `model.py`; a page is offered only once it has been written, so the roots of E8 will gain theirs when
`root-systems` is.

## Coordinates

Every point has one coordinate that never changes: **(turn, across)**.

- **turn** is how far round the loop the point is. The whole part is the world: 0 the physical world, 1 mind,
  2 mathematics, and 3 is 0 again. The fraction is the height in that world: 0 is its ground, 0.75 its summit,
  and the last quarter (0.75 to 1) is the mesh that leads to the next world.
- **across** runs from 0 to 1. In the physical world it is size, on a logarithmic scale from 10⁻³⁵ m (the
  Planck length) to 10^26.6 m (the horizon). In mind and in mathematics it has no agreed meaning yet.

A point is a region, not a single thing, and carries as many names as it needs: "atoms", "an atom", "atomic
physics" are one point. There are twenty-four:

| Where | Points |
| --- | --- |
| Physical world | fields and particles, atoms, molecules, cells, brains, planets, galaxies |
| Culture (mesh) | instruments (an atomic clock), economics, history, poetry |
| Mind | cognition, consciousness, psychology |
| Proof (mesh) | proof |
| Mathematics | Geometry and topology |
| The laws (mesh) | the eight corners of the cube, below |

The coordinates are the ones the owner saw on 22 December 2026. The picture has been redrawn since; the points have
not moved. `tests/check_context_space.py` holds a copy of them and fails if one changes.

Two points are doors to the atlas. Geometry and topology opens plate VI, and field theory opens plates I to V and
VII. The numbers and names are read from the atlas's own data, so they cannot disagree with it.

A point also has a time, `since`: when it first exists, on the rule of time.

## Views

A view is a rule that turns coordinates into places on the page. The points do not change; the view moves them, and
paths and ties move with them. There are three, and the control is three words at the top.

**Chart.** The physical world laid out by size, and complexity climbs. The globe of mind rises from the summit, with
mathematics inside it, and has no rim toward the mountain, because there is no border there. The rule of time runs
from the Big Bang to today: a hot, even dust settles into the mountain, mind dawns over it, mathematics comes up in
mind, and a path reaches only what already exists.

**Regress.** The mountain opens, and mind is in the heart of it, mathematics in the heart of mind, matter in the heart
of mathematics. Pull a globe open to go in, or tap the one inside; push it closed, or tap outside it, to go back. The
world stood on is the ground of the other two, and the caption names the ontology that makes: matter, physicalism;
mind, idealism; mathematics, Platonism.

**Laws.** The water rises in the same globe and the cube opens. The reader switches on **c** for fast things, **ħ**
for small ones and **G** for heavy ones, and a lamp moves to the corner that is the framework for such things.

The views are also joined by hand. In the chart, drawing the globe of mind down into the mountain leads to the regress,
drawing the water up leads to the laws, and a drag sideways moves time. In the laws the water can be let down again,
and the cube can be spun.

The first time the page is opened it plays once, for eight seconds: there is only mathematics, then the globe opens in
it from a point, the mountain grows from the Big Bang to today, and the path is drawn. Any touch goes straight to
today. A reader who asks for reduced motion gets today at once.

## The cube of laws

The mesh between mathematics and the physical world is not flat. The laws have three directions of their own, and
each corner of the cube is a framework. Run an edge backward and you have a limit.

| Corner | Switched on |
| --- | --- |
| classical mechanics | none |
| quantum mechanics | ħ |
| special relativity (also classical electrodynamics) | c |
| field theory (also relativistic quantum mechanics, quantum electrodynamics) | c ħ |
| Newton's gravity | G |
| quantum mechanics in gravity | ħ G |
| general relativity | c G |
| quantum gravity | c ħ G. "No such theory has been found yet." |

The edge from quantum mechanics to classical mechanics lies along the shore, which is the axis of size: small things
on the left, as on the scale. This is the owner's point: the chart can offer the laws only size, so it holds one edge
of the cube. **c** comes toward the reader and **G** goes down, and those are directions the chart does not have.

All eight corners have turn 2.875 (the page shows 2.88). Across cannot place them, so their second coordinate is the
constants that are switched on.

## Paths

A path answers "what do you pass through to arrive at this thing?". It is one or more chains of point ids that end at
a goal, a name for each point as the path uses it, and ties to related points off the path, each with a sentence
saying what the link is.

| Path | Chains | Ties |
| --- | --- | --- |
| an electron | classical electrodynamics, quantum mechanics, relativistic quantum mechanics then quantum electrodynamics, an electron | field theory to Geometry and topology; particles to atoms |
| an atomic clock | quantum mechanics, a caesium atom, the clock; and special relativity, general relativity, the clock | general relativity to Geometry and topology |
| a brain | elementary particles, atomic physics, molecular chemistry, cellular biology, neural networks, cognition, consciousness, psychology | psychology to economics |

The examples are the owner's (sections 3 and 14 of their document). The same point takes a different name on
different paths: special relativity is "classical electrodynamics" on the electron's path.

With a path chosen, only the path, what it is tied to and the doors are shown. Tap the chosen path again to let go of
it, and every point is there with its name. A path that starts in the laws lifts the water a little in the other two
views, to give the cube its room.

## Time

The rule of time has ten stops. The early ones are counted from the Big Bang and the late ones back from today,
because a stretch from the middle of nowhere has no story of its own (the owner's point, and the one the home chart is
built on). Its stops are the ends of the nine stretches on the home chart. Between stops the date is read on a
logarithmic scale.

The Big Bang, a microsecond, three minutes, 380,000 years, a billion years; then 4.6 billion, 600 million, 300,000
and 10,000 years ago, and today.

## Where it is in the code

```
context-space/
  model.py       the points and their coordinates, the worlds, the paths, the constants, the rule of time. Data only.
  drawing.js     initStudies(root): draws the picture and moves it
  page.html      the words and the controls
  page.css       the styles, set inside the shadow root
  build.py       puts them together: ../src/studies.html and ../src/js/studies.js
  attic/         earlier drawings, not built: the fifteen studies (A to O); one-space/, boxes in boxes; landscape/, a
                 mountain under the sky of mind, which this one replaced
```

To add a point: add a `P(...)` line to `POINTS` in `model.py`. To add a path: add an entry to `PATHS`. Then
`npm run drawing && npm run build`, look at it at a phone width on both surfaces, and run
`python3 tests/check_context_space.py public`. The check holds its own copy of the coordinates and the paths, so tell
it about the new one.

The studies in `attic/` still import from the workspace they were written in and will not run as they stand. They are
there to be read.

## How the drawing works

Read `drawing.js` from the top; it is in the order below.

- **State.** `S = { T, m, d, p, q, c, h, G }`, all numbers, and everything in the picture is a function of them.
  `T` is where in the loop the reader stands (0 matter, 1 mind, 2 mathematics, 3 matter again, and on). `m` runs from
  the chart (0) to the regress (1). `d` is how far the water has risen, 1 in the laws. `p` is the rule of time in
  stops. `q` is how much of the path is drawn. `c`, `h` and `G` are the constants.
- **Movement.** Nothing jumps. A control sets `goal`; `aim` moves toward `goal`; `S` follows `aim` on a critically
  damped spring. That starts and stops gently, never overshoots, and can be given a new goal at any moment, so a
  reader can interrupt anything. A drag holds one of the numbers itself, and lets go of it with the speed it had.
- **Worlds** (`worlds`). World `j` of the loop has relative depth `r = j − T` and its globe the radius `G σʳ` with
  `σ = 0.4`, all about one centre. Going in is a continuous change of `T`, and three worlds in, the picture is
  exactly the one it began as. In the chart the next two globes stand elsewhere (`L.moon`, `L.sun`); `m` runs
  between the two arrangements, and the check holds every globe inside the one before it all the way.
- **The opening in a mountain** (`part`). A round hole opens and everything about it moves straight outward to make
  room, the near parts most: `ρ → ρ + r·exp(−ρ/l)`. No line crosses another, and the points keep their order. `within`
  is the way back.
- **Places** (`place`, `between`, `corner`). A point's place in a world, from its coordinate. Of its copies round the
  loop only the one nearest the reader is marked (`copy`).
- **Two canvases.** `back` holds the globes, the mountains, the cube and the path, and is drawn only when one of the
  numbers has changed. `front` holds what never keeps still and is drawn on every frame (`play`): the lines of the
  world outside, which stream round the globe, the forms, the water, the light that runs along a path, the dust. With
  reduced motion there is no `front`; the lines and the forms are drawn on `back` and stay as they are.
- **Knocks** (`knock`, `jolt`). A touch, the Big Bang and the lamp arriving at a corner each send a ring outward
  that shifts whatever it passes, lines and marks alike, and sets the forms turning.
- **Legends** (`engrave`). The names of the worlds are drawn on the canvas letter by letter round the rims, so they
  wait for the fonts and are measured in them.
- **Names and marks** are HTML over the canvases: each mark, and each form, is a button, so it can be reached with the
  keyboard and read aloud.
- **Names** (`arrange`). Placed once for each arrangement of the page, for where things will come to rest. Every name
  tries about thirty places, each has a cost (over another name, a mark, a legend, the path, a rim, an edge of the
  cube, dense ink, the edge of the page), and names that block each other are moved in pairs. A name with no room is
  left out and its mark kept.
- **Colour.** Nine tokens, `sx-mat-*`, `sx-mind-*` and `sx-math-*`, each world with a `sky`, a `high` (the summit) and a
  `line`. Mixed in OKLab, so that a ramp is even to the eye.

## Calls taken without asking

These were judgement calls. The owner has seen earlier results and not objected, but has not been asked about each.

- One number, turn, carries both world and height. The alternative is two separate numbers.
- Points on a path sit at their own coordinates, not on one upright through the thing.
- In the chart, the points of mind stand one above another over the summit rather than spread across its globe.
- Across in mind and in mathematics is a placeholder, and so are the five levels given to each (sensation to reason;
  logic to bundles) and their skylines.
- The examples placed in culture (economics, history, poetry, instruments) are placed by eye, and the dates given to
  them on the rule of time are rough.
- Field theory opens six plates and Geometry and topology one, with the atlas's own numbers. An earlier plan had all
  of field theory as one plate.

## Open

- **The home page.** The owner decides when this takes the place of the chart at `#map`.
- **One loop coordinate or two.** Whether world and complexity should be separate numbers. Asked; not answered.
- **Plates.** Seven are reachable through two points. They are not placed one by one, and new ones will need points.
- **Relations.** The owner's document lists kinds of relation (requires, extends, generalises, unifies, approximates,
  emerges from, and others). Ties carry a sentence but no kind.
- **More paths**, and what lies near a path but not on it.
