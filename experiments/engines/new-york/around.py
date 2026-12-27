"""The towns round Manhattan: which way their streets run, their wide roads, parks and graveyards. From the map, put down by hand: the
bearings are right to a few degrees, the outlines to about a hundred metres. What stands along the streets is made up.
"""
from common import FINE, HERE, OUT, WIDE, flat, np
from blocks import Districts

# lon, lat, the bearing of the streets that the houses look on, length and depth of a block, widths of the streets along and across
SPOTS = [
    (-73.9950, 40.6935, 22, 192, 50, 15, 18), (-74.0010, 40.6810, 119, 192, 50, 16, 20), (-73.9750, 40.6900, 9, 192, 50, 16, 20), (-73.9500, 40.6870, 98, 224, 50, 17, 22),
    (-73.9450, 40.6735, 95, 224, 52, 17, 24), (-73.9800, 40.6700, 124, 224, 50, 17, 24), (-74.0080, 40.6480, 130, 224, 50, 17, 24), (-73.9610, 40.7105, 118, 192, 48, 16, 20),
    (-73.9530, 40.7195, 125, 192, 50, 16, 20), (-73.9420, 40.7110, 83, 192, 48, 16, 18), (-73.9530, 40.7300, 75, 224, 50, 16, 20), (-73.9250, 40.6970, 37, 224, 50, 16, 22),
    (-73.9020, 40.7040, 50, 192, 50, 16, 20), (-73.9490, 40.7440, 118, 192, 50, 17, 20), (-73.9250, 40.7660, 35, 224, 50, 17, 22), (-73.9180, 40.7440, 8, 192, 52, 17, 24),
    (-73.8800, 40.7520, 10, 192, 52, 17, 24), (-73.8950, 40.7220, 35, 192, 54, 17, 22), (-73.9580, 40.6470, 5, 224, 54, 18, 24), (-73.9200, 40.6600, 168, 224, 52, 17, 22),
    (-73.8850, 40.6680, 168, 192, 52, 17, 20), (-73.9900, 40.6330, 131, 224, 52, 18, 24), (-74.0250, 40.6300, 115, 224, 54, 18, 24), (-73.9950, 40.6100, 137, 224, 54, 18, 24),
    (-73.9550, 40.6130, 175, 224, 54, 18, 24), (-74.0440, 40.7200, 107, 192, 48, 16, 20), (-74.0305, 40.7440, 13, 192, 48, 17, 20), (-74.0520, 40.7480, 120, 192, 48, 16, 20),
    (-74.0750, 40.7080, 124, 192, 50, 16, 20), (-74.0250, 40.7750, 118, 192, 48, 16, 20), (-74.1150, 40.6680, 122, 192, 50, 16, 20), (-73.9230, 40.8100, 117, 192, 48, 16, 22),
    (-73.9130, 40.8420, 22, 224, 50, 17, 22), (-73.8700, 40.8350, 158, 192, 52, 17, 22), (-74.0950, 40.6360, 140, 192, 54, 16, 20), (-74.1700, 40.7350, 118, 192, 52, 17, 22),
    (-73.8300, 40.7650, 20, 192, 54, 17, 22), (-73.8450, 40.7200, 45, 192, 54, 17, 24), (-73.8300, 40.6850, 160, 192, 54, 17, 22), (-74.2100, 40.6650, 130, 192, 54, 17, 22),
]
ROADS = [  # a line of lon and lat, and its width
    ([(-73.9855, 40.6995), (-73.9770, 40.6840), (-73.9700, 40.6738), (-73.9626, 40.6625), (-73.9590, 40.6500), (-73.9465, 40.6310)], 30), ([(-73.9995, 40.6912), (-73.9780, 40.6845), (-73.9500, 40.6785), (-73.9100, 40.6765), (-73.8700, 40.6850)], 32),
    ([(-73.9895, 40.6925), (-73.9780, 40.6872), (-73.9500, 40.6805), (-73.9100, 40.6790)], 24), ([(-73.9675, 40.7105), (-73.9500, 40.7060), (-73.9300, 40.6960), (-73.9045, 40.6785)], 28), ([(-73.9800, 40.6935), (-73.9500, 40.6945), (-73.9200, 40.6995), (-73.8900, 40.7000)], 24),
    ([(-73.9540, 40.7215), (-73.9640, 40.7090), (-73.9560, 40.6900), (-73.9540, 40.6700), (-73.9560, 40.6500)], 24), ([(-73.9690, 40.6735), (-73.9300, 40.6690)], 60), ([(-73.9775, 40.6840), (-73.9895, 40.6700), (-74.0060, 40.6500), (-74.0230, 40.6340)], 36),
    ([(-73.9390, 40.7480), (-73.9000, 40.7390), (-73.8700, 40.7320), (-73.8300, 40.7100)], 50), ([(-73.9370, 40.7510), (-73.9000, 40.7560), (-73.8400, 40.7620)], 34), ([(-73.9300, 40.8180), (-73.9150, 40.8360), (-73.8870, 40.8720)], 50), ([(-74.0750, 40.7060), (-74.0590, 40.7400), (-74.0300, 40.7780)], 30),
    ([(-73.9555, 40.7376), (-73.9500, 40.7240), (-73.9440, 40.7090)], 22), ([(-74.0310, 40.7360), (-74.0245, 40.7540)], 24),
]
PARKS = [  # the year from which it was open ground for good, and its outline
    (1867, [(-73.9695, 40.6728), (-73.9650, 40.6640), (-73.9625, 40.6600), (-73.9620, 40.6540), (-73.9700, 40.6505), (-73.9745, 40.6530), (-73.9795, 40.6610)]), (1838, [(-73.9950, 40.6605), (-73.9855, 40.6545), (-73.9800, 40.6490), (-73.9890, 40.6445), (-73.9985, 40.6480), (-74.0020, 40.6545)]),
    (1847, [(-73.9775, 40.6930), (-73.9735, 40.6928), (-73.9732, 40.6900), (-73.9772, 40.6899)]), (1903, [(-73.9545, 40.7205), (-73.9510, 40.7230), (-73.9480, 40.7205), (-73.9515, 40.7182)]), (1849, [(-73.9010, 40.6865), (-73.8900, 40.6830), (-73.8700, 40.6920), (-73.8760, 40.6980), (-73.8950, 40.6930)]),
    (1848, [(-73.9350, 40.7370), (-73.9250, 40.7295), (-73.9220, 40.7350), (-73.9300, 40.7400)]), (1846, [(-73.9080, 40.7360), (-73.8990, 40.7330), (-73.8990, 40.7270), (-73.9070, 40.7290)]), (1939, [(-73.8530, 40.7560), (-73.8390, 40.7560), (-73.8330, 40.7330), (-73.8420, 40.7220), (-73.8500, 40.7330)]),
    (1888, [(-73.8900, 40.8950), (-73.8780, 40.8950), (-73.8760, 40.8500), (-73.8850, 40.8480)]), (1888, [(-73.8980, 40.9100), (-73.8800, 40.9050), (-73.8900, 40.8850), (-73.9000, 40.8850)]), (1905, [(-74.0850, 40.7260), (-74.0780, 40.7280), (-74.0800, 40.7210), (-74.0870, 40.7220)]),
]


