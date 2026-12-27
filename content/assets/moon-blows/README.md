# The blows that marked the Moon

Every crater of the young Moon that was wider than 20 km, from 4,350 to 3,050 million years ago, and the plains of lava that came after. [asset.json](asset.json) says where it is known from, what is disputed and what was chosen. The form [moon-blows](../../forms/moon-blows/moon-blows.ts) draws it.

## What there is

| File | What it holds |
| --- | --- |
| `blows.bin` | Each blow, the oldest first: where, how wide, when, and of which kind |
| `rims.bin` | The rims of the craters, cut into strokes for the pen |
| `places.bin` | Nine places along each stroke: how high the rim stands there, and which later blow broke it |
| [content/fields/moon-…](../../fields) | What the ground was like at 12 dates |

There are three maps for each date. `height` is how high the ground was. `since` is how long before that date it was made anew. `lava` is how much of it lava had covered.

Twelve dates are enough for 16,437 blows because of `since`. Between two dates, each place shows the old ground until the day on which it was made anew, and the new ground from then on. So every crater appears on its own day. Only where a small blow follows a larger one between the same two dates, its hole is there as early as the larger one. Its rim still comes on its own day.

## To compute it again

```sh
cd bake
python3 craters.py /tmp/blows
g++ -std=c++20 -O3 -march=native -ffast-math -fopenmp -o /tmp/ground ground.cpp
DATES="4.35 4.31 4.27 4.24 4.215 4.19 4.14 4.05 3.90 3.70 3.40 3.05"
OUT=../../../../.cache/fields/made/moon-blows
mkdir -p $OUT && /tmp/ground /tmp/blows.f32 5760 $OUT $DATES
mv $OUT/*.bin ..
python3 fields.py "5.5 km" 5760 $DATES
cd ../../../.. && npm run fields -- build
```

It takes about two minutes, and nearly all of that is the last line.

## How far to trust it

The 37 great basins and the 27 plains of lava lie where they are on the Moon. The other 16,373 craters are placed by chance: there are as many of them at each date as there should be, and as many of each width. None of them is a real one.
