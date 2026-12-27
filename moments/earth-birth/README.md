# The birth of the Earth and the Moon

From the end of the gas, 5 million years after the first solids, to the first sea. It is the middle of the line of time at `/birth/journey.html`, on a computer with WebGPU.

| What | Where |
| --- | --- |
| Where it is known from, what is disputed, and what was computed or chosen | [record.json](record.json) |
| The paths of the small worlds | [growth.cpp](../../content/assets/small-worlds/bake/growth.cpp), packed for this page by [bake/pack_growth.py](bake/pack_growth.py) |
| The great impact | [impact.cpp](../../content/assets/great-impact/bake/impact.cpp), packed for this page by [bake/pack.py](bake/pack.py) |
| The line of time and the eye | [journey.js](../../public/birth/journey.js) |
| How each part is drawn | [growth.js](../../public/birth/growth.js), [impact.js](../../public/birth/impact.js), [globe.js](../../public/birth/globe.js) |

## To compute the states again

```sh
cd bake
g++ -O3 -march=native -ffast-math -fopenmp-simd -o growth ../../../content/assets/small-worlds/bake/growth.cpp
./growth 1 24 0.5 1.4 2.1 140 7 g1           # stop it once it is past 50 million years, after about 20 minutes
python3 pack_growth.py g1 ../../../public/birth/data/growth.json

g++ -O3 -march=native -ffast-math -fopenmp -o impact ../../../content/assets/great-impact/bake/impact.cpp
./impact 60000 0.133 45 1.0 16 b             # about an hour and a quarter on three cores
python3 pack.py b ../../../public/birth/data/impact 16
```

## How far to trust them

The small worlds keep their energy to one part in a thousand over 50 million years. Their paths are chaotic: the least change at the start gives other paths. So the run shows how it goes, not how it went.

The great impact keeps its spin to half a per cent and its energy to about one per cent.
