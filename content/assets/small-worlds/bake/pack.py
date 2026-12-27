"""Packs a run of growth.cpp for the form small-worlds: the way of every small world, and where two of them met.

    python3 pack.py out_dir run_prefix

A way round the Sun is told at a row of moments. Between two of them the way changes evenly, and the world goes round a whole
number of times and a bit, which is told as such. So a chip can work out where a world is on any day of 45 million years, and
no moment is a jump away from the next.

The world that ends nearest to the Earth in weight and place is taken for the Earth. All distances are scaled so that it goes
round at one astronomical unit, and at the end its way is that of the Earth itself. The world that hits it then comes from
where the great impact, which was computed by itself, needs it to come from.

orbits.bin   for each moment and each world, three rows of four numbers:
             half the long axis, how far from round, how steep, and how heavy it is (0 when it is no more);
             the node, the nearest point and how far round it is, in turns, and how many whole turns it goes until the next moment;
             the first three again, on average over the time around.
meets.bin    for each meeting, three rows of four numbers: where it was, and how heavy the new world was;
             how fast that went, in au a year; which two they were, the heavier first, and how many years before the end.
asset.json   gets the row of moments, in years before the end, and how many worlds there are.
"""
import json, os, sys
import numpy as np

GM, YEAR = 2.9591220828559e-4, 365.25                  # the Sun, au^3 / day^2
AU, RE = 1.495978707e11, 6.371e6
TURN = 2 * np.pi
out, pre = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
content = os.path.join(here, '..', '..', '..')
N = 240                                                # moments, close together at first and farther apart later

raw = np.fromfile(pre + '.paths', np.float32)
i, T, rows = 0, [], []
while i < len(raw):
    n = int(raw[i + 1])
    if i + 2 + 8 * n > len(raw): break
    T.append(float(raw[i])); rows.append(raw[i + 2:i + 2 + 8 * n].reshape(-1, 8).astype(float)); i += 2 + 8 * n
T = np.array(T)
ids = sorted({int(q[0]) for q in rows[0]} - {1000, 1001})
hits = [list(map(float, l.split())) for l in open(pre + '.hits')]
merges = [h for h in hits if h[1] >= 0 and h[1] < 1000 and h[2] < 1000]


def orbit(r, v, m=0.0):
    """Half the long axis, how far from round, how steep, node, nearest point, mean longitude. Angles in radians."""
    mu = GM * (1 + m * 3.0034896e-6); R = np.linalg.norm(r); h = np.cross(r, v); H = np.linalg.norm(h)
    a = 1 / (2 / R - v @ v / mu); ev = np.cross(v, h) / mu - r / R; e = np.linalg.norm(ev)
    inc = np.arccos(np.clip(h[2] / H, -1, 1)); node = np.arctan2(h[0], -h[1]) if inc > 1e-9 else 0.0
    n = np.array([np.cos(node), np.sin(node), 0]); s = np.cross(h / H, n); peri = np.arctan2(ev @ s, ev @ n)
    E = np.arctan2(r @ v / np.sqrt(mu * a), 1 - R / a)
    return np.array([a, e, inc, node, node + peri, node + peri + E - e * np.sin(E)])


def place(o):
    """Where a world is and how it moves, in au and au a day."""
    a, e, inc, node, near, long = o; M = long - near; E = M
    for _ in range(30): E = E - (E - e * np.sin(E) - M) / (1 - e * np.cos(E))
    b = a * np.sqrt(1 - e * e); w = near - node; n = np.sqrt(GM / a ** 3) / (1 - e * np.cos(E))
    P = np.array([np.cos(w) * np.cos(node) - np.sin(w) * np.sin(node) * np.cos(inc), np.cos(w) * np.sin(node) + np.sin(w) * np.cos(node) * np.cos(inc), np.sin(w) * np.sin(inc)])
    Q = np.array([-np.sin(w) * np.cos(node) - np.cos(w) * np.sin(node) * np.cos(inc), -np.sin(w) * np.sin(node) + np.cos(w) * np.cos(node) * np.cos(inc), np.cos(w) * np.sin(inc)])
    return a * (np.cos(E) - e) * P + b * np.sin(E) * Q, n * (-a * np.sin(E) * P + b * np.cos(E) * Q)


def near_turn(x): return (x + np.pi) % TURN - np.pi


