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

**Page.** How the ground is seen from close by. In space a thing can be turned. Near the ground there is one angle for the whole Earth, with north up, looking down halfway between level and straight down. So only the side that can be seen is ever made. The plan of the page is the usual map of the web, and what is high stands further up on it. The angle is said in [page.ts](src/page.ts) and nowhere else.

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

## The rules

1. **What is drawn follows from the event alone.** Nothing is kept from the picture before. Any date can be opened at once, and it looks the same whichever way a person came.
2. **What is too quick to be seen is shown as it is on average.** `now.covers` says from when to when one picture shows, and `now.shutter` how many years that is. What was there for a tenth of that time is a tenth as strong, so nothing is too short to be met.
3. **What has a true place is shown there, at any pace.** `swept` gives the angle of whatever goes round, and how much of a round this picture covers. A planet that goes round many times in one picture is a ring. It never seems to go at a speed that it did not have.
4. **Only texture has a time of its own.** Waves, flames and swirl go by `now.beat`. It comes from the date and not from a clock on the wall. When years go by in a second, one beat stands for many seconds.
5. **A form works in its own space.** Its middle is the place of the thing, and 1 is its radius or a metre. The engine keeps the true places in 64-bit and gives the form an eye in that space.
6. **Light is true and linear.** What white chalk sends back in full sunlight at the distance of the Earth is 1, and glow is told in the same measure. No form sets exposure or tone.
7. **Content imports the contract and nothing else.** A test holds this line.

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
