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
./disc 3e-4 60 15 1024 sat       # 100 Earths
./disc 1e-3 100 60 1024 jup      # 330 Earths, brought in over 60 turns
python3 pack.py ../../../public/birth/data core-0050.f32 sat-0060.f32 jup-0100.f32
```

It takes about half an hour on four cores. The flow has been looked at, and it shows the wakes, the lane and the rings that others find. It has not been measured against a published run.