def through(o, x):
    """The same way, turned and stretched as little as will do, so that it goes through a place, and is there now."""
    a, e, inc, node, near, _ = o; r = np.linalg.norm(x); up = np.arcsin(x[2] / r); lon = np.arctan2(x[1], x[0])
    inc = max(inc, abs(up) * 1.0001 + 1e-6); best = None
    q = np.arcsin(np.clip(np.sin(up) / np.sin(inc), -1, 1))
    for u in (q, np.pi - q):                           # how far it is from the node
        n = lon - np.arctan2(np.cos(inc) * np.sin(u), np.cos(u))
        e2 = max(e, abs(1 - r / a) * 1.0001); f = np.arccos(np.clip((a * (1 - e2 * e2) / r - 1) / e2, -1, 1))
        for v in (f, -f):                              # and how far from the nearest point
            w = n + u - v; far = abs(near_turn(n - node)) * np.sin(inc) + abs(near_turn(w - near)) * e2
            if best is None or far < best[0]:
                E = np.arctan2(np.sqrt(1 - e2 * e2) * np.sin(v), e2 + np.cos(v)); best = (far, np.array([a, e2, inc, n, w, w + E - e2 * np.sin(E)]))
    return best[1]


full = np.full((len(T), len(ids), 7), np.nan)          # how heavy, and the way, at every moment that the run kept
for k, q in enumerate(rows):
    for b in q:
        if int(b[0]) < 1000: full[k, ids.index(int(b[0]))] = [b[1], *orbit(b[2:5], b[5:8], b[1])]
alive = [j for j in range(len(ids)) if not np.isnan(full[-1, j, 0])]
earth = min(alive, key=lambda j: abs(np.log(full[-1, j, 0])) + 2 * abs(np.log(full[-1, j, 1])))
great = [h for h in merges if ids[earth] in (int(h[1]), int(h[2])) and h[4] > 0.06][-1]
stop, other = great[0], ids.index(int(great[2]))
last = len(T[T < stop]) - 1
scale = 1 / np.nanmean(full[max(0, last - 200):last + 1, earth, 1]); full[:, :, 1] *= scale
merges = [h for h in merges if h[0] <= stop + 1e-9]

# the ways of the Earth and of the world that hits it, forty days before they touch
way = json.load(open(os.path.join(content, 'frames', 'earth-moon.json')))['move']
end = -1650530857500.5                                 # 4519 Ma, in days from noon on 1 January 2000 as the contract counts them
DAYS = 40.0
def earth_at(days):
    c = days / 36525; node = way['node'] + way['drift']['node'] * c; peri = way['nearest'] + way['drift']['nearest'] * c
    M = way['start'] + 360 * ((days / way['days']) % 1)
    return np.array([1.00000261, way['eccentricity'], np.radians(way['inclination']), np.radians(node), np.radians(node + peri), np.radians(node + peri + M)])
blow = json.load(open(os.path.join(content, 'assets', 'great-impact', 'asset.json')))
def fallen(hour):
    """Where the smaller world was, in radii of the Earth, before the two touched: along a parabola, back from hour 0."""
    pull = 19.98 * blow['numbers']['heavy']; at, moved = np.array(blow['body']['at']), np.array(blow['body']['moved']); far = np.linalg.norm(at)
    v = moved * np.sqrt(2 * pull / far) / np.linalg.norm(moved); apart = at @ v; h = np.sqrt(far ** 2 * (v @ v) - apart ** 2); p = h * h / pull
    cos, sin = p / far - 1, apart * h / (pull * far)
    ev = np.cross(v, np.cross(at, v)) / pull - at / far; near = ev / np.linalg.norm(ev); side = np.cross(np.cross(at, v), near) / h
    D0 = sin / (1 + cos); B = D0 + D0 ** 3 / 3 + 2 * hour / np.sqrt(p ** 3 / pull); w = np.cbrt(1.5 * abs(B) + np.sqrt(2.25 * B * B + 1)); D = np.sign(B) * (w - 1 / w)
    return p / 2 * (1 - D * D) * near + p * D * side
ours = earth_at(end - DAYS); x, v = place(ours); hour = -DAYS * 24 + blow['numbers']['touch']; off = fallen(hour); speed = (fallen(hour + 0.5) - fallen(hour - 0.5))
theirs = orbit(x + off * RE / AU, v + speed * 24 * RE / AU, 0.0)
print('forty days before, the other world is', round(np.linalg.norm(off) * RE / AU, 4), 'au off and goes round at', theirs[:3].round(4))

# the row of moments: some that the run kept, and each meeting twice, just before it and just after
wish = T[0] + 0.04 * (np.exp(np.linspace(0, np.log((stop - T[0]) / 0.04 + 1), N)) - 1)
kept = sorted({int(np.argmin(abs(T[:last + 1] - t))) for t in wish})
row = [(T[k], 'kept', k) for k in kept] + [(h[0], side, n) for n, h in enumerate(merges) for side in ('before', 'met')] + [(stop - DAYS / YEAR / 1e6, 'falls', 0)]
row = sorted(row, key=lambda r: (r[0], {'before': 0, 'met': 1}.get(r[1], 0)))[:-1]      # what is there after the last meeting is told elsewhere
R, W = len(row), len(ids); when = np.array([r[0] for r in row])
gone = {ids.index(int(h[2])): h[0] for h in merges}; lone = {ids.index(int(h[2])): h[0] for h in hits if h[1] < 0}
meets = [(h, ids.index(int(h[1])), ids.index(int(h[2])), np.array(h[7:10]) * scale) for h in merges]

