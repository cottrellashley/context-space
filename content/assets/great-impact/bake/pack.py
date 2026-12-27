"""Packs a run of impact.cpp for the form great-impact: the faces of the melted worlds, and the ways of the loose rock.

    python3 pack.py out_dir run_prefix

The faces are drawn as nine bodies. One is the Earth. The other eight go along with rock of the smaller world, which is drawn
out into a long arm and breaks up. Each body tells how far the dense rock reaches from its own middle, in every direction. Where
two of them see the same face, both draw it in the same place, so together they show a shape that no single one could.

skin.bin     for each moment and body, a number for each direction: 12 bits of distance, 7 of heat, 8 of where that rock lay on
             its own world before they met, and 5 of how well that is still known. The directions are those of an octahedron that
             is unfolded to a square.
bits.bin     for each moment, two numbers for each bit of rock whose way is drawn: 16 bits each for x, y and z, 7 of heat, 4 of how
             much of it is seen, and 5 of how loose it is. Those of the smaller world come first.
middles.bin  for each moment ten rows of four numbers. The first nine say where the bodies are. The fourth number is the hour for
             the first, and for the others whether they are drawn. The last row says how much of the face of the Earth has
             melted, and how hot that is, as the heat in skin.bin.
"""
import glob, sys
from multiprocessing import Pool
import numpy as np
from scipy.cluster.vq import kmeans2
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates
from scipy.spatial import cKDTree

EARTHS = 1.02                        # how heavy both worlds are together
DENSE = 23095.0                      # kg/m3, for one Earth in a cube whose sides are its radius
SPAN = 400.0                         # radii of the Earth, the farthest that is told apart
ARMS = 8                             # bodies beside the Earth
SIDES = (64, *[28] * ARMS)           # directions each way
REACH = (1.62, *[0.95] * ARMS)       # how far each body looks from its middle
CELL, SOFT = 0.03, 0.045             # how fine the rock is counted, and how far each bit of it is spread
KEPT = 6000                          # bits of rock whose ways are drawn
OFF = 0.02                           # how far a moment may be left out: what its neighbours make of it is this close
WARM = (250.0, 6.0)                  # heat is told from this many kelvin, over so many doublings


def load(name):
    raw = open(name, 'rb').read()
    n, k = np.frombuffer(raw[:8], np.int32)
    return float(np.frombuffer(raw[8:12], np.float32)[0]), np.frombuffer(raw[12:], np.float32).reshape(n, k)


def middle_of(a):
    """The middle of the Earth."""
    x, heavy = a[:, :3].astype(float), a[:, 6] > 3000
    c = np.median(x[heavy], 0)
    for _ in range(4):
        c = x[heavy & (np.linalg.norm(x - c, axis=1) < 1.3)].mean(0)
    return c


def directions(n):
    u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n))
    z = 1 - abs(u) - abs(v)
    sign = lambda q: np.where(q >= 0, 1.0, -1.0)
    d = np.stack([np.where(z < 0, (1 - abs(v)) * sign(u), u), np.where(z < 0, (1 - abs(u)) * sign(v), v), z], -1).reshape(-1, 3)
    return d / np.linalg.norm(d, axis=1)[:, None]


def spread(p, values, reach):
    """Sums what the bits of rock carry into a cube of cells, a little spread out."""
    n = int(np.ceil(reach / CELL)) * 2 + 1
    q = p / CELL + (n - 1) / 2
    inside = ((q > 1) & (q < n - 2)).all(1)
    q = q[inside]
    cell, part = q.astype(int), q - q.astype(int)
    out = [np.zeros(n**3) for _ in values]
    for corner in range(8):
        o = np.array([corner & 1, corner >> 1 & 1, corner >> 2])
        share = np.prod(np.where(o, part, 1 - part), 1)
        at = ((cell[:, 0] + o[0]) * n + cell[:, 1] + o[1]) * n + cell[:, 2] + o[2]
        for total, v in zip(out, values):
            total += np.bincount(at, share * v[inside], n**3)
    return [gaussian_filter(a.reshape(n, n, n), SOFT / CELL, truncate=3) for a in out], n


