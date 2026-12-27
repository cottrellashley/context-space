"""The buildings that stand today, as walls and roofs.

A tower is not its outline pushed up: its floors get smaller on the way. The outlines, the heights and the floor areas are known, so
the steps are chosen such that the floors together have the area they really have. How they step follows the law of the time: none
before 1916, steps like a cake until 1961, a tower on a low base after that.
"""
import json
import pickle

from common import FINE, HERE, OUT, drop, flat, np
import mapbox_earcut as earcut
import shapely

CORNICE, START, END, UPPER, HUT = 1, 2, 4, 8, 16
# What the open data has wrong or only roughly: the year each was finished. By the number of the plot.
FINISHED = {"1010107507": 2021, "1010297502": 2021, "1012770027": 2020, "1012927502": 2015, "1007027501": 2019, "1012697502": 2019, "1010107506": 2014, "1001237502": 2016, "1010307501": 2019, "1009950033": 2009, "1012657501": 1933, "1013087501": 1977, "1010127501": 2007, "1000400003": 1988, "1012580034": 1927, "1000277502": 1929, "1010240052": 2016}
BINS = {"1088469": 2013, "1088797": 2018, "1088795": 2013, "1015862": 1931, "1036156": 1930, "1086510": 2006}


def masses(high, year, fill):
    """What stands on the outline: how large, from which height to which. Together they have `fill` of the full floor area."""
    if high < 38 or fill > 0.88:
        return [(1.0, 0.0, high)]
    if year >= 1961:
        low = min(max(0.1 * high, 9), 32)
        share = (fill - low / high) / (1 - low / high)
        if share < 0.1:
            low, share = max(5, high * (fill - 0.1) / 0.9), 0.1
        return [(1.0, 0.0, low), (np.sqrt(min(1, share)), low, high)]
    if year < 1916:
        low = high * min(0.72, max(0.25, (fill - 0.22) / 0.78))
        share = max(0.12, (fill - low / high) / (1 - low / high))
        return [(1.0, 0.0, low), (np.sqrt(min(1, share)), low, high)]
    # a cake: the street wall, some steps, and what is left goes up to the top
    n = 3 if high < 90 else 4 if high < 170 else 5
    for wall in (0.42, 0.34, 0.26, 0.18, 0.1):
        first = min(high * wall, 48)
        last = first + (high - first) * 0.42
        ys = np.linspace(first, last, n)
        lo, hi = 0.07, 1.0
        full = lambda top: (first + sum((1 + (top - 1) * (i + 1) / n) * (ys[i + 1] - ys[i]) for i in range(n - 1)) + top * (high - last)) / high
        if full(lo) > fill:
            continue
        for _ in range(24):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if full(mid) < fill else (lo, mid)
        out = [(1.0, 0.0, first)] + [(np.sqrt(1 + (lo - 1) * (i + 1) / n), ys[i], ys[i + 1]) for i in range(n - 1)]
        return out + [(np.sqrt(lo), last, high)]
    return [(1.0, 0.0, high * 0.1), (np.sqrt(max(0.07, fill - 0.1)), high * 0.1, high)]


def style(year, floors, use, high, x, z, chance):
    """How it is dressed. 0 wood, 1 brick, 2 brownstone, 3 stone and pale brick, 4 cast iron, 5 plain brick after the war, 6 dark glass
    and metal, 7 light glass, 8 concrete."""
    homes = use in ("1", "2", "3", "4")
    s = x * 0.4848 - z * 0.8746
    if year < 1835:
        return 1
    if high < 30:
        if 1845 <= year < 1915 and homes and floors <= 5.5:
            return 2 if chance < 0.45 else 1
        if 1850 <= year < 1895 and not homes and 300 < s < 2400:
            return 4
        return 1 if year < 1950 or chance < 0.55 else 5 if year < 1995 or chance < 0.75 else 7
    if year < 1946:
        return 1 if high < 48 and chance < 0.35 else 3
    if year < 1995:
        return (5 if chance < 0.78 else 8) if homes else (6 if chance < 0.72 else 3 if chance < 0.84 else 8)
    return 7 if not homes or high > 110 or chance < 0.55 else 5


