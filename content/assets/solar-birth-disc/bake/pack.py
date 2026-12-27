"""Packs the runs of disc.cpp: log10 of gas and pebbles against the undisturbed disc, in half floats.

wakes.bin has one layer for each mass, with rows even in ln r from 0.28 to 4.6 times the distance of the planet, and angles
counted from the planet, the way it moves. means.bin has the same averaged all the way round.

    python3 pack.py out_dir core.f32 saturn.f32 jupiter.f32
"""
import sys, numpy as np

out, files = sys.argv[1], sys.argv[2:]
layers = []
for f in files:
    b = open(f, 'rb').read()
    nr, np_, k, orbits = np.frombuffer(b, np.int32, 4)
    a = np.log10(np.maximum(np.frombuffer(b, np.float32, offset=16).reshape(k, nr, np_), 1e-4))
    layers.append(np.stack([a[0], a[1]], -1).astype(np.float16))
a = np.stack(layers)
mean = np.log10((10.0 ** a.astype(np.float64)).mean(axis=2))          # what is left when many turns go by in one picture
a.tofile(f'{out}/wakes.bin')
mean.astype(np.float32).tofile(f'{out}/means.bin')
print(a.shape, a.nbytes, a.min(), a.max())