def away(points):
    a = np.array(points)
    return np.column_stack(flat(a[:, 0], a[:, 1]))


def districts():
    rows = [(*away([s[:2]])[0], *s[2:]) for s in SPOTS]
    return Districts(rows, [(away(p), w) for p, w in ROADS], [away(p) for _, p in PARKS])


def towns(shore, edge, inner, S, rng):
    """What stands in them: three rows of houses to a block and side, works along the water, blocks of flats later, and the towers of today."""
    D = districts()
    p = D.plots(64, 9000, rng)
    xz, turn = p[:, :2], p[:, 2]
    e = edge.at(*xz.T)
    ok = (np.abs(xz) < WIDE - 500).all(1) & (e < 1995) & (shore.at(*xz.T) > 34) & ~inner(xz)
    far = np.hypot(xz[:, 0], np.maximum(0, np.abs(xz[:, 1] + 6000) - 9000))
    ok &= far < 13500
    p = p[ok]
    ok = D.clear(p[:, :2], p[:, 2], 31, 22)
    for a in (-32, 32):
        for b in (-22, 22):
            c, s = np.cos(p[:, 2]), np.sin(p[:, 2])
            ok &= shore.at(p[:, 0] + c * a + s * b, p[:, 1] - s * a + c * b) > 12
    p = p[ok]
    xz, turn, n = p[:, :2], p[:, 2], len(p)
    e, d, q = edge.at(*xz.T), shore.at(*xz.T), rng.random((n, 5))
    g = np.random.default_rng(3).random((4096, 5))[(p[:, 4].astype(np.int64) % 4096)]  # the houses of a block have much in common
    f = e + 9 * g[:, 0] + 5 * q[:, 0]
    river = (d < 230) & (np.hypot(xz[:, 0] - 1500, xz[:, 1] + 500) < 9000)
    high = (0.72 + 0.2 * g[:, 1] + 0.14 * q[:, 1]) * np.where(e < 1880, 1.12, np.where(e < 1920, 1.0, 0.74))
    first = np.column_stack([xz, turn + (q[:, 2] < 0.5) * np.pi, np.full(n, 0.985), high, 0.97 + 0.06 * q[:, 4], np.full(n, S["rows"]), f, np.full(n, 9999.0), g[:, 3] * 0.75 + q[:, 3] * 0.25])
    # works along the water from the years of steam on, and what took their place
    w = river & (q[:, 4] < 0.62) & (f < 1930)
    y = np.maximum(f + 6, 1845 + 55 * g[:, 2] + 12 * q[:, 2])
    first[w, 8] = y[w] - 0.8
    stop = np.where(g[:, 4] < 0.55, 1962 + 48 * g[:, 1] + 6 * q[:, 1], 9999.0)
    works = np.column_stack([xz, turn + (q[:, 2] < 0.5) * np.pi, 1.05 + 0.3 * q[:, 0], 0.8 + 0.75 * q[:, 1] ** 1.5, 1.0 + 0.25 * q[:, 3], np.full(n, S["factory"]), y, stop, q[:, 2]])[w]
    late = w & (stop < 9000) & (q[:, 3] < 0.5)
    new = np.column_stack([xz, turn, 0.9 + 0.25 * q[:, 0], 0.35 + 0.75 * q[:, 1] ** 1.4, 0.9 + 0.2 * q[:, 2], np.where(q[:, 3] < 0.22, S["tower"], S["flats"]), stop + 3 + 9 * q[:, 4], np.full(n, 9999.0), q[:, 1]])[late]
    # blocks of flats from the 1920s on, in place of whole blocks of houses
    b = ~w & (g[:, 4] < 0.1) & (e < 1950)
    y = np.maximum(f + 25, 1922 + 45 * g[:, 2])
    first[b, 8] = y[b] - 0.8
    flats = np.column_stack([xz, turn, 0.94 + 0.12 * q[:, 0], 0.7 + 0.8 * g[:, 1] ** 2, 0.95 + 0.1 * q[:, 3], np.full(n, S["flats"]), y + 2 * q[:, 1], np.full(n, 9999.0), q[:, 2]])[b]
    out = [first, works, new, flats]
    for lon, lat, m, spread, tall in ((-74.0345, 40.7185, 46, 520, 150), (-73.9440, 40.7485, 40, 430, 150), (-73.9835, 40.6925, 44, 480, 140), (-73.9620, 40.7195, 16, 420, 95), (-74.0300, 40.7420, 10, 500, 60)):
        c = away([(lon, lat)]) + rng.normal(0, spread, (m, 2))
        t = shore.at(*c.T) > 25
        c, r = c[t], rng.random((t.sum(), 5))
        i, _ = D.whose(c)
        out.append(np.column_stack([c, np.arctan2(-D.u[i, 1], D.u[i, 0]), 0.8 + 0.4 * r[:, 0], tall * (0.35 + 0.9 * r[:, 1] ** 1.6) / 100, 0.8 + 0.4 * r[:, 2], np.full(len(c), S["tower"]), 1986 + 36 * r[:, 3] ** 0.7, np.full(len(c), 9999.0), r[:, 4]]))
    # the towers stand where something else stood: that goes
    return np.concatenate(out), D


