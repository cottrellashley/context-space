"""Say where each shrub of the headland stands, and write plants.bin.

Within 125 m of the temple a shrub is put wherever the scan shows one, as wide as it is there. Farther out the satellite
says how green each ten metres are, and shrubs are strewn to match, thicker where it is greener. None stand on
what people have built, on bare cliff or by the water.

Each shrub is four whole numbers of two bytes: east and north (in 1/32 m from 1,024 m west and south), radius in
millimetres, and a number that belongs to it alone. They are sorted by squares of 32 m, so near ones can be drawn alone.

    python plants.py OUT
"""
import sys, json
import numpy as np, cv2
from place import *
from ground import gaussian_filter, smooth
OUT = sys.argv[1]; R = 1000; rng = np.random.default_rng(5)

def at(a, k, x, y):
    s = 2 * half(k) / SIDE; return a[np.clip((half(k) - y) / s, 0, SIDE - 1).astype(int), np.clip((x + half(k)) / s, 0, SIDE - 1).astype(int)]

def scanned():
    q = np.load(f'{WORK}/ground00.npz'); px = 2 * half(0) / SIDE; c = q['c'].astype(np.float32); lum = gaussian_filter(c.mean(0), 2); green = gaussian_filter(q['v'].astype(np.float32), 2)
    x, y = grid(0); a = np.radians(AXIS); t = x * np.sin(a) + y * np.cos(a); s = -x * np.cos(a) + y * np.sin(a)
    mask = (green > .22) & (lum < .145) & (np.hypot(x, y) < 124) & (q['h'] > 4) & ~((np.abs(t) < 23) & (np.abs(s) < 13))
    room = cv2.distanceTransform(mask.astype(np.uint8), cv2.DIST_L2, 5) * px; j, i = np.where(room > .16); pick = rng.permutation(len(j)); pick = pick[np.argsort(-np.minimum(room[j, i][pick], 1.1) * rng.uniform(.75, 1, len(pick)))]
    taken = np.zeros((SIDE, SIDE), np.uint8); out = []
    for n in pick:
        a, b = j[n], i[n]
        if taken[a, b]: continue
        r = min(room[a, b] * 1.12 + .08, 1.25); cv2.circle(taken, (int(b), int(a)), int(r * .8 / px) + 1, 1, -1); out.append((x[a, b], y[a, b], r))
    return np.array(out)

def strewn():
    k = 3; q = np.load(f'{WORK}/ground{k:02d}.npz'); step = 1.45; n = int(2 * R / step); g = (np.mgrid[0:n, 0:n].reshape(2, -1).T + rng.uniform(0, 1, (n * n, 2))) * step - R; x, y = g.T; d = np.hypot(x, y)
    h = q['h']; px = 2 * half(k) / SIDE; gy, gx = np.gradient(gaussian_filter(h, 2), px); steep = np.hypot(gx, gy)
    chance = smooth(.12, .62, at(q['v'], k, x, y)) * .5 * smooth(1.1, .6, at(steep, k, x, y)) * (1 - np.clip(at(gaussian_filter(q['m'].astype(np.float32), 1), k, x, y) * 1.5, 0, 1)) * (at(h, k, x, y) > 3.5) * smooth(120, 126, d) * smooth(R, R * .8, d)
    clump = gaussian_filter(rng.normal(size=(512, 512)).astype(np.float32), 2.2); clump /= clump.std(); chance *= np.clip(1 + .7 * clump[((y + R) / 4).astype(int) % 512, ((x + R) / 4).astype(int) % 512], .15, 2.2)
    ok = rng.uniform(size=len(x)) < chance; r = np.clip(np.exp(rng.normal(-.62, .42, ok.sum())), .2, 1.5); return np.stack([x[ok], y[ok], r], 1)

a, b = scanned(), strewn(); p = np.concatenate([a, b]); cell = ((p[:, 1] + 1024) // 32).astype(int) * 64 + ((p[:, 0] + 1024) // 32).astype(int); o = np.argsort(cell, kind='stable'); p, cell = p[o], cell[o]
rows = np.stack([(p[:, 0] + 1024) * 32, (p[:, 1] + 1024) * 32, p[:, 2] * 1000, rng.integers(0, 65536, len(p))], 1).round().astype('<u2'); rows.tofile(f'{OUT}/plants.bin')
print(len(a), 'from the scan,', len(b), 'from the satellite,', rows.nbytes / 1e6, 'MB')
