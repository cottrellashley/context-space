# The small worlds that became the Earth

The ways of 24 small worlds round the young Sun, from the end of the gas to the great impact that made the Moon. [asset.json](asset.json) says where it is known from, what is disputed and what was chosen. The form [small-worlds](../../forms/small-worlds/small-worlds.ts) draws it.

## To compute it again

```sh
cd bake
g++ -O3 -march=native -mprefer-vector-width=512 -ffast-math -fopenmp-simd -o growth growth.cpp
./growth 1 24 0.5 1.4 2.1 140 7 g1        # stop it once it is past 50 million years, after about 20 minutes
python3 pack.py .. g1                     # needs the great impact beside it, and the frame earth-moon
python3 dawn.py .. 4564.6                # one more moment before the first, while the last gas goes
```

It needs a processor with AVX-512.

## How far to trust it

The run keeps its energy to one part in five hundred over 74 million years. But the ways are chaotic: the least change at the start gives other ways. So it shows how it goes, and not how it went.