def build():
    b = pickle.load(open(HERE / "buildings.pkl", "rb"))
    edge = pickle.load(open(HERE / "years.pkl", "rb"))[0]
    rng = np.random.default_rng(11)
    kept, walls, roofs, tanks = [], [], [], []
    for q in b:
        lot = q["lot"]
        c = shapely.centroid(max(q["parts"], key=shapely.area))
        chance = rng.random(4)
        year = FINISHED.get(q["bbl"]) if q["high"] > 180 and q["bbl"] in FINISHED else None
        year = BINS.get(q["bin"], year) or q["year"] or (lot[3] if lot else 0)
        exact = q["bin"] in BINS or q["bbl"] in FINISHED or bool(q["name"])
        if year < 1640:
            i, j = int((c.y - FINE[1]) / 20), int((c.x - FINE[0]) / 20)
            year = int(min(1935, max(1700, edge[i, j] + 15 + 40 * chance[0])))
        if not exact and year % 10 == 0 and year <= 1940:  # such years are guesses in the open data: they come in heaps
            year += rng.integers(-5, 5)
        high = q["high"] or 9.0
        if q["code"] == "5110" or q["area"] < 25:
            high = min(high, 4.5)
        floors = lot[0] if lot and lot[0] >= 1 else max(1, high / 3.4)
        story = high / floors if 2.6 < high / floors < 6.5 else (3.1 if lot and lot[4] in ("1", "2", "3") else 3.7)
        on_lot = max(1, lot[6]) if lot else 1
        fill = lot[1] / (q["area"] * high / story) if lot and lot[1] and on_lot == 1 else 0
        if not 0.08 < fill < 1.4:
            fill = 1 if high < 45 else 0.62 if 1916 <= year < 1961 else 0.82
        kind = style(year, floors, lot[4] if lot else "", high, c.x, c.y, chance[1])
        n = len(kept)
        base = q["base"] - 1.2  # the ground slopes under a house
        parts = sorted(q["parts"], key=shapely.area, reverse=True)
        steps = masses(high, year, min(1, fill))
        r = 0
        for k, part in enumerate(parts):
            middle = shapely.centroid(part) if shapely.contains(part, shapely.centroid(part)) else shapely.point_on_surface(part)
            o = np.array([middle.x, middle.y])
            whole = shapely.get_coordinates(shapely.orient_polygons(part)) if False else None
            rings = [np.asarray(shapely.get_coordinates(ring))[:-1] for ring in [part.exterior, *part.interiors]]
            rings = [p if (np.dot(p[:, 0], np.roll(p[:, 1], -1)) - np.dot(np.roll(p[:, 0], -1), p[:, 1]) > 0) == (i == 0) else p[::-1] for i, p in enumerate(rings)]
            flat_, ends = np.concatenate(rings), np.cumsum([len(p) for p in rings]).astype(np.uint32)
            tri = earcut.triangulate_float64(flat_, ends).reshape(-1, 3)
            for size, y0, y1 in steps if k == 0 else [(1.0, 0.0, min(high, steps[0][2]))]:
                top = y1 >= high - 0.01 or k > 0
                for ring in rings:
                    p = o + (ring - o) * size - [c.x, c.y]
                    d = np.roll(p, -1, 0) - p
                    before = np.roll(d, 1, 0)
                    turn = before[:, 0] * d[:, 1] - before[:, 1] * d[:, 0]
                    corner = turn / (np.hypot(*before.T) * np.hypot(*d.T) + 1e-9) > 0.3
                    after = np.roll(corner, -1)
                    flags = np.full(len(p), CORNICE if kind in (1, 2, 3, 4) and (y1 - y0) > 6 else 0) + corner * START + after * END + (UPPER if y0 > 0 else 0)
                    far = np.roll(p, -1, 0)
                    long = np.hypot(*d.T) > 0.25
                    walls.append(np.column_stack([np.full(len(p), n), p, far, np.full(len(p), 0 if y0 == 0 else y0 + 1.2), np.full(len(p), y1 + 1.2), flags])[long])
                p = o + (flat_ - o) * size - [c.x, c.y]
                roofs.append(np.column_stack([np.full(len(tri), n), p[tri].reshape(-1, 6), np.full(len(tri), y1 + 1.2)]))
                r = max(r, float(np.hypot(*p.T).max()))
                if top and k == 0:  # the hut of the lift, and a tank of water
                    room = np.sqrt(q["area"]) * size
                    if floors >= 5 and room > 9 and high < 260:
                        w, l, h = min(7, room * 0.28), min(9, room * 0.36), 3.2 + 3 * chance[2]
                        a = np.arctan2(*(rings[0][1] - rings[0][0])[::-1])
                        ax, bx = np.array([np.cos(a), np.sin(a)]), np.array([-np.sin(a), np.cos(a)])
                        m = o - [c.x, c.y]
                        box = np.array([m - ax * l / 2 - bx * w / 2, m + ax * l / 2 - bx * w / 2, m + ax * l / 2 + bx * w / 2, m - ax * l / 2 + bx * w / 2])
                        walls.append(np.column_stack([np.full(4, n), box, np.roll(box, -1, 0), np.full(4, y1 + 1.2), np.full(4, y1 + 1.2 + h), np.full(4, HUT + UPPER)]))
                        roofs.append(np.column_stack([[n, n], box[[0, 1, 2, 0, 2, 3]].reshape(2, 6), [y1 + 1.2 + h] * 2]))
                        if 1885 < year < 1968 and high < 150 and chance[3] < 0.55:
                            t = m + ax * (l / 2 + 2.6) * (1 if chance[2] < 0.5 else -1)
                            tanks.append([c.x + t[0], base + 1.2 + y1, c.y + t[1], a, n])
        kept.append([c.x, base - drop(c.x, c.y), c.y, r, high + 1.2, year + chance[2] * 0.98, 9999, kind, story, chance[0], 0.7 + floors * 0.055, floors])
    kept, walls, roofs = np.array(kept, np.float32), np.concatenate(walls), np.concatenate(roofs)
    return kept, walls, roofs, tanks


