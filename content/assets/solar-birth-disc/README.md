# The disc that the planets formed in

The disc of gas and dust round the young Sun, from 0.3 to 5 million years after the first solids. The form [dust-disc](../../forms/dust-disc/dust-disc.ts) draws it. Until the engine can show it, it can be seen at `/birth/form/` on a computer with WebGPU, and in the older version at `/birth/`.

| What | Where |
| --- | --- |
| What it is, where it is known from, what is disputed and what was chosen | [record.json](record.json) |
| The flow of gas and pebbles round a growing planet | [bake/disc.cpp](bake/disc.cpp) |
| Puts the states into files for the graphics chip | [bake/pack.py](bake/pack.py) |
| The marks of a planet on the gas and on the pebbles, for three masses | `wakes.bin` |
| The same, averaged all the way round | `means.bin` |

## To compute the states again

```sh
cd bake
g++ -O3 -march=native -ffast-math -fopenmp disc.cpp -o disc
./disc 6e-5 50 10 1024 core      # 20 Earths, 50 turns
./disc 3e-4 50 15 1024 sat       # 100 Earths
./disc 1e-3 100 60 1024 jup      # 330 Earths, brought in over 60 turns
python3 pack.py .. core-0050.f32 sat-0050.f32 jup-0100.f32
```

It takes about half an hour on four cores.

## How far to trust the flow

`python3 check.py core-0050.f32` holds the wake of a small planet against theory. Theory says how tightly it has to wind ([Rafikov 2002](https://arxiv.org/abs/astro-ph/0110496)). The computed one is within 3 per cent of that outside the planet, and within 8 per cent inside it. A heavier planet has a more open wake, as [Zhu and others](https://arxiv.org/abs/1507.03599) found. The depth of the lane and the rings of pebbles have been judged by eye only.