def first_edge(full, n, d, reach):
    """How far one can go from the middle before the cells are less than half full."""
    r = np.arange(0, reach, CELL / 2)
    at = d[:, None] * r[None, :, None] / CELL + (n - 1) / 2
    v = map_coordinates(full, at.reshape(-1, 3).T, order=1).reshape(len(d), -1)
    out = v < 0.5
    k = np.where(out.any(1), out.argmax(1), len(r) - 1)
    before, there = v[np.arange(len(d)), np.maximum(k - 1, 0)], v[np.arange(len(d)), k]
    part = np.where(out.any(1), np.clip((before - 0.5) / np.maximum(before - there, 1e-6), 0, 1), 1)
    return np.where(k == 0, 0, (np.maximum(k - 1, 0) + part) * CELL / 2)


def drawn_in(r, n, steep=3.0):
    """Lets no spot stand out much farther than those beside it, so that no thin skin hangs between a near face and a far one."""
    g, most = r.reshape(n, n).copy(), 1 + steep * 3.0 / n

    def fold():
        for e in (g[0], g[-1], g[:, 0], g[:, -1]):
            e[:] = np.minimum(e, e[::-1])

    for _ in range(12):
        fold()
        h = g.copy()
        h[1:] = np.minimum(h[1:], g[:-1] * most)
        h[:-1] = np.minimum(h[:-1], g[1:] * most)
        h[:, 1:] = np.minimum(h[:, 1:], g[:, :-1] * most)
        h[:, :-1] = np.minimum(h[:, :-1], g[:, 1:] * most)
        g[:] = h
    fold()
    return g.ravel()


def faces_at(job):
    """The nine bodies at one moment, and how far each bit of rock is from the nearest face: less than 0 inside."""
    a, middle, middles = job
    x = (a[:, :3] - middle).astype(float)
    dense = a[:, 6] > 600
    size = np.minimum(EARTHS / len(a) / (a[:, 6] / DENSE), 0.075**3) / CELL**3
    warm = np.log2(np.clip(a[:, 8], WARM[0], 16000) / WARM[0]) / WARM[1]
    skins, near = [], np.full(len(a), 9.0)
    for c, n, reach in zip(middles, SIDES, REACH):
        d = directions(n)
        w = dense & (abs(x - c) < reach + 0.12).all(1)
        cells, k = spread(x[w] - c, [size[w], size[w] * warm[w], *(size[w] * FIRST[w].T)], reach + 0.12)
        r = drawn_in(first_edge(cells[0], k, d, reach), n)
        look = lambda f, at: map_coordinates(f, (d * at[:, None] / CELL + (k - 1) / 2).T, order=1)
        share = np.maximum(look(cells[0], np.maximum(r - 0.02, 0)), 1e-3)
        carried = [look(f, np.maximum(r - 0.02, 0)) / share for f in cells[1:]]
        skins.append(np.stack([r, *carried], -1))
        o = x - c
        far = np.linalg.norm(o, axis=1)
        close = far < reach + 0.4
        own = cKDTree(d).query(o[close] / np.maximum(far[close], 1e-9)[:, None])[1]
        near[close] = np.minimum(near[close], np.where(r[own] > 0, far[close] - r[own], 9.0))
    return np.concatenate(skins), near


def start(first):
    global FIRST
    FIRST = first


def weights(hours, t):
    """The four moments round an hour and how much each counts, as `between` in rock.wgsl has it."""
    k = int(np.clip(np.searchsorted(hours, t, 'right') - 1, 0, len(hours) - 2))
    d = hours[k + 1] - hours[k]
    f = (t - hours[k]) / d
    w = np.array([0, 2 * f**3 - 3 * f**2 + 1, 3 * f**2 - 2 * f**3, 0])
    for c, at, o in (((f**3 - 2 * f**2 + f) * d, k, 0), ((f**3 - f**2) * d, k + 1, 1)):
        before = hours[at] - hours[at - 1] if at > 0 else 0
        after = hours[at + 1] - hours[at] if at + 1 < len(hours) else 0
        if not before:
            w[o + 1] -= c / after
            w[o + 2] += c / after
        elif not after:
            w[o] -= c / before
            w[o + 1] += c / before
        else:
            p, q = after / (before + after) / before, before / (before + after) / after
            w[o] -= c * p
            w[o + 1] += c * (p - q)
            w[o + 2] += c * q
    return np.clip(np.arange(k - 1, k + 3), 0, len(hours) - 1), w


