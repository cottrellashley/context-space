# The great impact

A world a little heavier than Mars runs into the young Earth, and rock is thrown out from which the Moon came about. The form [great-impact](../../forms/great-impact/great-impact.ts) draws it. Until the engine can show it, it can be seen at `/birth/impact/` on a computer with WebGPU.

| What | Where |
| --- | --- |
| What it is, where it is known from, what is disputed and what was chosen | [record.json](record.json) |
| The computation: two worlds of rock and iron, as 60,000 bits of matter | [bake/impact.cpp](bake/impact.cpp) |
| Makes from it what the graphics chip draws, and says how | [bake/pack.py](bake/pack.py) |
| The faces of the worlds at 66 moments | `skin.bin` |
| The ways of 6,000 bits of loose or melted rock | `bits.bin` |
| Where each body is, and how much of the Earth has melted | `middles.bin` |

## To compute the states again

```sh
cd bake
g++ -O3 -march=native -ffast-math -fopenmp -o impact impact.cpp
./impact 60000 0.133 45 1.0 16 b             # about an hour and a quarter on three cores
python3 pack.py .. b                         # half a minute on four
```

A finer computation, or one from somebody else, goes in at the last line. `pack.py` wants, for each moment, the place, the density and the heat of every bit of matter. The form does not change.

## How far to trust it

The computation keeps its spin to half a per cent and its energy to about one per cent. Whether the lump that is left would last is open: the record says why.

The faces are drawn from 66 of its 105 moments. Rock is never more than 0.02 radii of the Earth from where it was computed at the others, for 95 of 100 bits. The spray that is drawn stands for much more that was too fine to compute: each loose bit is drawn three times, a little apart.
