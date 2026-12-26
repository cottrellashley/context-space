# Making an asset

An asset is one thing that can be drawn anywhere on the site: the Earth, a brain, a tangent vector. It is made once, it has a
life of its own, and it is the same asset wherever it turns up.

The format itself is `packages/engine/src/asset/types.ts`, and every line of it is explained there. This page is the way in.

## A folder

```
packages/assets/src/earth/
  facts.ts       what it is, how it changes, what it is made of, and who says so
  draw.ts        how it looks at a moment
  hand.ts        what a reader can do to it, if anything
  index.ts       puts them together
  data/          larger data, fetched when it is needed
```

Shapes and ways of coming about that many drawings use are in `packages/assets/src/_shared/`: `marks.ts` and `coming.ts`.

`facts.ts` is loaded for every asset at once, so that the whole library is known before anything is drawn. It holds no
drawing and imports nothing but the engine. The rest is fetched the first time the asset is on a screen.

A new asset gets one line in `packages/assets/src/library.ts`.

## An example

A pendulum. It hangs from one arm, and as complexity grows it gets a second and becomes chaotic.

```ts
// facts.ts
import { facts, guess } from '@hkp/engine';

export const pendulum = facts({
  id: 'pendulum',
  name: 'a pendulum',
  say: 'A weight that swings from a fixed point.',
  realm: 'matter',
  place: {
    size: 1,
    complexity: 0.05,
    life: { from: 420 },
    source: guess('A metre long, and dated from when Galileo is said to have timed one.'),
  },
  values: { second: 0 },
  changes: {
    complexity: [
      { at: 0, id: 'one', say: 'One arm. It keeps time.', set: { second: 0 }, source: 'strogatz-2015' },
      { at: 1, id: 'two', say: 'Two arms. Nobody can say where it will be.', set: { second: 1 }, source: 'strogatz-2015' },
    ],
  },
});
```

```ts
// draw.ts
import { type Pen, TAU, type View } from '@hkp/engine';
import type { pendulum } from './facts.ts';

export function draw(pen: Pen, { now, seconds, presence }: View<typeof pendulum.values>): void {
  const angle = 0.5 * Math.cos(seconds * 3.1) * presence;
  const x = 0.7 * Math.sin(angle);
  const y = -0.45 + 0.7 * Math.cos(angle);
  pen.ink((to) => {
    to.moveTo(0, -0.45);
    to.lineTo(x, y);
  });
  pen.fill((to) => to.arc(x, y, 0.06, 0, TAU));
}
```

## Where it stands, and how it changes

The Space has three axes, and an asset uses each of them twice.

`place` says **where it stands**: its size in metres, its complexity from 0 to 1, and when it began and ended. An idea has no
size and says `null`. What has no beginning says `always`.

`changes` says **how it changes along each axis**:

| Along | `at` is | Example |
| --- | --- | --- |
| `time` | years ago | The Earth cools, floods, drifts, freezes and turns green |
| `scale` | its height on the screen in pixels | A drop of water shows that it is made of molecules |
| `complexity` | 0 to 1 | A pendulum gains a second arm |

A change is a list of **states**. A state is a moment, one plain sentence, the values it settles, and a source. Between two states
every value goes from one to the other in the way `between` says: `smooth`, `linear`, `log` for what crosses powers of ten, or
`turn` for an angle. A state names only what it settles. There is no way to write a jump.

The sentence is the caption, and it is what a reader who cannot see the picture is told. It is short and plain.

## The drawing

A drawing is one unit tall with its middle at `0, 0`. x runs right and y runs down. If it reaches further, `bounds` says how far.

It is told everything in its `view`, and may use nothing else: no clock, no chance, no page. For numbers that look random, use
`seeded`. The same view has to give the same picture, always.

| In the view | What to do with it |
| --- | --- |
| `now` | Every value at this moment. |
| `presence` | How much of it there is yet, from 0 to 1. Let it come about in a way of its own: a tree branches, a city goes up house by house. Do not fade it. The engine lays the colour on after the ink. |
| `px` | Its height on the screen. Leave out what would be a smudge when it is small, and say more when it is large. |
| `open` | How far it has opened to show its parts. Make room for them. |
| `seconds` | For what moves by itself. Set `rate` to the pictures a second that it needs, and no more. It can be a function of `px`. |
| `hand` | What the reader has done to it. |
| `data` | Larger data. Each is `undefined` until it has arrived, and the drawing manages without. |

Ask the pen for marks and not for pixels: `ink` for a line, `wash` for flat colour, `clear` for bare paper, `hatch` and `dots` for
tone, `letters` for type. Ask for colours by what they are for, such as `sea` or `maths`, and the drawing works on paper and on the
blackboard. A weight of 1 is the usual contour and 0.5 a fine line.

