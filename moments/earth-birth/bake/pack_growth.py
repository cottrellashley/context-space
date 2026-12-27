"""Packs a run of growth.cpp for the page: the orbit of every small world on a row of dates, and where and when two became one.

python3 pack_growth.py <run prefix> <output file> [last date in million years, or 0 to end at the last great blow to the Earth]

The Earth is the world that ends nearest to the Earth in weight and place. Its orbit is scaled to one astronomical unit, and everything
with it. Dates are million years after the first solids. On each date an orbit is kept twice: as it was that day, and as it was on
average over the dates around, because orbits sway far faster than the dates run by.
"""
import sys, json
import numpy as np

GM, YEAR = 2.9591220828559e-4, 365.25
pre, out = sys.argv[1], sys.argv[2]; last = float(sys.argv[3]) if len(sys.argv) > 3 else 0
raw = np.fromfile(pre + '.paths', np.float32); i, T, rows = 0, [], []
while i < len(raw):
    n = int(raw[i + 1])
    if i + 2 + 8 * n > len(raw): break
    block = raw[i + 2:i + 2 + 8 * n].reshape(-1, 8)
    T.append(float(raw[i])); rows.append(block.astype(float)); i += 2 + 8 * n
T = np.array(T); ids = sorted({int(q[0]) for q in rows[0]} - {1000, 1001})
hits = [list(map(float, l.split())) for l in open(pre + '.hits')]; merges = [h for h in hits if h[1] >= 0]

def orbit(q):                                        # a, e, inclination, node, perihelion, mean anomaly
    r, v = q[:, 2:5], q[:, 5:8]; mu = GM * (1 + q[:, 1] * 3.0034896e-6); R = np.linalg.norm(r, axis=1); h = np.cross(r, v); H = np.linalg.norm(h, axis=1); a = 1 / (2 / R - (v ** 2).sum(1) / mu)
    ev = np.cross(v, h) / mu[:, None] - r / R[:, None]; e = np.linalg.norm(ev, axis=1); inc = np.arccos(np.clip(h[:, 2] / H, -1, 1)); node = np.arctan2(h[:, 0], -h[:, 1]); n = np.stack([np.cos(node), np.sin(node), 0 * node], 1); m = np.cross(h / H[:, None], n)
    peri = np.arctan2((ev * m).sum(1), (ev * n).sum(1)); E = np.arctan2((r * v).sum(1) / np.sqrt(mu * np.abs(a)), 1 - R / a); return a, e, inc, node, peri, E - e * np.sin(E)

full = np.full((len(T), len(ids), 7), np.nan)
for k, q in enumerate(rows):
    o = orbit(q)
    for j in range(len(q)):
        if int(q[j, 0]) < 1000: full[k, ids.index(int(q[j, 0]))] = [q[j, 1], *(x[j] for x in o)]
end = len(T) - 1; alive = [j for j in range(len(ids)) if not np.isnan(full[end, j, 0])]
earth = min(alive, key=lambda j: abs(np.log(full[end, j, 0])) + 2 * abs(np.log(full[end, j, 1])))
blows = [h for h in merges if int(h[1]) == ids[earth] or int(h[2]) == ids[earth]]; great = [h for h in blows if h[4] > 0.06]
print('worlds left', [(ids[j], round(full[end, j, 0], 3), round(full[end, j, 1], 3)) for j in alive], 'Earth', ids[earth]); print('blows to the Earth', [(round(h[0], 2), round(h[4], 3), round(h[6], 2)) for h in blows])
stop = last or great[-1][0]; other = ids.index(int(great[-1][2])) if not last else -1

# a row of dates, close together at first and farther apart later, as the changes are
N = 240; d0 = 0.04; dates = T[0] + d0 * (np.exp(np.linspace(0, np.log((stop - T[0]) / d0 + 1), N)) - 1); k = len(T[T < stop]) - 1; scale = 1 / np.nanmean(full[max(0, k - 200):k + 1, earth, 1])
near = np.array([np.argmin(abs(T[:k + 1] - t)) for t in dates]); born = {int(h[2]): h[0] for h in merges}; gone = {int(h[2]): h[0] for h in hits}
out_rows = np.zeros((N, len(ids), 11), np.float32)      # weight now; day's orbit: a e inc node peri M; average a, e, inc; how much is there
for r in range(N):
    lo = max(0, min(near[r] - 6, near[max(0, r - 1)])); hi = max(near[r] + 7, near[min(N - 1, r + 1)] + 1)
    for j in range(len(ids)):
        w = full[lo:hi, j]; w = w[~np.isnan(w[:, 0])]; now = full[near[r], j]
        if len(w) == 0: out_rows[r, j] = out_rows[r - 1, j]; out_rows[r, j, 10] = 0; continue
        if np.isnan(now[0]): now = w[-1]
        out_rows[r, j] = [now[0], now[1] * scale, *now[2:7], w[:, 1].mean() * scale, np.sqrt((w[:, 2] ** 2).mean()), np.sqrt((w[:, 3] ** 2).mean()), 1]
ends = [float(gone.get(i, 1e9)) for i in ids]
meets = [[round(h[0], 5), ids.index(int(h[1])), ids.index(int(h[2])), round(h[3], 4), round(h[4], 4), *(round(x * scale, 4) for x in h[7:10])] for h in merges if h[0] <= stop + 1e-6 and int(h[2]) < 1000 and int(h[1]) < 1000]
json.dump({'dates': [round(float(x), 5) for x in dates], 'kept': [round(float(T[x]), 5) for x in near], 'worlds': len(ids), 'fields': 11, 'earth': earth, 'other': other, 'stop': stop, 'scale': round(float(scale), 5), 'ends': ends, 'meets': meets, 'rows': [float(f'{x:.5g}') for x in out_rows.ravel()]}, open(out, 'w'), separators=(',', ':'))
import os; print(out, os.path.getsize(out) // 1000, 'kB; stops at', round(stop, 3), 'million years; scaled by', round(float(scale), 3), '; worlds at first', len(ids), '; last blow by', ids[other])
