"""Packs a place for the block universe: its maps, and everything that ever stood there in small parcels.

A parcel holds up to 2,048 things that lie close together in place, in time and in size, so that a view of one event has to fetch
only what it touches. What a parcel says of itself (where, when, how large its largest thing is) stands in the place's index.
"""
import gzip
import json
import sys
from pathlib import Path

from common import HERE, OUT, np
from PIL import Image
from scipy import ndimage

WORLD = Path("/tmp/hkp-engines/public/world")
R = 6_371_000.0
KINDS = json.load(open(HERE / "kinds.json"))
NAMES = [k["name"] for k in KINDS]
RADIUS, MID = np.array([k["r"] for k in KINDS]), np.array([k["y"] for k in KINDS])
TREE = np.array([n.rstrip("0123456789") in ("tree", "pine", "cypress", "olive", "oak") for n in NAMES])
SHIP = np.array([n in ("sloop", "ship", "steamer", "liner", "freighter") for n in NAMES])
PAGE, YEAR = 2048, 30.0  # things to a parcel; metres that count as much as a year when parcels are cut


def save(path, a):
    """An array of 8 or 16 bits, each number as the change from the one to its left, plane by plane."""
    a = a if a.ndim == 3 else a[..., None]
    d = np.diff(a.astype(np.int32), axis=1, prepend=0)
    parts = []
    for k in range(a.shape[2]):
        parts.append((d[..., k] & 255).astype(np.uint8).tobytes())
        if a.dtype == np.uint16:
            parts.append(((d[..., k] >> 8) & 255).astype(np.uint8).tobytes())
    path.write_bytes(gzip.compress(b"".join(parts), 9, mtime=0))
    return {"file": path.name, "w": a.shape[1], "h": a.shape[0], "c": a.shape[2], "bits": 16 if a.dtype == np.uint16 else 8, "bytes": path.stat().st_size}


def resample(a, box, new, size, order=1):
    """A map over `box` (west, north, east, south), points on its edges, as a map over `new` with so many points each way."""
    x, z = np.linspace(new[0], new[2], size), np.linspace(new[1], new[3], size)
    i, j = (x - box[0]) / (box[2] - box[0]) * (a.shape[1] - 1), (z - box[1]) / (box[3] - box[1]) * (a.shape[0] - 1)
    g = np.meshgrid(j, i, indexing="ij")
    return ndimage.map_coordinates(a.astype(np.float32), g, order=order, mode="nearest")


def relief(h, dx, dz, k):
    """The slope of the ground to the east and to the south, for the light."""
    s = np.stack([np.gradient(h, axis=1) / dx, np.gradient(h, axis=0) / dz], -1)
    return np.clip(128 + 127 * np.tanh(s * k), 0, 255).round().astype(np.uint8)


class Ground:
    """The same reading of the heights as in the shader."""

    def __init__(self, fine, fbox, wide, wbox):
        self.maps = [(fine, fbox), (wide, wbox)]

    def __call__(self, x, z):
        def read(a, b):
            i, j = (x - b[0]) / (b[2] - b[0]) * (a.shape[1] - 1), (z - b[1]) / (b[3] - b[1]) * (a.shape[0] - 1)
            return ndimage.map_coordinates(a, [j, i], order=1, mode="nearest")

        (f, fb), (w, wb) = self.maps
        # over the outer twentieth of the closer map it goes over into the wider one, as in the shader
        e = np.minimum(np.minimum(x - fb[0], fb[2] - x) / (fb[2] - fb[0]), np.minimum(z - fb[1], fb[3] - z) / (fb[3] - fb[1])) * 2
        t = np.clip(e / 0.1, 0, 1)
        t = t * t * (3 - 2 * t)
        return read(w, wb) * (1 - t) + read(f, fb) * t - (x * x + z * z) / (2 * R)