ways = np.full((R, W, 6), np.nan); heavy = np.zeros((R, W)); mean = np.zeros((R, W, 3))
def sample(j, k, step):                                # the nearest moment that was kept, before or after, at which the world is there
    while 0 <= k < len(T) and np.isnan(full[k, j, 0]): k += step
    return full[k, j]
for r, (t, kind, n) in enumerate(row):
    k0 = int(np.searchsorted(T, t, 'right')) - 1; k1 = k0 + 1
    for j in range(W):
        ends = min(gone.get(j, 1e9), lone.get(j, 1e9))
        if t > ends or (t == ends and kind == 'met'): continue
        # what lies on this side of the nearest meetings of this world, and near this moment
        mine = [h[0] for h, a, b, _ in meets if j in (a, b)]
        low = max([m for m in mine if m < t or (m == t and kind == 'met')], default=0); high = min([m for m in mine if m > t or (m == t and kind != 'met')], default=1e9)
        wide = max(0.13, 0.5 * (when[min(R - 1, r + 1)] - when[max(0, r - 1)]))
        near = full[(T >= max(low, t - wide)) & (T <= min(high, t + wide)), j]; near = near[~np.isnan(near[:, 0])]
        if kind == 'kept': now = full[n, j]
        elif low > T[k0]: now = sample(j, k1, 1)
        else: now = sample(j, k0, -1)
        if not len(near): near = now[None]
        heavy[r, j] = now[0]; ways[r, j] = now[1:]
        mean[r, j] = near[:, 1].mean(), np.sqrt((near[:, 2] ** 2).mean()), np.sqrt((near[:, 3] ** 2).mean())
        if kind in ('before', 'met') and j in meets[n][1:3]: ways[r, j] = through(ways[r, j], meets[n][3])
    if t >= stop - 2 * DAYS / YEAR / 1e6:
        ways[r, earth] = earth_at(end if t == stop else end - DAYS); ways[r, other] = theirs if t < stop else ways[r, earth]
mean[-2:, earth] = ways[-1, earth, :3]

# how many whole turns each goes until the next moment
turns = np.zeros((R, W)); three = ways[:, :, 3:] / TURN; three -= np.floor(np.nan_to_num(three))
for r in range(R - 1):
    years = (when[r + 1] - when[r]) * 1e6
    if when[r + 1] == stop: years = DAYS / YEAR
    if years == 0: continue
    for j in range(W):
        if np.isnan(three[r, j, 0]) or np.isnan(three[r + 1, j, 0]): continue
        a = (ways[r, j, 0] + ways[r + 1, j, 0]) / 2; more = three[r + 1, j, 2] - three[r, j, 2]; turns[r, j] = np.round(years / a ** 1.5 - more)
print('most turns between two moments', turns.max(), 'fewest', turns.min())

rows_out = np.zeros((R, W, 3, 4), np.float32)
rows_out[:, :, 0, :3] = np.nan_to_num(ways[:, :, :3]); rows_out[:, :, 0, 3] = heavy; rows_out[:, :, 1, :3] = np.nan_to_num(three); rows_out[:, :, 1, 3] = turns; rows_out[:, :, 2, :3] = mean
rows_out.tofile(os.path.join(out, 'orbits.bin'))
before = (stop - when) * 1e6; before[when == when[-2]] = DAYS / YEAR; before[-1] = 0; before = np.round(before, 6)
told = np.zeros((len(meets), 3, 4), np.float32)
for n, (h, a, b, x) in enumerate(meets):
    r = next(q for q, z in enumerate(row) if z[1] == 'before' and z[2] == n)
    if r + 1 < R: v = place(ways[r + 1, a])[1]
    else: x, v = place(ways[r, a])
    told[n] = [[*x, h[3] + h[4]], [*(v * YEAR), 0], [a, b, before[r], 0]]
told.tofile(os.path.join(out, 'meets.bin'))

path = os.path.join(out, 'asset.json'); asset = json.load(open(path))
asset['body'].update({'worlds': W, 'earth': earth, 'before': [float(b) for b in before]})
json.dump(asset, open(path, 'w'), indent=2, ensure_ascii=False); open(path, 'a').write('\n')
print(R, 'moments,', W, 'worlds,', len(meets), 'meetings; the Earth is', earth, 'and', other, 'hits it at', stop, 'million years; scaled by', round(scale, 4))
