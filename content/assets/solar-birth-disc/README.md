# The birth of the Solar System

The first moment of this stretch is the disc of gas and dust, from 0.3 to 5 million years after the first solids. It can be seen at `/birth/` on a computer with WebGPU.

| What | Where |
| --- | --- |
| What it is, where it is known from, what is disputed and what was chosen | [record.json](record.json) |
| The flow of gas and pebbles round a growing planet | [bake/disc.cpp](bake/disc.cpp) |
| Puts the states into one file for the graphics chip | [bake/pack.py](bake/pack.py) |
| The state of the disc at a date | [state.js](../../public/birth/state.js) |
| The look | [look.js](../../public/birth/look.js) and [wgsl](../../public/birth/wgsl) |

## To compute the states again

```sh
cd bake
g++ -O3 -march=native -ffast-math -fopenmp disc.cpp -o disc
./disc 6e-5 50 10 1024 core      # 20 Earths, 50 turns
./disc 3e-4 50 15 1024 sat       # 100 Earths
./disc 1e-3 100 60 1024 jup      # 330 Earths, brought in over 60 turns
python3 pack.py ../../../public/birth/data core-0050.f32 sat-0050.f32 jup-0100.f32
```

It takes about half an hour on four cores.

## How far to trust the flow

`python3 check.py core-0050.f32` holds the wake of a small planet against theory. Theory says how tightly it has to wind ([Rafikov 2002](https://arxiv.org/abs/astro-ph/0110496)). The computed one is within 3 per cent of that outside the planet, and within 8 per cent inside it. A heavier planet has a more open wake, as [Zhu and others](https://arxiv.org/abs/1507.03599) found. The depth of the lane and the rings of pebbles have been judged by eye only.