def cut(lo, hi, fits, step=1):
    """Halves a set along its longest side until each part fits."""
    out, todo = [], [np.arange(len(lo))]
    while todo:
        i = todo.pop()
        if fits(i):
            out.append(i)
            continue
        side = np.column_stack([lo[i], hi[i]])
        k = int(np.argmax(np.percentile(side, 98, axis=0) - np.percentile(side, 2, axis=0)))
        n = len(i) // 2 if step == 1 else max(step, step * round(len(i) / step / 2))
        o = np.argpartition(side[:, k], min(n, len(i) - 1))
        todo += [i[o[:n]], i[o[n:]]]
    return out


ROW = np.dtype([("sort", "u1"), ("layer", "u1"), ("count", "<u2"), ("x", "<f4"), ("z", "<f4"), ("wide", "<f4"), ("low", "<f4"), ("high", "<f4"), ("from", "<f4"), ("to", "<f4"), ("large", "<f4"), ("least", "<f4"), ("walls", "<u2"), ("roofs", "<u2")])


def things(place, a, base, first, last, tick=100, size=0.01):
    """`a` has x, z, y, turn, three sizes, sort, from, to and own number. Sixteen bytes to a thing."""
    place["tick"] = [base, tick, size]
    k = a[:, 7].astype(int)
    r = RADIUS[k] * a[:, 4:7].max(1)
    group = np.select([TREE[k] & (a[:, 10] < 0.1), TREE[k] & (a[:, 10] < 0.35), TREE[k], SHIP[k], r > 28], [1, 2, 3, 4, 5], 0)
    rows, n0 = [], len(place["parcels"])
    for g in range(6):
        w = np.flatnonzero(group == g)
        if not len(w):
            continue
        years = np.clip(a[w][:, 8:10], first, last) * YEAR
        lo, hi = np.column_stack([a[w, 0], a[w, 1]]), years
        for i in cut(lo, hi, lambda i: len(i) <= PAGE, PAGE):
            p = a[w[i]]
            q, kk = np.zeros(len(p), np.dtype([("x", "<u2"), ("z", "<u2"), ("y", "<i2"), ("from", "<u2"), ("to", "<u2"), ("turn", "u1"), ("own", "u1"), ("sx", "u1"), ("sy", "u1"), ("sz", "u1"), ("sort", "u1")])), p[:, 7].astype(int)
            x0, z0 = p[:, 0].min(), p[:, 1].min()
            wide = max(p[:, 0].max() - x0, p[:, 1].max() - z0, 1)
            low = p[:, 2].min()
            q["x"], q["z"], q["y"] = np.round((p[:, 0] - x0) / wide * 65535), np.round((p[:, 1] - z0) / wide * 65535), np.clip(np.round((p[:, 2] - low) / 0.02), 0, 32767)
            q["from"] = np.where(p[:, 8] <= base + 0.5, 0, np.clip(np.round((p[:, 8] - base) * tick), 1, 65534))
            q["to"] = np.where(p[:, 9] >= base + 65534 / tick, 65535, np.clip(np.round((p[:, 9] - base) * tick), 1, 65534))
            q["turn"], q["own"] = np.round((p[:, 3] % (2 * np.pi)) / (2 * np.pi) * 256) % 256, np.clip(p[:, 10] * 255.99, 0, 255)
            for c, n in enumerate(("sx", "sy", "sz")):
                q[n] = np.clip(np.round(p[:, 4 + c] / size), 1, 255)
            q["sort"] = kk
            large = (RADIUS[kk] * p[:, 4:7].max(1)).max()
            q = q[np.argsort(q["sort"], kind="stable")]
            row = np.zeros((), ROW)
            alive = (p[:, 8].min(), p[:, 9].max())
            for n, v in dict(sort=0, layer=g, count=len(q), x=x0, z=z0, wide=wide, low=low, high=(p[:, 2] + 2 * RADIUS[kk] * p[:, 5]).max(), large=large, least=p[:, 10].min(), **{"from": -1e9 if alive[0] <= base + 0.5 else alive[0], "to": 1e9 if alive[1] >= base + 65534 / tick else alive[1]}).items():
                row[n] = v
            rows.append(row)
            # planes of single bytes pack better than whole records
            place["parcels"].append((row, np.frombuffer(q.tobytes(), np.uint8).reshape(-1, 16).T.tobytes()))
    place["sorts"] = sorted(set(k.tolist()))
    print(place["name"], "things", len(a), "in", len(rows), "parcels, filled", round(len(a) / len(rows) / PAGE, 2))


