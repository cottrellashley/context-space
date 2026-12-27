# The contract

These are the words that everything in the block universe shares. The engine, the data, the assets and the forms all speak them, and none of them needs to know how the others work. The contract has no dependencies and changes seldom.

It answers three questions.

| Question | Answer | File |
| --- | --- | --- |
| Where is a view? | At an **event**: a frame, a point, a scale and a moment | [event.ts](src/event.ts) |
| Which part of the block does a thing take up? | A **region**: a place, a range of scales and a span of time | [region.ts](src/region.ts) |
| How does a thing draw itself at an event? | By a **form**: the numbers it needs, and functions in WGSL that answer simple questions | [form.ts](src/form.ts), [shared.wgsl](wgsl/shared.wgsl) |

## The words

**Moment.** A whole day, counted from 1 January 2000, and the seconds into it. So a second is as exact at the birth of the Earth as it is today. People write `1754`, `"1754-07-10"`, `"44 BC"`, `"4568 Ma"` or `"Bang + 380 kyr"`, and `"-0043-03-15 Julian"` when a source has the older calendar. `yearOf` gives the decimal year, to show and to sort by. Never go on from it: `later` and `secondsLater` do that, and `between` says how far two moments are apart.

**Frame.** A place that other places are told in, such as the Milky Way, the Earth, or a plate of its crust. Each sits in a larger one and moves in it. A street keeps the same numbers while the Earth goes round the Sun.

**Point.** On a globe, longitude, latitude and metres above the ground. In space, x, y and z in metres.

**Page.** How the ground is seen from close by. In space a thing can be turned. Near the ground there is one angle for the whole Earth, so a browser needs only the side that it shows. The plan of the page is the usual map of the web, and what is high is seen farther away on it. See [page.ts](src/page.ts).

**Build.** How a universe is made from what people have given. The angle near the ground, and how much is made beforehand, are set in [build.json](../../build.json) and nowhere else. See [build.ts](src/build.ts).

**Across.** The scale of a view, in metres. A ball that many metres across fits the shorter side of the picture. It goes from the Planck length to the whole universe.

**Record.** Anything in the block: what it is, its regions, its sources, and how sure it is. It says nothing about how it looks.

**Tile.** Up to 1,024 entries that lie close together in place, scale and time, ready for the graphics chip. This is how large sets of data travel.

**Form.** How a kind of thing looks. One form can serve a million records, and one record can have a form of its own.

## What every shader can use

| File | What is in it |
| --- | --- |
| [shared.wgsl](wgsl/shared.wgsl) | What the engine tells a form (`now`, `eye`, `lamp`, `state`, `entry`), and what a form gives back |
| [noise.wgsl](wgsl/noise.wgsl) | Bumps, ridges, cells and swirl that are the same every time, and leave out what is finer than a pixel |
| [light.wgsl](wgsl/light.wgsl) | The light of hot things, of dust and of smooth faces, and rays through balls and boxes |
| [time.wgsl](wgsl/time.wgsl) | Swirl and waves that can be watched at any pace |

## What a form can draw

A form has one or more parts. Each asks for a function or two.

| Part | It answers | For |
| --- | --- | --- |
| `solid`, `crowd` | `place`: where a corner goes. `surface`: what a spot is made of | A rock, a temple, ten thousand houses |
| `ground` | `height`: how high it is here. `ground`: what it is made of | The face of a globe |
| `layer` | `layer`: what lies on the ground here | A border, a field of numbers |
| `air` | `air_sun`, `air_sky`, `air_between`: what the air does to light | The air round a globe |
| `volume` | `medium`: what a short stretch takes from the light, and what it adds. `stride`: how far to go in one step | Gas, dust, cloud, fire |
| `strokes` | `path`: where a bit of stuff is, so many years from now. `stay`: how long to follow it | Gas that goes round a star, smoke, currents |
| `lines` | `line`: a spot along a fine line | Orbits, ways |
| `sparks` | `spark`: a point of light | Stars, embers |
| `sky` | `sky`: what lies behind everything | The night sky |

