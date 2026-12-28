# The birth of the Solar System, all in one

This is a proof, and not part of the site. It draws five records of [content](../../../content) from one view and one date, with the engine: the disc of dust, the small worlds, the great impact, the young Earth and the young Moon.

```sh
npx vitest run tools/proofs/birth       # does the line of time run without a gap, and does nothing jump where two parts meet?
npx vite build tools/proofs/birth       # puts the page at /birth/whole/
```

The page and the tests read the maps of the Moon in `public/birth/moon-maps/`.

| File | What it does |
| --- | --- |
| [scene.ts](scene.ts) | Says what there is to draw, from the date, the view and the pace, and from nothing else |
| [line.ts](line.ts) | Where each date lies on the line, and where the eye is |
| [things.ts](things.ts) | The records, and how bright those are that glow |
| [says.ts](says.ts) | What the page says |

## What it showed

- **Each thing keeps its own space, and only the frames join them.** The view goes from 9 billion km across to 4,000 km, and the date from ten million years in a few seconds to a few hours. No thing knows of another.
- **What goes round too quickly has to be averaged, and so has its light.** When days fly by, the Moon would stand somewhere else in each picture, and its day and night would flicker. So the Earth is drawn where it is on average, and the light comes from the upper left, as on a printed map.
- **The eye can only go over to something that moves slowly.** To go to the Earth, time first slows down until a year is no longer over in a blink. To go round with the Moon, the eye waits until the Moon comes round to it.
- **Two parts meet well when both tell the same moment.** The great impact ends 14 hours after it began, with a ball as large as the Earth and one as large as the Moon, both as hot as rock vapour. The young Earth and the young Moon begin with just that.
- **How far the eye opens follows from what glows and how much of the view it fills.** Beside the Earth in its rock vapour, molten rock on the Moon looks dark red. When the vapour has gone, the same rock is bright.