def between(hours, rows, t):
    k, w = weights(hours, t)
    return np.tensordot(w, rows[k], 1)


if __name__ == '__main__':
    out, prefix = sys.argv[1:]
    runs = [load(f) for f in sorted(glob.glob(prefix + '-*.bin'))]
    hours, states = np.array([t for t, _ in runs]), [a for _, a in runs]
    middle = np.array([middle_of(a) for a in states])
    count = len(states[0])
    place = np.stack([a[:, :3] - m for a, m in zip(states, middle)])
    dense = np.stack([a[:, 6] > 900 for a in states])

    # where each bit of rock lay on its own world before they met
    smaller = np.linalg.norm(place[0], axis=1) > 1.6
    first = np.zeros((count, 3))
    for world in (smaller, ~smaller):
        v = place[0][world] - place[0][world].mean(0)
        first[world] = v / np.maximum(np.linalg.norm(v, axis=1), 1e-9)[:, None]

    # the rock of the arm, in eight groups that stay together
    late = np.flatnonzero((hours > 1.45) & (hours < 5.2))
    arm = np.flatnonzero((dense[late] & (np.linalg.norm(place[late], axis=2) > 1.35)).sum(0) > 4)
    _, group = kmeans2(np.concatenate([place[k][arm] for k in late[::4]], 1), ARMS, iter=40, minit='++', seed=5)
    middles = np.zeros((len(hours), 1 + ARMS, 3))
    for k in range(len(hours)):
        rock = cKDTree(place[k][dense[k]])
        for j in range(ARMS):
            own = arm[group == j]
            still = own[dense[k][own]]
            c = c0 = np.median(place[k][still if len(still) > 20 else own], 0)
            for _ in range(6):                        # to where the rock lies thickest near by
                beside = rock.query_ball_point(c, 0.16)
                c = rock.data[beside].mean(0) if len(beside) > 3 else c
            middles[k, 1 + j] = c if np.linalg.norm(c - c0) < 0.5 else c0
    middles = gaussian_filter1d(middles, 1.0, axis=0, mode='nearest')

    # only as many moments as it takes
    some = np.random.default_rng(1).choice(count, 3000, replace=False)
    path = np.concatenate([place[:, some], middles[:, 1:]], 1)
    keep = [0, len(hours) - 1]
    while True:
        worst = [np.quantile(np.linalg.norm(between(hours[keep], path[keep], t) - path[k], axis=1), 0.95) for k, t in enumerate(hours)]
        k = int(np.argmax(worst))
        if worst[k] < OFF:
            break
        keep = sorted({*keep, k})
    print(f'{len(keep)} of {len(hours)} moments, each of the others within {max(worst):.3f} radii')

    with Pool(4, start, (first,)) as pool:
        made = pool.map(faces_at, [(states[k], middle[k], middles[k]) for k in range(len(hours))], chunksize=1)
    skin, near = np.stack([s for s, _ in made]), np.stack([d for _, d in made])
    left = [k for k in range(len(hours)) if k not in keep]
    kept = np.array(keep)
    miss = []
    for k in left:
        b = np.searchsorted(hours[kept], hours[k])
        f = (hours[k] - hours[kept[b - 1]]) / (hours[kept[b]] - hours[kept[b - 1]])
        n = SIDES[0] ** 2
        miss.append(abs(skin[kept[b - 1], :n, 0] * (1 - f) + skin[kept[b], :n, 0] * f - skin[k, :n, 0]).mean())
    if miss:
        print(f'the face of the Earth in between is off by {np.mean(miss):.4f} radii, at worst {max(miss):.4f}')

    # a bit is drawn while it is loose, or outside all the bodies, or on a face. On a face it is put right on top
    rho = np.stack([a[:, 6] for a in states])
    loose = np.clip(1 - (np.log2(np.maximum(rho, 1)) - np.log2(300)) / (np.log2(1500) - np.log2(300)), 0, 1)
    outside = np.maximum(loose, np.clip((near - 0.01) / 0.04, 0, 1))
    on_face = np.clip(1 - abs(near + 0.03) / 0.05, 0, 1)
    seen = np.maximum(outside, on_face)
    much = outside[kept].mean(0)
    rng = np.random.default_rng(7)
    free = np.flatnonzero((outside[kept] > 0.5).sum(0) >= 2)
    face = np.setdiff1d(np.flatnonzero((on_face[kept] > 0.4).sum(0) >= 3), free)
    a = rng.permutation(free)[: KEPT * 2 // 3]
    b = rng.permutation(face)[: KEPT - len(a)]
    bits = np.concatenate([a, b])
    bits = np.concatenate([bits[smaller[bits]], bits[~smaller[bits]]])
    print(f'{len(free)} loose and {len(face)} on a face, {len(a)} and {len(b)} of them kept, {smaller[bits].sum()} of the smaller world')

    where = place[kept][:, bits].copy()
    for i, k in enumerate(kept):                       # up to the face, and a hair above it
        up = -np.minimum(near[k][bits], 0) + 0.012
        toward = where[i][:, None] - middles[k][None]
        body = np.argmin(np.where(np.linalg.norm(toward, axis=2) < 1.2, np.linalg.norm(toward, axis=2), 9), 1)
        o = where[i] - middles[k][body]
        o /= np.maximum(np.linalg.norm(o, axis=1), 1e-9)[:, None]
        where[i] += o * (up * (on_face[k][bits] > 0) * (1 - outside[k][bits]))[:, None]
    half = lambda x: (np.round(np.sign(x) * np.arcsinh(abs(x)) / np.arcsinh(SPAN) * 32767).astype(np.int32) & 0xFFFF).astype(np.uint32)
    part = lambda x, n: np.round(np.clip(x, 0, 1) * (2**n - 1)).astype(np.uint32)
    warm = np.log2(np.clip(np.stack([states[k][bits, 8] for k in kept]), WARM[0], 16000) / WARM[0]) / WARM[1]
    x, y, z = (half(where[..., c]) for c in range(3))
    told = z | part(warm, 7) << 16 | part(seen[kept][:, bits], 4) << 23 | part(loose[kept][:, bits], 5) << 27
    np.stack([x | y << 16, told], -1).tofile(f'{out}/bits.bin')

    s = skin[kept]
    whole = np.linalg.norm(s[..., 2:], axis=-1)
    tilt = np.array([0.25, -0.12, 1.0]) / np.linalg.norm([0.25, -0.12, 1.0])
    lat = (s[..., 2:] @ tilt) / np.maximum(whole, 1e-3)
    (part(s[..., 0] / 2, 12) | part(s[..., 1], 7) << 12 | part(lat * 0.5 + 0.5, 8) << 19 | part(whole, 5) << 27).tofile(f'{out}/skin.bin')

    ends = np.cumsum([0, *[n * n for n in SIDES]])
    there = np.stack([(s[:, ends[j] : ends[j + 1], 0] > 0.02).mean(1) > 0.5 for j in range(len(SIDES))], 1)
    there[:, 1:] &= ~((np.linalg.norm(middles[kept][:, 1:], axis=2) < 0.5))      # deep inside the Earth it shows nothing new
    rows = np.concatenate([middles[kept], there[..., None]], -1).astype(np.float32)
    rows[:, 0, 3] = hours[kept]
    earth = s[:, : ends[1], 1]
    melted = np.clip((WARM[0] * 2 ** (earth * WARM[1]) - 2300) / 400, 0, 1)
    last = np.zeros((len(kept), 1, 4), np.float32)
    last[:, 0, 0] = melted.mean(1)
    last[:, 0, 1] = (melted * earth).sum(1) / np.maximum(melted.sum(1), 1e-3)
    rows = np.concatenate([rows, last], 1)
    rows.tofile(f'{out}/middles.bin')
    size = (rows.size + s[..., 0].size + 2 * told.size) * 4
    a, b = (place[k][smaller].mean(0) for k in (0, 1))
    print('at first the middle of the smaller world was at', a.round(5), 'and moved by', ((b - a) / (hours[1] - hours[0])).round(5), 'radii an hour')
    print(f'{size / 1e6:.1f} MB: moments {len(kept)}, directions {ends[-1]}, bits {len(bits)}')
