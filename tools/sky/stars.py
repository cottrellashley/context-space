"""Write stars.bin: every star down to magnitude 8, and the Milky Way as fine points.

The stars and the outlines of the Milky Way are those of d3-celestial 0.7.35 by Olaf Frohn (BSD-3-Clause), which takes
the stars from the Extended Hipparcos Compilation (Anderson and Francis, 2012) and the Milky Way from the Milky Way
Outline Catalogs of Jose R. Vieira.

Each point is four whole numbers of two bytes: the way to it (east, north, up, for the equator and equinox of 2000), then
its brightness in hundredths of a magnitude above -2 in the low 10 bits and its colour in the high 6. The points of the
Milky Way are no stars. They are strewn by chance where its light is, and have a brightness of 1000 or more.

    python stars.py DATA OUT
"""
import sys, json
import numpy as np, cv2
DATA, OUT = sys.argv[1:3]; rng = np.random.default_rng(3)

def way(lon, lat): a, d = np.radians(lon), np.radians(lat); return np.stack([np.cos(d) * np.cos(a), np.cos(d) * np.sin(a), np.sin(d)], -1)

f = json.load(open(f'{DATA}/stars.8.json'))['features']; at = np.array([s['geometry']['coordinates'] for s in f], float); mag = np.array([s['properties']['mag'] for s in f], float)
def number(b):
    try: return float(b)
    except (TypeError, ValueError): return .6
bv = np.array([number(s['properties'].get('bv')) for s in f])
keep = mag > -10; at, mag, bv = at[keep], mag[keep], bv[keep]; order = np.argsort(mag); at, mag, bv = at[order], mag[order], bv[order]

# strewn evenly over the sky, and kept more often the more outlines of the Milky Way lie round them
n = 900000; z = rng.uniform(-1, 1, n); lon = rng.uniform(-180, 180, n); lat = np.degrees(np.arcsin(z)); deep = np.zeros(n)
for g in json.load(open(f'{DATA}/mw.json'))['features']:
    wide = np.zeros((1800, 10800), np.uint8)                     # three turns of the sky side by side, ten points to a degree
    for poly in g['geometry']['coordinates']:
        rings = []
        for ring in poly:
            r = np.array(ring, float); r[:, 0] = np.degrees(np.unwrap(np.radians(r[:, 0])))
            rings += [np.round(np.stack([(r[:, 0] + turn + 540) * 10, (90 - r[:, 1]) * 10], 1)).astype(np.int32) for turn in (-360, 0, 360)]
        one = np.zeros_like(wide); cv2.fillPoly(one, rings, 1); wide |= one
    deep += wide[((90 - lat) * 10).astype(int).clip(0, 1799), ((lon + 540) * 10).astype(int).clip(0, 10799)]
chance = np.array([0, .06, .17, .36, .62, .95])[deep.astype(int).clip(0, 5)]; k = rng.uniform(size=n) < chance; print('Milky Way', k.sum(), 'share of the sky', np.bincount(deep.astype(int)) / n)
v = np.concatenate([way(at[:, 0], at[:, 1]), way(lon[k], lat[k])]); m = np.concatenate([np.clip((mag + 2) * 100, 0, 999), 1000 + rng.integers(0, 24, k.sum())]); c = np.concatenate([np.clip((bv + .4) / 2.4 * 63, 0, 63), rng.integers(10, 40, k.sum())])
rows = np.concatenate([np.round(v * 32767).astype('<i2').view('<u2'), (m.round().astype('<u2') | (c.round().astype('<u2') << 10))[:, None]], 1).astype('<u2'); rows.tofile(f'{OUT}/stars.bin'); print(len(mag), 'stars', rows.nbytes / 1e6, 'MB')