def pack(kept, walls, roofs):
    """Small whole numbers: centimetres and the like, 16 bytes to a wall or a roof."""
    w = np.empty((len(walls), 8), np.int16)
    w[:, 0:4] = np.clip(walls[:, 1:5] / 0.02, -32767, 32767).round()
    w[:, 4:6] = (walls[:, 5:7] / 0.02).round()
    w[:, 6] = walls[:, 0].astype(np.uint16).view(np.int16)
    w[:, 7] = walls[:, 7]
    t = np.empty((len(roofs), 8), np.int16)
    t[:, 0:6] = np.clip(roofs[:, 1:7] / 0.02, -32767, 32767).round()
    t[:, 6] = roofs[:, 0].astype(np.uint16).view(np.int16)
    t[:, 7] = (roofs[:, 7] / 0.02).round()
    return w, t


if __name__ == "__main__":
    kept, walls, roofs, tanks = build()
    print("buildings", len(kept), "walls", len(walls), "roofs", len(roofs), "tanks", len(tanks), "widest", kept[:, 3].max())
    w, t = pack(kept, walls, roofs)
    kept.tofile(OUT / "houses.bin"), w.tofile(OUT / "walls.bin"), t.tofile(OUT / "roofs.bin")
    np.save(HERE / "tanks.npy", np.array(tanks))
    import gzip
    print({f: (round((OUT / f).stat().st_size / 1e6, 2), round(len(gzip.compress((OUT / f).read_bytes(), 6)) / 1e6, 2)) for f in ("houses.bin", "walls.bin", "roofs.bin")}, "MB, and packed")
    print("by style", np.bincount(kept[:, 7].astype(int)))
