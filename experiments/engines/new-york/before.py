"""What stood in New York before today's buildings, and round them: houses, woods, piers, the towns across the rivers. As one list of
things, each with a place, a size and the years it stood.

Nobody has a list of every house that was ever pulled down. The places come from the real streets and from when the town reached them,
and what stood there follows the time: houses of wood, rows of brick, brownstones, tenements, lofts. So single houses are made up, and
the town as a whole is as large, as high and as dense as is known.
"""
import gzip
import pickle

from common import FINE, HERE, OUT, WIDE, flat, np
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage

import around
from streets import lines
from years import ACROSS, ALONG

SORTS = ["wooden", "farm", "federal", "brownstone", "tenement", "loft", "office", "factory", "pier", "rows", "flats", "tower", "tree", "tree2", "tank", "sloop", "ship", "steamer", "liner", "freighter", "wigwam", "barn"]
S = {n: i for i, n in enumerate(SORTS)}
rng = np.random.default_rng(5)


class Map:
    def __init__(self, a, box, step):
        self.a, self.box, self.step = a, box, step

    def at(self, x, z):
        i = np.clip(((np.asarray(z) - self.box[1]) / self.step).round().astype(int), 0, self.a.shape[0] - 1)
        j = np.clip(((np.asarray(x) - self.box[0]) / self.step).round().astype(int), 0, self.a.shape[1] - 1)
        return self.a[i, j]