def buildings(place, houses, walls, roofs, ground):
    """Real buildings with their own walls and roofs. A parcel has up to 256 of them, 2,048 walls and 2,048 roof faces."""
    n = len(houses)
    wi, ri = walls[:, 3] & 0xFFFF, roofs[:, 3] & 0xFFFF
    nw, nr = np.bincount(wi, minlength=n), np.bincount(ri, minlength=n)
    ws, rs = np.argsort(wi, kind="stable"), np.argsort(ri, kind="stable")
    w0, r0 = np.concatenate([[0], np.cumsum(nw)]), np.concatenate([[0], np.cumsum(nr)])
    lo = np.column_stack([houses[:, 0], houses[:, 2]])
    hi = np.column_stack([np.clip(houses[:, 5], place["years"][0], place["years"][1]) * YEAR, np.minimum(houses[:, 4], 60) * 60])  # the tall ones apart: they are seen from far away
    got = cut(lo, hi, lambda i: len(i) <= 256 and nw[i].sum() <= PAGE and nr[i].sum() <= PAGE)
    houses = houses.copy()
    houses[:, 1] = ground(houses[:, 0], houses[:, 2])
    for i in got:
        h = houses[i]
        W = np.concatenate([ws[w0[j] : w0[j + 1]] for j in i])
        F = np.concatenate([rs[r0[j] : r0[j + 1]] for j in i])
        local = np.full(n, 0)
        local[i] = np.arange(len(i))
        a, b = walls[W].copy(), roofs[F].copy()
        a[:, 3] = (a[:, 3] & 0xFFFF0000) | local[wi[W]]
        b[:, 3] = (b[:, 3] & 0xFFFF0000) | local[ri[F]]
        x0, z0 = h[:, 0].min(), h[:, 2].min()
        row = np.zeros((), ROW)
        for k, v in dict(sort=1, layer=6, count=len(i), x=x0, z=z0, wide=max(h[:, 0].max() - x0, h[:, 2].max() - z0, 1), low=h[:, 1].min(), high=(h[:, 1] + h[:, 4]).max(), large=np.maximum(h[:, 3], h[:, 4] * 0.6).max(), least=0, walls=len(a), roofs=len(b), **{"from": h[:, 5].min(), "to": h[:, 6].max()}).items():
            row[k] = v
        raw = h.astype("<f4").tobytes() + a.astype("<u4").tobytes() + b.astype("<u4").tobytes()
        place["parcels"].append((row, np.frombuffer(raw, np.uint8).reshape(-1, 4).T.tobytes()))
    print(place["name"], "buildings", n, "in", len(got), "parcels, walls filled", round(len(walls) / len(got) / PAGE, 2))