**Gas and dust.** `medium` is asked for a stretch of a line of sight, and answers with two colours: how much is taken from the light for each 1 of space, and how much is sent to the eye. The engine adds up everything that lies in one place before it goes on to the next. So gas may lie inside dust, and a star inside both, and each hides what is behind it by as much as it should.

**Ink.** The picture is drawn with a pen. A form says only what a pen needs to know, and all of it can be left out.

- `made`: how far a thing has come to be. It is lines first, and its colour comes after.
- `rule`: along what the lines run. It is a number in metres, and a line runs along all spots where that number is the same. If nothing is said it is the height, as on a map. The beds of a rock, the grain of wood or the way the wind blows can say it better.
- `hand`: which way of drawing suits it: `STONE`, `LEAVES`, `WATER`, `GAS` or `BARE`.

How thick a line is, how far apart they lie, and what colour the paper has, is the same for all of Omnia. No form sets it.

## The rules

1. **What is drawn follows from the event alone.** Nothing is kept from the picture before. Any date can be opened at once, and it looks the same whichever way a person came.
2. **What is too quick to be seen is shown as it is on average.** `now.covers` says from when to when one picture shows, and `now.shutter` how many years that is. What was there for a tenth of that time is a tenth as strong in the picture, so nothing is too short to be met. The engine mixes it in when it is drawn. Never thin out a gas or a colour for it, because half as much dust hides far more than half as much.
3. **What has a true place is shown there, at any pace.** `swept` gives the angle of whatever goes round, and how much of a round this picture covers. A planet that goes round many times in one picture is a ring. It never seems to go at a speed that it did not have.
4. **Only texture has a time of its own.** Waves, flames and swirl go by `now.beat`. It comes from the date and not from a clock on the wall. When years go by in a second, one beat stands for many seconds.
5. **A form works in its own space.** Its middle is the place of the thing, and 1 is its radius or a metre. The engine keeps the true places in 64-bit and gives the form an eye in that space.
6. **Light is true and linear.** What white chalk sends back in full sunlight at the distance of the Earth is 1, and glow is told in the same measure. No form sets exposure or tone.
7. **What people give is whole, and is kept whole.** A model has all its sides, and a table all its rows. The build leaves out what this universe cannot show. What it makes can be thrown away and made again, for another angle or for stronger computers. No model says from where it will be seen.
8. **Content imports the contract and nothing else.** A test holds this line.

## A form, whole

```ts
import { form } from '@hkp/contract';
import shader from './ember.wgsl?raw';

export default form({
  id: 'ember',
  about: 'A ball of molten rock that cools and goes dark.',
  draws: ['ember'],
  asks: { warmth: { about: 'How hot its face is', unit: 'K' } },
  parts: [{ draw: 'solid', shape: { ball: 64 }, shader }],
});
```

```wgsl
fn place(v: Vertex) -> vec3f {
  return v.at;
}

fn surface(at: Point) -> Surface {
  let crust = smoothstep(-0.1, 0.1, fbm(at.at * 6.0, at.pixel * 6.0));
  var s = plain(vec3f(0.03), at.normal);
  s.glow = blackbody(state.warmth) * (1.0 - crust);
  return s;
}
```

```json
{
  "id": "trial/ember",
  "kind": "ember",
  "name": "An ember",
  "regions": [
    {
      "role": "at",
      "region": {
        "in": "solar-system",
        "place": { "at": [0, 0, 0], "radius": "3000 km" },
        "scale": ["100 km", "1 au"],
        "time": ["4560 Ma", "4500 Ma"]
      }
    }
  ],
  "numbers": { "warmth": { "keys": [["4560 Ma", 2400], ["4500 Ma", 700]] } },
  "sources": ["an example"],
  "sure": "guess"
}
```

That is all of it. The place, the zoom, the light, the loading and the way there are the engine's work.