def today():
    """The year of the building that stands on each spot now, and 0 where there is none."""
    b, kept = pickle.load(open(HERE / "buildings.pkl", "rb")), np.fromfile(OUT / "houses.bin", np.float32).reshape(-1, 12)
    im = Image.new("I", ((FINE[2] - FINE[0]) // 4 + 1, (FINE[3] - FINE[1]) // 4 + 1), 0)
    d = ImageDraw.Draw(im)
    for q, k in zip(b, kept):
        for part in q["parts"]:
            d.polygon([tuple(v) for v in (shapely.get_coordinates(part.exterior) - [FINE[0], FINE[1]]) / 4], fill=int(k[5]))
    return np.asarray(im)


def rows():
    """A place for a house every 7.6 metres along both sides of each street, as the lots of the city are."""
    out = []
    for p, wide, name in lines():
        for a, b in zip(p[:-1], p[1:]):
            d = b - a
            long = np.hypot(*d)
            n = int(long / 7.62)
            if n < 1:
                continue
            t = (np.arange(n) + 0.5) / n
            d = d / long
            out.append(np.column_stack([a + d * (t * long)[:, None], np.tile(d, (n, 1)), np.full(n, wide / 2 + 4.4)]))
    p = np.concatenate(out)
    both = np.concatenate([np.column_stack([p, np.full(len(p), s)]) for s in (1, -1)])
    return both  # x, z, along x, along z, from the middle to the front, which side


def houses(M, edge, street, shore):
    r = rows()
    d, side = r[:, 2:4], r[:, 5]
    out = np.column_stack([-d[:, 1], d[:, 0]]) * side[:, None]  # away from the street
    front = r[:, 0:2] + out * r[:, 4:5]
    mid = front + out * 6.5
    e = edge.at(*mid.T)
    now, near = M["now"].at(*mid.T), M["near"].at(*mid.T)
    ok = (street.at(*mid.T) > 9.0) & (shore.at(*mid.T) > 6) & (e < 2100)
    # superblocks of today had streets of their own once, which are gone: fill them on the lie of the grid
    u, v = np.meshgrid(np.arange(-1500, 20000, 7.62), np.arange(-3000, 4000, 31), indexing="ij")
    extra = (u[..., None] * ALONG + v[..., None] * ACROSS).reshape(-1, 2)
    keep = (street.at(*extra.T) > 38) & (shore.at(*extra.T) > 20) & (edge.at(*extra.T) < 2100) & (M["now"].at(*extra.T) == 0) & M["inner"].at(*extra.T)
    extra = extra[keep]
    es = np.where(rng.random(len(extra)) < 0.5, 1, -1)
    front, out = np.concatenate([front[ok], extra - ACROSS * es[:, None] * 6.5]), np.concatenate([out[ok], ACROSS * es[:, None]])
    e, now, near = np.concatenate([e[ok], edge.at(*extra.T)]), np.concatenate([now[ok], np.zeros(len(extra))]), np.concatenate([near[ok], M["near"].at(*extra.T)])
    n = len(e)
    end = np.where(now > 0, now, np.where((near > 0) & (rng.random(n) < 0.75), np.maximum(near, 1930 + 30 * rng.random(n)), 1932 + 34 * rng.random(n)))
    s, b = front @ ALONG, front @ ACROSS
    busy = ((s < 700) | ((np.abs(s - 6300) < 1500) & (np.abs(b + 300) < 900))) & (rng.random(n) < 0.75)
    work = ((s > 300) & (s < 2700) & (np.abs(b) < 700)) | (np.abs(s - 4300) < 900) & (np.abs(b + 200) < 700)
    t = e + rng.random(n) ** 1.5 * 24
    got = []
    group = np.arange(n) // 5  # neighbours are built together
    for turn in range(5):
        alive = t < end - 3
        if not alive.any():
            break
        i = np.flatnonzero(alive)
        ti, q = t[i], np.random.default_rng(100 + turn).random((group.max() + 1, 4))[group[i]]
        kind = np.select([ti < 1792, ti < 1836, ti < 1874], [S["wooden"], S["federal"], S["brownstone"]], np.where(work[i], S["loft"], S["tenement"]))
        kind = np.where((ti >= 1886) & busy[i], S["office"], kind)
        life = np.select([ti < 1792, ti < 1836, ti < 1874], [35 + 45 * q[:, 0], 28 + 45 * q[:, 0], 35 + 60 * q[:, 0]], 60 + 60 * q[:, 0])
        stop = np.minimum(ti + life, end[i] - 0.8 - 1.5 * q[:, 1])
        stop = np.where(end[i] - stop < 14, end[i] - 0.8, stop)
        own = rng.random((len(i), 3))
        # office buildings take three lots, lofts two
        wide = np.where(kind == S["office"], 3, np.where(kind == S["loft"], 2, 1))
        take = i % wide == 0
        size = np.column_stack([np.where(kind == S["wooden"], 0.8 + 0.3 * own[:, 0], 1.0), np.select([kind == S["wooden"], kind == S["federal"], kind == S["brownstone"], kind == S["tenement"], kind == S["loft"]], [0.8 + 0.45 * own[:, 1], 0.86 + 0.26 * q[:, 2], 0.84 + 0.28 * q[:, 2], 0.82 + 0.3 * q[:, 2], 0.7 + 0.5 * q[:, 2]], 0.6 + 0.9 * q[:, 2]), 0.85 + 0.25 * own[:, 2]])
        a = np.arctan2(out[i, 0], out[i, 1])  # the turn about the upright, so that the front looks to the street
        got.append(np.column_stack([front[i], a + np.pi, size, kind, ti, stop, rng.random(len(i))])[take])
        t[i] = stop + 0.6 + 1.2 * q[:, 3]
    return np.concatenate(got)


def woods(M, edge, cut, park, shore, street):
    """Trees: the old wood until it was cut, what was left between the fields, and the parks."""
    step = 13.0
    x, z = np.meshgrid(np.arange(FINE[0], FINE[2], step), np.arange(FINE[1], FINE[3], step))
    p = np.column_stack([x.ravel(), z.ravel()]) + rng.uniform(-6, 6, (x.size, 2))
    p = p[shore.at(*p.T) > 5]
    inner, c, e, k = M["inner"].at(*p.T), cut.at(*p.T), edge.at(*p.T), park.at(*p.T)
    q = rng.random((len(p), 4))
    far = np.hypot(*(p - [300, -6000]).T)
    keep = (inner & (q[:, 0] < 0.9)) | (q[:, 0] < np.clip(0.42 - far / 24000, 0.05, 0.3))
    p, c, e, k, q, inner = p[keep], c[keep], e[keep], k[keep], q[keep], inner[keep]
    wild = q[:, 1] < 0.12  # stays between the fields until the town comes
    stop = np.where(wild, np.maximum(e - 25 * q[:, 2], c + 4), c - 8 + 16 * q[:, 2])
    tall = 0.75 + 0.6 * q[:, 3]
    first = np.column_stack([p, q[:, 2] * 6.28, tall, tall * (0.9 + 0.25 * q[:, 1]), tall, np.where(q[:, 0] * 7 % 1 < 0.5, S["tree"], S["tree2"]), np.full(len(p), 1500.0), stop, q[:, 0]])
    g = (k > 0) & (rng.random(len(p)) < 0.6)
    size = 0.6 + 0.45 * q[g, 3]
    later = np.column_stack([p[g], q[g, 1] * 6.28, size, size, size, np.where(q[g, 0] * 5 % 1 < 0.6, S["tree"], S["tree2"]), k[g] + 4 + 30 * q[g, 1], np.full(g.sum(), 9999.0), q[g, 2]])
    return np.concatenate([first, later])


def across(shore, edge, inner, M):
    """The towns round Manhattan, one thing to half a block."""
    a = np.radians(12)
    u, v = np.meshgrid(np.arange(-26000, 26000, 82), np.arange(-26000, 26000, 64))
    p = np.column_stack([(u * np.cos(a) - v * np.sin(a)).ravel(), (u * np.sin(a) + v * np.cos(a)).ravel() - 5000])
    p += rng.uniform(-4, 4, p.shape)
    far = np.hypot((p @ ACROSS) / 1.0, np.maximum(0, np.abs(p @ ALONG - 7000) - 9000))
    ok = (np.abs(p) < WIDE - 500).all(1) & (shore.at(*p.T) > 45) & (far < 12000) & (edge.at(*p.T) < 1995)
    p, far = p[ok], far[ok]
    ok = ~M["inner"].at(*p.T) | (p[:, 0] < FINE[0]) | (p[:, 0] > FINE[2]) | (p[:, 1] < FINE[1]) | (p[:, 1] > FINE[3])
    p = p[ok]
    e, q = edge.at(*p.T), rng.random((len(p), 5))
    f = e + 14 * q[:, 0]
    high = (0.7 + 0.35 * q[:, 1]) * np.where(e < 1880, 1.15, np.where(e < 1920, 1.0, 0.75))
    first = np.column_stack([p, np.full(len(p), a) + (q[:, 2] < 0.5) * np.pi, 0.94 + 0.1 * q[:, 3], high, 0.9 + 0.15 * q[:, 4], np.full(len(p), S["rows"]), f, np.full(len(p), 9999.0), q[:, 3]])
    # blocks of flats from the 1920s on, in place of some of them
    g = (q[:, 4] < 0.16) & (e < 1950)
    y = np.maximum(f + 25, 1922 + 45 * q[:, 2])
    first[g, 8] = y[g] - 0.8
    flats = np.column_stack([p, np.full(len(p), a), 0.9 + 0.2 * q[:, 0], 0.7 + 0.9 * q[:, 1] ** 2, 0.9 + 0.2 * q[:, 3], np.full(len(p), S["flats"]), y, np.full(len(p), 9999.0), q[:, 2]])[g]
    out = [first, flats]
    for lon, lat, n, spread, high in ((-74.0345, 40.7185, 46, 520, 150), (-73.9440, 40.7485, 40, 430, 150), (-73.9835, 40.6925, 44, 480, 140), (-73.9620, 40.7195, 16, 420, 95), (-74.0300, 40.7420, 10, 500, 60)):
        c = np.column_stack(flat(np.full(n, lon), np.full(n, lat))) + rng.normal(0, spread, (n, 2)) @ np.column_stack([ACROSS, ALONG]).T
        ok = shore.at(*c.T) > 25
        c, r = c[ok], rng.random((ok.sum(), 5))
        out.append(np.column_stack([c, np.full(len(c), a), 0.8 + 0.4 * r[:, 0], high * (0.35 + 0.9 * r[:, 1] ** 1.6) / 100, 0.8 + 0.4 * r[:, 2], np.full(len(c), S["tower"]), 1986 + 36 * r[:, 3] ** 0.7, np.full(len(c), 9999.0), r[:, 4]]))
    return np.concatenate(out)


def harbour(sdf):
    """Piers from about 1870 to about 1970, and ships: canvas first, then steam, then what sails today."""
    out = []
    land = shapely.from_wkb(np.load(HERE / "city.npy", allow_pickle=True)[0])
    parts = [g for b, n, g in ((b, n, shapely.from_wkb(g)) for b, n, g in np.load(HERE / "names.npy", allow_pickle=True)) if b == "Manhattan" and "Governors" not in n and "Randall" not in n and "Roosevelt" not in n]
    island = max(shapely.get_parts(shapely.buffer(shapely.buffer(shapely.union_all(parts), 60), -130)), key=shapely.area)
    ring = shapely.buffer(island, 70).exterior
    for t in np.arange(0, ring.length, 62):
        p, q = ring.interpolate(t), ring.interpolate(t + 2)
        p, d = np.array([p.x, p.y]), np.array([q.x - p.x, q.y - p.y]) / 2
        s, b = p @ ALONG, p @ ACROSS
        west = b < -200 + s * 0.0
        n = np.array([d[1], -d[0]])
        if island.contains(shapely.points(p + n * 90)):
            n = -n
        reach = (s < 6900) if west else (s < 4200)
        if not reach or sdf.at(*(p + n * 210)) > -20 or rng.random() < 0.12:
            continue
        r = rng.random(4)
        a = np.arctan2(n[0], n[1])
        long = (0.75 + 0.35 * r[0]) * (1.0 if west else 0.72)
        out.append([*(p + n * 8), a + np.pi, 0.8 + 0.35 * r[1], 1.0, long, S["pier"], 1862 + 26 * r[2] + max(0, s) / 260, 1956 + 24 * r[3], r[1]])
    piers = np.array(out)
    ships = []
    lane = [((-2600, 5200), (-900, 900)), ((-1500, 200), (300, -9000)), ((-1700, -300), (900, -11500)), ((600, 1500), (2900, -900)), ((-2200, 3600), (900, 2100)), ((-3000, 9000), (-1900, 3600)), ((3100, -1300), (3300, -4300))]
    for kind, f, t, many in (("sloop", 1625, 1885, 90), ("ship", 1650, 1895, 80), ("steamer", 1812, 1958, 110), ("liner", 1896, 1966, 16), ("freighter", 1958, 9999, 10), ("steamer", 1960, 9999, 26)):
        for _ in range(many):
            a, b = lane[rng.integers(len(lane))]
            k = rng.random()
            p = np.array(a) + (np.array(b) - a) * k + rng.normal(0, 170, 2)
            if sdf.at(*p) > -60:
                continue
            d = np.array(b) - a
            y = f + (min(t, 2020) - f) * rng.random() * 0.75
            ships.append([*p, np.arctan2(d[0], d[1]) + (rng.random() < 0.5) * np.pi, 1, 1, 1, S[kind], max(f, y - 25), min(t, y + 60), rng.random()])
    return piers, np.array(ships)


def tanks():
    t, kept = np.load(HERE / "tanks.npy"), np.fromfile(OUT / "houses.bin", np.float32).reshape(-1, 12)
    k = kept[t[:, 4].astype(int)]
    return np.column_stack([t[:, 0], t[:, 2], t[:, 3], np.ones((len(t), 3)) * (0.85 + 0.35 * rng.random((len(t), 1))), np.full(len(t), S["tank"]), k[:, 5] + 0.6, k[:, 6], rng.random(len(t))]), t[:, 1]


def pack(a, high):
    """20 bytes to a thing: where it stands, its turn, its size, its sort, its years and its own number. `high` is only for what does not stand on the ground."""
    b = np.zeros(len(a), np.dtype([("x", "<f4"), ("z", "<f4"), ("y", "<i2"), ("from", "<u2"), ("to", "<u2"), ("turn", "u1"), ("sx", "u1"), ("sy", "u1"), ("sz", "u1"), ("sort", "u1"), ("own", "u1")]))
    b["x"], b["z"] = a[:, 0], a[:, 1]
    b["y"] = high
    b["from"], b["to"] = np.clip((a[:, 7] - 1500) * 100, 0, 65535), np.clip((a[:, 8] - 1500) * 100, 0, 65535)
    b["turn"] = np.round((a[:, 2] % (2 * np.pi)) / (2 * np.pi) * 256) % 256
    for i, n in enumerate(("sx", "sy", "sz")):
        b[n] = np.clip(np.round(a[:, 3 + i] * 100), 1, 255)
    b["sort"], b["own"] = a[:, 6], a[:, 9] * 255.99
    return b


if __name__ == "__main__":
    e, c, k, inner, _ = pickle.load(open(HERE / "years.pkl", "rb"))
    edge, cut, park = Map(e, FINE, 20), Map(c, FINE, 20), Map(k, FINE, 20)
    now = today()
    gap, (gi, gj) = ndimage.distance_transform_edt(now[::2, ::2] == 0, return_indices=True)
    near = np.where(gap * 8 < 70, now[::2, ::2][gi, gj], 0)
    M = {"now": Map(now, FINE, 4), "near": Map(near, FINE, 8), "inner": Map(inner, FINE, 20)}
    street = Map((np.asarray(Image.open(OUT / "streets.png")).astype(float) - 64) / 5, FINE, 4)
    shore = Map((np.asarray(Image.open(OUT / "shore-fine.png")).astype(float) - 128) / 2, FINE, 4)
    wide = Map((np.asarray(Image.open(OUT / "shore-wide.png")).astype(float) - 128) * 4, (-WIDE, -WIDE, WIDE, WIDE), 20)
    wy = np.asarray(Image.open(OUT / "years-wide.png"))[..., 0].astype(float) * 2 + 1600
    h = houses(M, edge, street, shore)
    w = woods(M, edge, cut, park, shore, street)
    # the closer map of the shore where there is one
    inner_ = lambda p: M["inner"].at(*p.T) & (p[:, 0] > FINE[0]) & (p[:, 0] < FINE[2]) & (p[:, 1] > FINE[1]) & (p[:, 1] < FINE[3])
    o, D = around.towns(wide, Map(wy, (-WIDE, -WIDE, WIDE, WIDE), 80), inner_, S, rng)
    g = around.trees(D, wide, None, None, S, rng)
    p, s = harbour(wide)
    p = np.concatenate([p, around.piers(wide, inner_, S, rng)])
    t, ty = tanks()
    print("houses", len(h), np.bincount(h[:, 6].astype(int)), "trees", len(w), "across", len(o), "piers", len(p), "ships", len(s), "tanks", len(t))
    for y in (1660, 1700, 1776, 1800, 1840, 1880, 1900, 1930, 1960, 2020):
        a = (h[:, 7] <= y) & (h[:, 8] > y)
        kept = np.fromfile(OUT / "houses.bin", np.float32).reshape(-1, 12)
        print(y, "old houses", a.sum(), "of today", (kept[:, 5] <= y).sum())
    every = np.concatenate([h, w, o, g, p, s, t])
    high = np.concatenate([np.full(len(every) - len(t), -32768), np.round((ty + (t[:, 0] ** 2 + t[:, 1] ** 2) / (2 * 6371000)) / 0.02)])
    b = pack(every, high)
    b = b[np.argsort(b["sort"], kind="stable")]
    b.tofile(OUT / "things.bin")
    print("things", len(b), "bytes", b.nbytes, "packed", len(gzip.compress(b.tobytes(), 6)))