def changes(place, a, houses, years, box):
    """How much is seen to change in each year in each cell of 2.5 km: the size of what comes and goes, in square metres."""
    first, last = place["years"]
    cell, ny = 2500.0, int(last - first)
    x0, z0, x1, z1 = box
    nx, nz = int(np.ceil((x1 - x0) / cell)), int(np.ceil((z1 - z0) / cell))
    out = np.zeros((nz, nx, ny), np.float32)

    def add(x, z, y, v):
        ok = (x >= x0) & (x < x0 + nx * cell) & (z >= z0) & (z < z0 + nz * cell) & (y >= first) & (y < last)
        np.add.at(out, (((z[ok] - z0) / cell).astype(int), ((x[ok] - x0) / cell).astype(int), (y[ok] - first).astype(int)), v[ok])

    k = a[:, 7].astype(int)
    size = RADIUS[k] ** 2 * a[:, 4] * (a[:, 5] + a[:, 6]) * np.where(TREE[k], 0.25, 1)
    for c in (8, 9):
        add(a[:, 0], a[:, 1], a[:, c], size)
    if houses is not None:
        v = 2 * houses[:, 3] ** 2 + 1.4 * houses[:, 3] * houses[:, 4]
        for c in (5, 6):
            add(houses[:, 0], houses[:, 2], houses[:, c], v)
    n = years.shape[0]
    X, Zz = np.meshgrid(np.linspace(x0, x1, n), np.linspace(z0, z1, n))
    area = (x1 - x0) * (z1 - z0) / n / n
    for c, w in ((0, 0.4), (1, 0.4), (2, 0.4)):
        add(X.ravel(), Zz.ravel(), years[..., c].ravel(), np.full(n * n, area * w))
    p = WORLD / place["name"] / "changes.gz"
    p.write_bytes(gzip.compress(np.round(np.log2(1 + out / 100) * 12).clip(0, 255).astype(np.uint8).tobytes(), 9, mtime=0))
    place["changes"] = {"file": p.name, "x": x0, "z": z0, "cell": cell, "nx": nx, "nz": nz, "first": first, "years": ny}
    whole = out.sum((0, 1))
    top = np.argsort(-ndimage.uniform_filter1d(whole, 5))[:200]
    print(place["name"], "changes most about", sorted({int(first + 10 * round(t / 10)) for t in top[:60]}))