def trees(D, shore, edge, inner, S, rng):
    """In the parks, and now and then in a yard."""
    import shapely

    out = []
    for year, outline in PARKS:
        g = shapely.polygons(away(outline))
        x0, y0, x1, y1 = shapely.bounds(g)
        n = int((x1 - x0) * (y1 - y0) / 420)
        p = np.column_stack([rng.uniform(x0, x1, n), rng.uniform(y0, y1, n)])
        p = p[shapely.contains(g, shapely.points(p)) & (shore.at(*p.T) > 8)]
        r = rng.random((len(p), 4))
        size = 0.6 + 0.5 * r[:, 0]
        out.append(np.column_stack([p, r[:, 1] * 6.28, size, size, size, np.where(r[:, 2] < 0.6, S["tree"], S["tree2"]), np.minimum(year, 1600 + 400 * r[:, 3]), np.full(len(p), 9999.0), r[:, 2]]))
    return np.concatenate(out)


def piers(shore, inner, S, rng):
    """Piers on the other shores of the harbour, from about 1850 to about 1975, square to the shore."""
    from scipy import ndimage

    s = shore.a
    soft = ndimage.gaussian_filter(s, 4)
    gz, gx = np.gradient(soft, shore.step)
    j, i = np.nonzero(np.abs(soft) < 0.6 * shore.step)
    p = np.column_stack([shore.box[0] + i * shore.step, shore.box[1] + j * shore.step]).astype(float)
    n = -np.column_stack([gx[j, i], gz[j, i]])
    n /= np.maximum(np.hypot(*n.T), 1e-6)[:, None]
    lines = [away(q) for q in ([(-74.0200, 40.6620), (-74.0130, 40.6800), (-74.0010, 40.6960), (-73.9900, 40.7050), (-73.9720, 40.7100), (-73.9620, 40.7250), (-73.9620, 40.7440)], [(-74.0600, 40.6900), (-74.0330, 40.7150), (-74.0240, 40.7400), (-74.0200, 40.7600), (-74.0050, 40.7850)])]
    import shapely

    near = np.min([shapely.distance(shapely.points(p), shapely.linestrings(q)) for q in lines], axis=0) < 420
    p, n = p[near], n[near]
    west = p[:, 0] < -1000
    ok = ~inner(p) & (shore.at(*(p + n * 190).T) < -40) & (shore.at(*(p + n * 90).T) < -20)
    p, n, west = p[ok], n[ok], west[ok]
    got, out = np.zeros((0, 2)), []
    for k in np.lexsort((p[:, 0] // 40, p[:, 1] // 40)):
        if len(got) and np.hypot(*(got - p[k]).T).min() < 74:
            continue
        got = np.vstack([got, p[k]])
        r = rng.random(4)
        if r[0] < 0.1:
            continue
        out.append([*(p[k] + n[k] * 4), np.arctan2(*n[k]) + np.pi, 0.85 + 0.35 * r[1], 1.0, (0.8 + 0.4 * r[2]) * (1.15 if west[k] else 0.62), S["pier"], 1850 + 32 * r[2], 1958 + 24 * r[3], r[1]])
    return np.array(out)
