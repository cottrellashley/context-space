"""Packs the runs of disc.cpp into one texture array: log10 of gas and pebbles against the undisturbed disc.

    python3 pack.py out_dir core.f32 saturn.f32 jupiter.f32
"""
import json, sys, numpy as np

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
json.dump({'what': 'log10 of surface density over the undisturbed disc; first gas, then pebbles', 'format': 'rg16float', 'angles': int(a.shape[2]), 'rings': int(a.shape[1]),
           'layers': int(a.shape[0]), 'masses': [6e-5, 3e-4, 1e-3], 'inner': 0.28, 'outer': 4.6, 'radius': 'even in ln r, in units of the planet\'s distance',
           'angle': 'from the planet, the way it moves', 'mean': [round(float(x), 4) for x in mean.ravel()]}, open(f'{out}/wakes.json', 'w'), separators=(',', ':'))
print(a.shape, a.nbytes, a.min(), a.max())