def write(place):
    d = WORLD / place["name"]
    for f in d.glob("p*.gz"):
        f.unlink()
    rows = np.array([r for r, _ in place["parcels"]], ROW)
    total = 0
    for i, (_, raw) in enumerate(place.pop("parcels")):
        b = gzip.compress(raw, 9, mtime=0)
        (d / f"p{i}.gz").write_bytes(b)
        total += len(b)
    (d / "index.gz").write_bytes(gzip.compress(rows.tobytes(), 9, mtime=0))
    place["count"], place["row"] = len(rows), ROW.itemsize
    (d / "place.json").write_text(json.dumps(place))
    print(place["name"], len(rows), "parcels", round(total / 1e6, 1), "MB, index", (d / "index.gz").stat().st_size // 1000, "KB")


def bytes_of(years, first, step):
    return np.clip(np.round((years - first) / step), 0, 255).astype(np.uint8)


def first_shore(since, today, box, size):
    """How far inside the very first shore a spot is, in metres, without the steps of the map of years."""
    now = resample(today, box, box, since.shape[1])[:: 1] if since.shape[0] == since.shape[1] else None
    x, z = np.linspace(box[0], box[2], since.shape[1]), np.linspace(box[1], box[3], since.shape[0])
    i, j = (x - box[0]) / (box[2] - box[0]) * (today.shape[1] - 1), (z - box[1]) / (box[3] - box[1]) * (today.shape[0] - 1)
    now = ndimage.map_coordinates(today.astype(np.float32), np.meshgrid(j, i, indexing="ij"), order=1) if now is None else now
    land = (since < 1592) & (now > 128)
    d = (ndimage.distance_transform_edt(land) - ndimage.distance_transform_edt(~land)) * 8
    d = np.minimum(ndimage.gaussian_filter(d, 1.7), (now - 128) / 2 + 200 * (now > 254))
    return np.clip(128 + 2 * resample(d, box, box, size), 0, 255)


def streets_round(st, today, box, size):
    """The streets of the towns round Manhattan on the same map as those of Manhattan itself."""
    import pickle

    import around

    D = around.districts()
    x, z = np.meshgrid(np.linspace(box[0], box[2], size), np.linspace(box[1], box[3], size))
    inner = pickle.load(open(HERE / "years.pkl", "rb"))[3]
    here = ndimage.map_coordinates(inner.astype(np.float32), [(z - box[1]) / 20, (x - box[0]) / 20], order=1, mode="nearest") > 0.5
    w = ~here & (today > 128)
    out = st.astype(np.float32).copy()
    p = np.column_stack([x[w], z[w]])
    out[w] = np.clip(64 + 5 * np.concatenate([D.street(q) for q in np.array_split(p, 24)]), 0, 255)
    return out


def parks_round(years, box):
    """The parks and graveyards of those towns, in the map of years."""
    import shapely

    import around

    n = years.shape[0]
    x, z = np.meshgrid(np.linspace(box[0], box[2], n), np.linspace(box[1], box[3], n))
    for year, outline in around.PARKS:
        g = shapely.polygons(around.away(outline))
        x0, y0, x1, y1 = shapely.bounds(g)
        w = (x > x0) & (x < x1) & (z > y0) & (z < y1)
        if w.any():
            i = np.flatnonzero(w.ravel())[shapely.contains(g, shapely.points(np.column_stack([x[w], z[w]])))]
            years.reshape(-1, 3)[i, 2] = np.minimum(years.reshape(-1, 3)[i, 2], year)


def new_york():
    F, W = [-4200, -19200, 9000, 4000], [-40000, -40000, 40000, 40000]
    hf, hw = np.clip(np.load(HERE / "hf.npy"), 0, 500), np.clip(np.load(HERE / "hw.npy"), 0, 500)
    fine, wide = resample(hf, F, F, 1024), resample(hw, W, W, 512)
    pic = lambda n: np.asarray(Image.open(OUT / f"{n}.png"))
    sf, st, yf = pic("shore-fine").astype(np.float32), pic("streets").astype(np.float32), pic("years-fine").astype(np.float32) * 2 + 1600
    sw, yw = pic("shore-wide").astype(np.float32), pic("years-wide").astype(np.float32) * 2 + 1600
    Yf = np.stack([resample(yf[..., k], F, F, 1024) for k in range(3)], -1)
    Yw = np.stack([resample(yw[..., k], W, W, 1024) for k in range(3)], -1)
    parks_round(Yf, F), parks_round(Yw, W)
    place = {"name": "new-york", "title": "New York", "lon": -74.0060, "lat": 40.7128, "years": [1600, 2030], "fine": F, "wide": W, "year": [1600, 2], "slope": [6, 6], "maps": {}, "parcels": []}
    d, m = WORLD / "new-york", place["maps"]
    m["heights-fine"], m["heights-wide"] = save(d / "heights-fine.gz", np.round(fine / 0.02).astype(np.uint16)), save(d / "heights-wide.gz", np.round(wide / 0.02).astype(np.uint16))
    fine, wide = np.round(fine / 0.02) * 0.02, np.round(wide / 0.02) * 0.02
    since = np.load(HERE / "made.npy")
    # land that was always there takes the year of what was filled in next to it, so that the years go on evenly over the first shore
    away, (gi, gj) = ndimage.distance_transform_edt(since < 1592, return_indices=True)
    years = np.where((since < 1592) & (away * 8 < 90), since[gi, gj], since)
    code = np.clip((resample(years, F, F, 2048) - 1590) / 2, 0, 255)
    m["land-fine"] = save(d / "land-fine.gz", np.stack([resample(sf, F, F, 2048), streets_round(resample(st, F, F, 2048), resample(sf, F, F, 2048), F, 2048), code, first_shore(since, sf, F, 2048)], -1).round().astype(np.uint8))
    if ONLY_LAND:  # nothing else has changed
        old = json.loads((d / "place.json").read_text())
        old["maps"]["land-fine"] = m["land-fine"]
        (d / "place.json").write_text(json.dumps(old))
        return
    m["years-fine"] = save(d / "years-fine.gz", np.dstack([bytes_of(Yf, 1600, 2), np.zeros((1024, 1024), np.uint8)]))
    m["years-wide"] = save(d / "years-wide.gz", np.dstack([bytes_of(Yw, 1600, 2), np.clip(resample(sw, W, W, 1024), 0, 255).round().astype(np.uint8)]))
    m["relief-fine"] = save(d / "relief-fine.gz", relief(ndimage.gaussian_filter(fine, 0.7), 13200 / 1023, 23200 / 1023, 6))
    m["relief-wide"] = save(d / "relief-wide.gz", relief(wide, 80000 / 511, 80000 / 511, 6))
    g = Ground(fine, F, wide, W)
    t = np.fromfile(OUT / "things.bin", np.dtype([("x", "<f4"), ("z", "<f4"), ("y", "<i2"), ("from", "<u2"), ("to", "<u2"), ("turn", "u1"), ("sx", "u1"), ("sy", "u1"), ("sz", "u1"), ("sort", "u1"), ("own", "u1")]))
    k = t["sort"].astype(int)
    x, z = t["x"].astype(float), t["z"].astype(float)
    y = np.where(t["y"] != -32768, t["y"] * 0.02 - (x * x + z * z) / (2 * R), np.where(SHIP[k] | (k == NAMES.index("pier")), -(x * x + z * z) / (2 * R), g(x, z)))
    a = np.column_stack([x, z, y, t["turn"] / 256 * 2 * np.pi, t["sx"] / 100, t["sy"] / 100, t["sz"] / 100, k, np.where(t["from"] == 0, -1e6, 1500 + t["from"] / 100), np.where(t["to"] == 65535, 1e6, 1500 + t["to"] / 100), t["own"] / 255.99])
    houses = np.fromfile(OUT / "houses.bin", np.float32).reshape(-1, 12)
    # nothing stands before there is land under it
    land = lambda x, z: np.where((x > F[0]) & (x < F[2]) & (z > F[1]) & (z < F[3]), since[np.clip((z - F[1]) / 8, 0, since.shape[0] - 1).round().astype(int), np.clip((x - F[0]) / 8, 0, since.shape[1] - 1).round().astype(int)], 1590)
    dry = ~(SHIP[k] | (k == NAMES.index("pier")))
    first = land(a[:, 0], a[:, 1])
    a[:, 8] = np.where(dry & (first > 1591), np.maximum(a[:, 8], first + 2 + 2 * a[:, 10]), a[:, 8])
    a = a[a[:, 9] > a[:, 8] + 1]
    first = land(houses[:, 0], houses[:, 2])
    houses[:, 5] = np.where(first > 1591, np.maximum(houses[:, 5], first + 2), houses[:, 5])
    walls, roofs = np.fromfile(OUT / "walls.bin", np.uint32).reshape(-1, 4), np.fromfile(OUT / "roofs.bin", np.uint32).reshape(-1, 4)
    things(place, a, 1500, 1600, 2030)
    buildings(place, houses, walls, roofs, g)
    changes(place, a, houses, Yf, F)
    write(place)


def rome():
    D = Path("/tmp/hkp-engines/public/rome")
    raw = np.fromfile(D / "ground.bin", np.float32)
    n = 513
    hf, hw = raw[: n * n].reshape(n, n), raw[n * n :].reshape(n, n)
    FH, WH = 2304.0, 14336.0
    F, W = [-FH, -FH, FH, FH], [-WH, -WH, WH, WH]
    # the wider map reaches out to where the map of 640 km takes over
    dates = [-100, 0, 100, 200, 300, 400]

    def years(which):
        c = np.stack([np.asarray(Image.open(D / f"{which}{y}.png")).astype(np.float32) / 255 for y in dates])  # date, row, column, (wood, field, town)
        wood, town = c[..., 0], np.stack([ndimage.gaussian_filter(q, 0.8) for q in c[..., 2]])

        def crossing(v, up, never, before):
            """The first year in which v passes a half, upwards or downwards."""
            out = np.full(v.shape[1:], float(never))
            s = v > 0.5 if up else v < 0.5
            for i in range(len(dates) - 1, 0, -1):
                now = s[i] & ~s[i - 1]
                f = np.clip((0.5 - v[i - 1]) / np.where(np.abs(v[i] - v[i - 1]) < 1e-3, 1e-3, v[i] - v[i - 1]), 0, 1)
                out = np.where(now, dates[i - 1] + f * (dates[i] - dates[i - 1]), out)
            return np.where(s[0], before, out)

        came = crossing(town, True, 437, -200)
        gone = np.full(town.shape[1:], 437.0)
        for i in range(1, len(dates)):
            back = (town[i] < 0.5) & (town[i - 1] >= 0.5)
            f = np.clip((town[i - 1] - 0.5) / np.maximum(town[i - 1] - town[i], 1e-3), 0, 1)
            gone = np.where(back & (gone > 436), dates[i - 1] + f * (dates[i] - dates[i - 1]), gone)
        return np.stack([came, crossing(wood, False, 437, -200), gone], -1)

    Yf, Yw = years("fine"), years("wide")
    bf, bw = np.asarray(Image.open(D / "fine-bank.png")).astype(np.float32), np.asarray(Image.open(D / "wide-bank.png")).astype(np.float32)
    up = lambda a, size: np.stack([resample(a[..., k], F, F, size) for k in range(3)], -1)
    fine, wide = resample(hf, F, F, 1024, 3), resample(hw, W, W, 512, 1)
    base = 60.0  # some of the ground lies below the sea in the record of heights
    fine, wide = np.round((fine + base) / 0.02) * 0.02 - base, np.round((wide + base) / 0.02) * 0.02 - base
    T = 0.1745
    x, z = np.meshgrid(np.linspace(-FH, FH, 2048), np.linspace(-FH, FH, 2048))
    u, v = x * np.cos(T) - z * np.sin(T), -x * np.sin(T) - z * np.cos(T)  # along and across the streets, north up
    away = lambda q, step, at, half: np.abs((q - at + step / 2) % step - step / 2) - half
    street = np.minimum(away(u, 80, -68.75, 2.5), away(v, 43, -38, 2.5))
    place = {"name": "rome", "title": "Rome", "lon": 12.4922, "lat": 41.8902, "years": [-100, 400], "fine": F, "wide": W, "year": [-200, 2.5], "slope": [6, 6], "base": -base, "dry": 1, "maps": {}, "parcels": []}
    d, m = WORLD / "rome", place["maps"]
    m["heights-fine"], m["heights-wide"] = save(d / "heights-fine.gz", np.round((fine + base) / 0.02).astype(np.uint16)), save(d / "heights-wide.gz", np.round((wide + base) / 0.02).astype(np.uint16))
    m["land-fine"] = save(d / "land-fine.gz", np.stack([np.clip(128 + (resample(bf, F, F, 2048) - 64) * 2, 0, 255), np.clip(64 + 5 * street, 0, 255), street * 0, street * 0], -1).round().astype(np.uint8))
    m["years-fine"] = save(d / "years-fine.gz", np.dstack([bytes_of(up(Yf, 1024), -200, 2.5), np.zeros((1024, 1024), np.uint8)]))
    m["years-wide"] = save(d / "years-wide.gz", np.dstack([bytes_of(up(Yw, 1024), -200, 2.5), np.clip(128 + (resample(bw, W, W, 1024) - 64) * 4 * 0.25, 0, 255).round().astype(np.uint8)]))
    m["relief-fine"] = save(d / "relief-fine.gz", relief(ndimage.gaussian_filter(fine, 1.2), 2 * FH / 1023, 2 * FH / 1023, 6))
    m["relief-wide"] = save(d / "relief-wide.gz", relief(wide, 2 * WH / 511, 2 * WH / 511, 6))
    g = Ground(fine, F, wide, W)
    b = np.fromfile(D / "block.bin", np.float32).reshape(-1, 12).astype(float)
    shift = NAMES.index("insula1")
    a = np.column_stack([b[:, 0], b[:, 2], g(b[:, 0], b[:, 2]), b[:, 3], b[:, 4:7], b[:, 7] + shift, np.where(b[:, 8] <= -99.5, -1e6, b[:, 8]), np.where(b[:, 9] >= 399.5, 1e6, b[:, 9]), b[:, 10]])
    things(place, a, -150, -100, 400, 100, 0.02)
    changes(place, a, None, up(Yf, 1024), F)
    write(place)


if __name__ == "__main__":
    ONLY_LAND = "land" in sys.argv
    for name in [a for a in sys.argv[1:] if a != "land"] or ["new-york", "rome"]:
        {"new-york": new_york, "rome": rome}[name]()