The hand is an engraver's: a contour, a flat wash a little out of register, and tone made of lines and dots. No shading that
fades, no gloss, no glow.

## Parts

A part is another asset, and does not know that it is one.

```ts
parts: [
  { id: 'moon', asset: 'moon', is: 'inside', at: ({ ago }) => orbit(ago), loose: true },
]
```

`made-of` is for what the whole could not be there without. `inside` is for what is only found there. `loose` says that the
drawing does not keep to true sizes, as when the Moon is brought close enough to be seen beside the Earth. `behind` puts it
behind the whole, always or at some moments.

## The hand

What a reader has done is one plain value. It changes by a gesture, and by the passing of time in steps of 1/120 of a second,
and in no other way. So it can be saved, checked by a lesson, and played again.

```ts
export const hand: Hand<Values, { angle: number; speed: number }> = {
  hint: 'Drag the weight.',
  start: { angle: 0.5, speed: 0 },
  on: (state, gesture) => (gesture.kind === 'drag' ? { angle: Math.atan2(gesture.x, gesture.y + 0.45), speed: 0 } : state),
  step: (state) => swing(state, STEP),
};
```

With `runs: true` it goes on by itself from the start, as a pendulum does that has been left swinging. It waits while it is
off the screen, and it does not run for a reader who has asked for less motion.

## Sources

Every place and every state names a source from `packages/assets/src/sources.ts`, or says `guess('why it is drawn this way')`.
When a source has only part of it, give a list of both:
`['wilde-2001', guess('The size is that of a stone you could pick up.')]`. A page can print the credits of whatever is on it,
and it can say which parts are guesses. Nothing is made up without saying so.

Look a source up before you name it. A source that does not say what it is said to say is worse than an honest guess.

## Larger data

Data that is more than a few lines goes in `data/` as JSON, and is fetched when a drawing first looks at it. A script in `tools/`
makes the file from what was published, so that it can be made again.

Every file starts with `"format"`, `"time"` and `"sources"`. `time` is `"ago"` for years before 2026, or `"year"` for calendar years as
astronomers count them, where 1 BC is 0. Wherever there is a `from` and a `to`, `from` is the older.

Outlines are flat lists of whole numbers. The first two are a longitude and a latitude, and every two after that are the difference
from the point before. Multiply by `step` for degrees. Outer edges run counterclockwise and holes clockwise.

| Format | What it holds |
| --- | --- |
| `plates@1` | Pieces of land that ride on plates. `plates: [{ id, name, at: [ago…], turn: [[x, y, z, w]…] }]`, where `turn` carries a piece from where it is today to where it was. `shapes: [{ plate, kind: "coast" \| "continent" \| "craton", from, to, ring }]`. |
| `curves@1` | Amounts through time. `curves: { oxygen: { unit, between, keys: [[at, value, source, "measured" \| "modelled" \| "guess"]…] } }`. |
| `borders@1` | An index: `periods: [{ from, to, file }]` and `polities: [{ id, name, region, from, to }]`. Each period is a file of `spans: [{ polity, from, to, rings }]`. A span is repeated in every period that it touches. |
| `reach@1` | How far each state reached. `reach: { rome: [year, km2, year, km2…] }`. |
| `moments@1` | What happened. `moments: [{ id, name, at, until, say, look?, dispute?, source, rivals?, sure, after? }]`. `say` is for the reader and `look` for whoever draws it. `rivals` are the sources of the dispute. `after: { begin, end, unit }` counts from the collision that made the Moon. |
| `basins@1` | Great craters. `basins: [{ name, at, range: [oldest, youngest], lon, lat, km, source, place, sure }]`. |
| `ways@1` | How people lived. `at` is a list of years, and each region has a string for `foraging`, `herding`, `shifting` fields, `farming` in fields that stay, and `cities`. The first letter of a string is for the first year. `levels` gives the share of the land that 0 to 3 stand for. For cities 0 is none, 1 is disputed and 2 is some. `rings` name shared `lines`, as in the files of `borders@1`. |

## The rules

`npm test` checks every asset in the library. The first four are the rules of the space.

1. **Nothing is larger than what it sits in**, or older than what it is made of.
2. **Nothing jumps.** Every asset is drawn all along its life, and wherever two neighbouring pictures differ the gap is halved
   until the difference has gone. If it does not go, that is a jump, and the test says at which moment.
3. **Every change names its source**, or says that it is a guess and why.
4. **An asset does not know where it is.** It imports the engine and its own folder.
5. The same view gives the same picture, twice, and whatever was drawn before it.
6. Its drawing stays within its `bounds`.

## Before it is done

- `npm run workbench`, and look at it at 24, 80, 300 and 1000 pixels, on both surfaces, through its whole life and back.
- Hold it at a moment between two states. It should look like something, and not like a mistake.
- `npm run sheet earth` makes a picture of it at every state, for the pull request.
