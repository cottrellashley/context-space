"""Join what was measured into sixteen squares of ground that agree with each other.

For each square: `h` height in metres (below 0 is the floor of the sea), `c` colour of the land as linear light sent
back (0 to 1) with the floor of the sea under water, `m` how much of it people have built over since about 1850,
`w` water, `v` how green it is.

Three things are added to the measurements, and nothing else:
1. The shore. A height model with 30 m between points has no edge at the sea. The coast of OpenStreetMap gives it one.
2. The headland itself, from the scan. Broad height comes from the height model and everything finer from the scan.
3. The floor of the sea close to land. Satellite pictures see it down to about 15 m, and depth follows from how much
   green light comes back. What cannot be seen is a guess that falls away from the shore.
"""
import json, sys
import numpy as np, cv2
from scipy.ndimage import distance_transform_edt
from place import *

rng = np.random.default_rng(7)

def gaussian_filter(a, s):
    """A blur. A wide one is done small, where it is quick and looks the same."""
    a = np.asarray(a, np.float32); f = int(s / 3)
    if f < 2: return cv2.GaussianBlur(a, (0, 0), s, borderType=cv2.BORDER_REFLECT) if s > 0.2 else a
    n = max(16, a.shape[0] // f); small = cv2.resize(a, (n, n), interpolation=cv2.INTER_AREA)
    return cv2.resize(cv2.GaussianBlur(small, (0, 0), s * n / a.shape[0], borderType=cv2.BORDER_REFLECT), a.shape[::-1], interpolation=cv2.INTER_CUBIC)

def nearest(there):
    """How far, in points, to the nearest spot where `there` is false, and which spot that is."""
    return distance_transform_edt(there, return_indices=True)

def scatter(i, j, seed):
    """A number from 0 to 1 for each cell of an endless net, always the same."""
    h = (i.astype(np.int64) * 374761393 + j.astype(np.int64) * 668265263 + seed * 2147483647) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; h ^= h >> 16
    return (h & 0xffffff).astype(np.float32) / 0xffffff

def hills(x, y, size, seed=0, octaves=5, keep=0.5, least=0.0):
    """Smooth noise from about -1 to 1 whose broadest hills are `size` metres wide. Leaves out what is finer than `least`."""
    out = np.zeros(x.shape, np.float32); a = 1.0; t = 0.0
    for o in range(octaves):
        s = size / 2 ** o
        if s < 2 * least: break
        u, v = x / s, y / s; i, j = np.floor(u), np.floor(v); f, g = (u - i).astype(np.float32), (v - j).astype(np.float32); i = i.astype(np.int64); j = j.astype(np.int64)
        f = f * f * f * (f * (f * 6 - 15) + 10); g = g * g * g * (g * (g * 6 - 15) + 10); q = lambda a, b: scatter(i + a, j + b, seed + o)
        n = (q(0, 0) * (1 - f) + q(1, 0) * f) * (1 - g) + (q(0, 1) * (1 - f) + q(1, 1) * f) * g
        out += a * (2 * n - 1); t += a; a *= keep
    return out / max(t, 1e-6) * 1.6

def blocks(x, y, size, seed=0):
    """Broken rock: flat pieces about `size` metres wide with cracks between them. Gives the height of the piece and the way to its edge."""
    u, v = x / size, y / size; i, j = np.floor(u).astype(np.int64), np.floor(v).astype(np.int64)
    d1 = np.full(x.shape, 9.0, np.float32); d2 = d1.copy(); top = np.zeros(x.shape, np.float32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            p, q = i + a + scatter(i + a, j + b, seed), j + b + scatter(i + a, j + b, seed + 1); e, f = (u - p).astype(np.float32), (v - q).astype(np.float32)
            d = np.sqrt(e * e + f * f); near = d < d1; d2 = np.where(near, d1, np.minimum(d2, d)); d1 = np.where(near, d, d1)
            lean = (scatter(i + a, j + b, seed + 2) - .5) * e * 1.2 + (scatter(i + a, j + b, seed + 3) - .5) * f * 1.2
            top = np.where(near, scatter(i + a, j + b, seed + 4) + lean, top)
    return top, d2 - d1

def noise(k, size, octaves=5, keep=0.5, seed=0):
    x, y = grid(k); return hills(x.astype(np.float32), y.astype(np.float32), size, seed, octaves, keep, 2 * half(k) / SIDE)

def osm(kind):
    from shapely.geometry import shape
    return [(shape(f['geometry']), f['properties']) for f in json.load(open(f'{WORK}/ov_{kind}.json'))['features']]

def draw(shapes, k, n=SIDE, wide=None):
    """Fill shapes, or draw lines so many metres wide, with soft edges."""
    s = half(k); a = np.zeros((n, n), np.uint8); f = 16
    def pts(c):
        x, y = to_flat.transform(*np.array(c).T[:2]); return np.round(np.stack([(x + s) / (2 * s) * n - 0.5, (s - y) / (2 * s) * n - 0.5], 1) * f).astype(np.int32)
    for g in shapes:
        for q in getattr(g, 'geoms', [g]):
            if q.geom_type == 'Polygon': cv2.fillPoly(a, [pts(q.exterior.coords)] + [pts(i.coords) for i in q.interiors], 255, cv2.LINE_AA, 4)
            elif q.geom_type == 'LineString' and wide: cv2.polylines(a, [pts(q.coords)], False, 255, max(1, round(wide / (2 * s / n))), cv2.LINE_AA, 4)
    return a.astype(np.float32) / 255

def smooth(e0, e1, x): t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

DEEP = None
def sea_floor(k, land, c):
    """Depth in metres from the green that comes back through the water, and from the distance to the shore."""
    global DEEP
    px = 2 * half(k) / SIDE; d = distance_transform_edt(~land) * px
    g, b = c[1] / 10000, c[2] / 10000
    if DEEP is None: raise SystemExit('look at square 5 first')
    seen = np.clip(g - DEEP[1] - 0.002, 1e-4, None)
    from_light = np.clip(-np.log(seen / 0.16) / (2 * 0.075), 0.6, 40)
    from_light = gaussian_filter(from_light, max(1, 12 / px))
    from_shore = 0.5 + 0.17 * d ** 0.93
    steep = smooth(6, 40, d)
    return -np.minimum(from_shore * (1 - steep) + (0.65 * from_light + 0.35 * np.minimum(from_shore, 60)) * steep, 900)

def shore(h, land, px, reach=22.0):
    """Lift or lower the ground beside the sea so that it meets the water where the coast is."""
    d, (iy, ix) = distance_transform_edt(land, return_indices=True); d *= px
    edge = h[iy, ix]                                         # what the height model says at the nearest shore
    edge = gaussian_filter(edge, max(1, 8 / px))
    foot = 0.35 + 0.10 * np.minimum(d, 6)                    # land rises out of the water, it does not lie on it
    out = np.maximum(h - edge * np.exp(-(d / reach) ** 2), foot)
    # close to a steep shore the model smears the cliff over a pixel or two: give it back its foot
    return np.where(land, out, h)

def build(only=None):
    global DEEP
    q = np.load(f'{WORK}/square05.npz'); w = q['w'] == 80; far = distance_transform_edt(w) > 100
    DEEP = [np.median(q['c'][i][far & (q['c'][i] > 0)]) / 10000 for i in range(3)]; print('deep water sends back', np.round(DEEP, 4))
    coast = [g for g, p in osm('land') if p['class'] in ('land',)]
    islets = [g for g, p in osm('land') if p['class'] == 'bare_rock' and g.geom_type == 'Polygon' and g.area < 2e-8]
    homes = [g for g, _ in osm('building')]; ways = [(g, p) for g, p in osm('segment') if p['subtype'] == 'road']; lots = [g for g, p in osm('infrastructure') if p['class'] in ('parking', 'pier')]
    scan = np.load(f'{WORK}/scan.npz')

    # the headland, once, at half a metre
    fine = {}
    for k in only:
        px = 2 * half(k) / SIDE; q = np.load(f'{WORK}/square{k:02d}.npz'); h = q['h'].astype(np.float32); c = q['c'].astype(np.float32); kind = q['w']
        if k <= 7 and 9 / px >= 0.5: n9 = round(9 / px); h = np.concatenate([h[n9:], np.repeat(h[-1:], n9, 0)], 0)
        near = k <= 5
        if near:
            land = np.maximum(draw(coast, k), draw(islets, k)) > 0.5
            if k <= 3:   # the map cuts the corners of a rocky coast. Give it back its small bays and teeth
                d = (distance_transform_edt(land) - distance_transform_edt(~land)) * px; x, y = (a.astype(np.float32) for a in grid(k))
                land = d + 3.2 * hills(x, y, 22, 41, 5, 0.6, px) > 0
        else:
            land = kind != 80; land &= kind != 0
        known = c[3] > 0
        if k <= 9:
            h = shore(h, land, px); h = np.where(land, h, sea_floor(k, land, c))
        else:
            d = distance_transform_edt(~land) * px
            h = np.where(land, np.maximum(h, 1.0), np.minimum(h, -np.minimum(2 + d * 0.02, 60)))
        if k <= 9:   # the land grows finer than it was measured: rough where it is steep, and quiet where it is not
            gy, gx = np.gradient(gaussian_filter(h, 3), px); slope = np.hypot(gx, gy)
            rough = smooth(0.25, 1.1, slope)
            if k <= 5:
                x, y = (a.astype(np.float32) for a in grid(k)); inland = distance_transform_edt(land) * px; out_ = distance_transform_edt(~land) * px
                bare = np.maximum(rough, smooth(45, 12, inland + 14 * hills(x, y, 30, 3, 3, .5, px)))          # rock shows where it is steep, and along the water
                r = 1.6 * hills(x, y, 60, 11, 6, .55, px)
                warp = 2.5 * hills(x, y, 14, 21, 3, .5, px)
                for size, tall, sd in ((11, 1.7, 31), (4.2, .8, 32), (1.7, .36, 33), (.7, .15, 34)):
                    if size > 3 * px: top, crack = blocks(x + warp, y * 1.5 + warp, size, sd); r = r + tall * (top - .5) - tall * .45 * smooth(.16, 0, crack)
                h = np.where(land, np.maximum(h + bare * r * smooth(0, 9, inland), .25 + .5 * np.clip(r, 0, 2) * smooth(0, 3, inland)), h + smooth(40, 0, out_) * np.clip(r, -2, 1.2) * .8 * smooth(0, 5, out_))
        col = c[:3] / 10000
        # colour under the shore belongs half to the sea: take it from a little further in
        if k <= 10:
            inner = distance_transform_edt(land) * px > (14 if px < 14 else px * 1.5)
            if inner.any():
                _, (iy, ix) = distance_transform_edt(~inner, return_indices=True); col = np.where(inner, col, col[:, iy, ix])
        built = np.zeros_like(h)
        if near:
            built = np.maximum(draw(homes, k), draw([g for g, p in ways if p['class'] in ('primary', 'tertiary', 'residential', 'unclassified', 'service')], k, wide=6)); built = np.maximum(built, draw(lots, k))
        built = np.maximum(built, gaussian_filter((kind == 50).astype(np.float32), 1.2) if k >= 4 else 0)
        # what the land would be without them: the colour of the unbuilt ground around
        ok = ((built < 0.05) & land & known).astype(np.float32); wild = np.stack([np.full_like(h, v) for v in (.14, .13, .09)])
        for s_ in (900, 300, 90, 30, 12):
            if s_ / px < 1.2 or s_ / px > 700: continue
            free = gaussian_filter(ok, s_ / px); part = smooth(.02, .2, free); wild = np.stack([w_ * (1 - part) + part * gaussian_filter(a * ok, s_ / px) / np.maximum(free, 1e-3) for w_, a in zip(wild, col)])
        mixed = np.maximum(smooth(0.02, 0.3, gaussian_filter(built, max(0.7, 5 / px))), ~known)
        col = col * (1 - mixed) + wild * mixed
        green = np.clip((c[3] - c[0]) / np.maximum(c[3] + c[0], 1), 0, 1)
        floor = np.stack([0.24 * np.ones_like(h), 0.22 * np.ones_like(h), 0.155 * np.ones_like(h)]); weed = smooth(0.1, 1.0, noise(k, 45, 5, 0.6, 5)) * smooth(-3, -8, h) if k <= 8 else 0 * h
        floor = floor * (1 - 0.8 * weed)
        col = np.where(land, col, floor)
        if k <= 2:   # the scan
            z = scan['z128'] if k == 0 else None
            if k == 0: zz, cc = scan['z128'], scan['c128']
            elif k == 1: zz, cc = scan['z256'], scan['c256']
            else:
                a = scan['z256']; zz = np.full_like(h, -1e9); m = SIDE // 4; f = np.where(a > -1e8, a, np.nan).reshape(1024, 2, 1024, 2).mean((1, 3)); zz[m * 1:m * 3, m * 1:m * 3] = np.nan_to_num(f, nan=-1e9)
                cc = np.zeros((SIDE, SIDE, 3), np.uint8); cc[m:3 * m, m:3 * m] = cv2.resize(scan['c256'], (1024, 1024), interpolation=cv2.INTER_AREA)
            ok = zz > -1e8; x, y = grid(k); r = np.hypot(x, y)
            # the hole under the temple is level, and the temple covers it
            a = np.radians(AXIS); t = x * np.sin(a) + y * np.cos(a); s_ = -x * np.cos(a) + y * np.sin(a); inside = (np.abs(t) < 22) & (np.abs(s_) < 12.5)
            # the older part of the scan shows what lies round the temple. Inside its walls the ground is guessed from outside
            m = int(32 / px); f = scan['zt'].shape[0] // (2 * m); box = np.s_[SIDE // 2 - m:SIDE // 2 + m, SIDE // 2 - m:SIDE // 2 + m]
            zt = np.where(scan['zt'] > -1e8, scan['zt'], np.nan).reshape(2 * m, f, 2 * m, f).mean((1, 3)); ct = cv2.resize(scan['ct'], (2 * m, 2 * m), interpolation=cv2.INTER_AREA)
            take = np.isfinite(zt) & ~ok[box] & inside[box]; zz[box] = np.where(take, zt, zz[box]); cc[box] = np.where(take[..., None], ct, cc[box]); ok[box] |= take
            under = (np.abs(t) < 16.7) & (np.abs(s_) < 7.8); ok &= ~under; zf = np.where(ok, zz + 46.77, 0); fill = np.full_like(h, 67.8)
            for w_ in (9, 4, 1.8, .8): near_ = gaussian_filter((ok & inside | ok).astype(np.float32), w_ / px); part = smooth(.01, .12, near_); fill = fill * (1 - part) + part * gaussian_filter(np.where(ok, zf, 0), w_ / px) / np.maximum(near_, 1e-4)
            zf = np.where(ok, zf, np.where(inside, fill, h)); bl = lambda q: gaussian_filter(q, 22 / px)
            wide_diff = bl(np.where(land, h, 0) - np.where(land, zf, 0)) if px < 0.3 else bl(h - zf)
            keep = smooth(35, 95, r); zf = zf + wide_diff * keep
            edge = smooth(126, 108, r) * (ok | inside); edge = np.minimum(edge, gaussian_filter(edge, 1.5 / px)); h2 = h * (1 - edge) + zf * edge
            h = np.where(land, np.maximum(h2, 0.3), h)
            # earth has washed over the terrace since it was laid. Its stones are drawn, so the ground stays under them
            past = np.maximum(np.maximum(np.abs(t) - 20.6, np.abs(s_) - 10.8), 0); h = np.minimum(h, 69.85 + past * 0.8)
            lin = (cc.astype(np.float32) / 255) ** 2.2; lin = np.stack([lin[..., i] for i in range(3)])
            # the film was made late in the day: take the broad light and shade out of it, and keep the hue and the fine marks
            lum = lin.mean(0); wide = bl_n(lum, ok, 9 / px); lin = lin / np.maximum(wide, 0.02) * np.clip(gaussian_filter(col.mean(0), 9 / px), 0.05, 0.4)
            # the far side of the hill was filmed through haze and in the shade, which made it blue: give broad patches the hue
            # that the satellite saw at noon
            for i in range(3): lin[i] *= (np.maximum(gaussian_filter(col[i] / np.maximum(col.mean(0), .02), 25 / px), .2) / np.maximum(bl_n(lin[i] / np.maximum(lin.mean(0), .02), ok, 12 / px), .2)) ** 0.75
            soil = np.array([.30, .225, .145])[:, None, None] * (1 + .35 * noise(k, 3, 6, .6, 77) if k <= 8 else 1); lin = np.where(ok, lin, soil)
            col = col * (1 - edge) + np.clip(lin, 0.01, 0.8) * edge
            green = np.where(edge > 0.5, np.clip((lin[1] * 1.0 - 0.5 * (lin[0] + lin[2])) / np.maximum(lin.mean(0), 0.02) * 2.5, 0, 1), green)
        out = dict(h=h.astype(np.float32), c=col.astype(np.float32), m=built.astype(np.float32), w=(~land).astype(np.float32), v=green.astype(np.float32), known=known)
        fine[k] = None; np.savez(f'{WORK}/ground{k:02d}.npz', **out); print(k, 'height', h.min().round(1), h.max().round(1), 'land', land.mean().round(2), flush=True)

def bl_n(a, ok, s): return gaussian_filter(np.where(ok, a, 0), s) / np.maximum(gaussian_filter(ok.astype(np.float32), s), 1e-3)

if __name__ == '__main__': build([int(a) for a in sys.argv[1:]])
