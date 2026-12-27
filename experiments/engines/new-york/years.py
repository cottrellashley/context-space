"""When the town reached each spot, when its wood was cut down, and since when it is a park. As maps, in steps of two years from 1600.

How much of Manhattan was built on is known: 290 hectares in 1800, five times that in 1840, 1.5 % more a year until 1910, 4,000
hectares in 1910 and 4,466 today (Angel and Lamson-Hall, The Rise and Fall of Manhattan's Densities, 2014). Before 1800 it is
worked out from the number of people at the same 200 to a hectare. The town grew from the south, so the land is put in order from
there, a little earlier along the roads out of it. Around Manhattan the growth is only a guess from the distance.
"""
import json
import pickle

from common import FINE, HERE, KX, KZ, OUT, WIDE, flat, np, round_
import shapely
from PIL import Image
from scipy import ndimage

from ground import draw

T = np.radians(29)
ALONG, ACROSS = np.array([np.sin(T), -np.cos(T)]), np.array([np.cos(T), np.sin(T)])
BUILT = [(1625, 2), (1653, 17), (1664, 22), (1700, 45), (1730, 70), (1760, 115), (1776, 150), (1790, 175), (1800, 290), (1820, 640), (1840, 1450), (1860, 1950), (1880, 2620), (1900, 3480), (1910, 4000), (1930, 4260), (1951, 4466)]


def noise(shape, cells, seed):
    """Soft noise between -1 and 1 with so many cells across."""
    rng = np.random.default_rng(seed)
    n = (max(2, round(cells * shape[0] / shape[1])) + 3, cells + 3)
    big = ndimage.zoom(rng.uniform(-1, 1, n), (shape[0] / (n[0] - 3), shape[1] / (n[1] - 3)), order=3)
    return big[: shape[0], : shape[1]]


def lines(names):
    import csv, gzip
    csv.field_size_limit(10**9)
    out = []
    for r in csv.DictReader(gzip.open(HERE / "amr/data/source_snapshot/Centerline.csv.gz", "rt")):
        v = list(r.values())
        if any(str(x) in names for x in v[-5:]):
            g = shapely.from_wkt(r["the_geom"])
            out += [np.column_stack(flat(*shapely.get_coordinates(q).T)) for q in shapely.get_parts(g)]
    return out


def maps(box, step, seed=3):
    names = np.load(HERE / "names.npy", allow_pickle=True)
    w, h = round((box[2] - box[0]) / step) + 1, round((box[3] - box[1]) / step) + 1
    z, x = np.meshgrid(box[1] + np.arange(h) * step, box[0] + np.arange(w) * step, indexing="ij")
    wide = (box[2] - box[0]) / 1000
    wobble = noise((h, w), round(wide / 0.7), seed) * 0.6 + noise((h, w), round(wide / 0.25), seed + 1) * 0.4
    g = {n: [shapely.from_wkb(q) for b, m, q in names if b == n] for n in ("Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island")}
    parks = [shapely.from_wkb(q) for b, m, q in names if any(k in m for k in ("Park", "Cemetery", "Battery-", "Randall", "Wetlands", "Beach")) and "Battery Park City" not in m and not any(k in m for k in ("Park Slope", "Sunset Park", "Rego Park", "Ozone Park", "Borough Park", "Parkchester", "Howard Beach", "Brighton Beach", "Manhattan Beach", "College Point", "Park Hill", "Rockaway Beach", "Forest Park-", "Midland Beach", "Prospect Park South", "Bedford Park", "University", "Van Nest", "Parkville"))]
    inner = draw(g["Manhattan"], box, step) == 1
    park = draw(parks, box, step) == 1
    # ---- Manhattan: the land in its order from the south
    s = x * ALONG[0] + z * ALONG[1]
    d = np.full(s.shape, 1e9)
    road = np.zeros(s.shape, bool)
    for p in lines({"BROADWAY", "BOWERY", "3 AVE"}):
        for a, b in zip(p[:-1], p[1:]):
            n = max(2, int(np.hypot(*(b - a)) / step) + 1)
            q = a + (b - a) * np.linspace(0, 1, n)[:, None]
            i, j = ((q[:, 1] - box[1]) / step).round().astype(int), ((q[:, 0] - box[0]) / step).round().astype(int)
            ok = (i >= 0) & (i < h) & (j >= 0) & (j < w)
            road[i[ok], j[ok]] = True
    d = ndimage.distance_transform_edt(~road) * step
    order = s + wobble * 320 - 700 * np.exp(-d / 110)
    order = np.where(order < -500, s + wobble * 60, order)
    land = inner & ~park
    # since when each spot is land at all. Nobody builds before there is land
    made_ = np.load(HERE / "made.npy")
    i, j = np.clip((z - FINE[1]) / 8, 0, made_.shape[0] - 1).round().astype(int), np.clip((x - FINE[0]) / 8, 0, made_.shape[1] - 1).round().astype(int)
    since = np.where((x >= FINE[0]) & (x <= FINE[2]) & (z >= FINE[1]) & (z <= FINE[3]), made_[i, j], 1590)
    scale = 4466 / (land.sum() * step * step / 1e4)
    years, area = np.array(BUILT).T
    fine_years = np.arange(1625, 1952, 3)
    want = np.interp(fine_years, years, area) / scale / (step * step / 1e4)  # so many spots are built on in each year
    line = []
    for y, n in zip(fine_years, want):
        o = np.sort(order[land & (since + 4 <= y)])
        line.append(o[min(len(o) - 1, int(n))])
    edge = np.interp(order, np.maximum.accumulate(line) + np.arange(len(line)) * 1e-6, fine_years)
    cut = np.interp(s, [-1500, 0, 3000, 8000, 14000, 20000], [1627, 1640, 1665, 1705, 1745, 1776]) + wobble * 16
    # ---- all round it: towns of their own that grow towards each other
    seeds = [(-73.9935, 40.7010, 1790, 1.0), (-73.9640, 40.7130, 1835, 0.9), (-73.9400, 40.7480, 1850, 0.75), (-73.9230, 40.7700, 1845, 0.6), (-74.0380, 40.7170, 1815, 0.9), (-74.0300, 40.7440, 1840, 0.8), (-73.9230, 40.8090, 1858, 0.95), (-74.1720, 40.7350, 1780, 0.9), (-74.0760, 40.6420, 1850, 0.45), (-74.1100, 40.6680, 1865, 0.7), (-73.8980, 40.9340, 1850, 0.6), (-73.8300, 40.7620, 1850, 0.55), (-73.8010, 40.7020, 1850, 0.6), (-74.1700, 40.9160, 1830, 0.7), (-73.7800, 40.9100, 1870, 0.5), (-74.2100, 40.6640, 1820, 0.6), (-73.9500, 40.5800, 1880, 0.5)]
    out = np.full(s.shape, 2200.0)
    grown = np.array([(0, 0.35), (30, 1.2), (60, 3.2), (90, 6.5), (115, 10), (140, 16), (170, 26), (210, 40)])  # years after, kilometres
    for lon, lat, start, quick in seeds:
        a, b = flat(lon, lat)
        far = np.hypot(x - a, z - b) / 1000 * (1 + 0.28 * wobble)
        out = np.minimum(out, start + np.interp(far / quick, grown[:, 1], grown[:, 0]))
    edge, cut = np.where(inner, edge, out), np.where(inner, cut, np.minimum(1660 + np.hypot(x, z) / 1000 * 4 + wobble * 45, 1850))
    made = np.where(park, np.where(inner, 1860, 1880), 0)
    edge = np.where(park, 2300, edge)
    edge, cut, made = np.maximum(edge, since + 4), np.maximum(cut, since + 1), np.where(made > 0, np.maximum(made, since + 2), 0)
    return edge, cut, made, inner, park


def save(name, box, step):
    edge, cut, made, inner, park = maps(box, step)
    im = np.stack([np.clip((v - 1600) / 2, 0, 255) for v in (edge, cut, np.where(made == 0, 2110, made))], -1)
    Image.fromarray(im.astype(np.uint8)).save(OUT / f"years-{name}.png")
    return edge, cut, made, inner, park


if __name__ == "__main__":
    e, c, m, i, p = save("fine", FINE, 20)
    pickle.dump((e, c, m, i, p), open(HERE / "years.pkl", "wb"))
    save("wide", (-WIDE, -WIDE, WIDE, WIDE), 80)
    for y in (1700, 1800, 1840, 1880, 1910, 1951):
        print(y, round(((e <= y) & i & ~p).sum() * 400 / 1e4), "hectares; as far north as", round_(0, np.quantile(np.where((e <= y) & i)[0], 0.02) * 20 + FINE[1])[1].round(4))
    # does it agree with the buildings that still stand? They should not be older than the town where they are
    b = pickle.load(open(HERE / "buildings.pkl", "rb"))
    d = []
    for q in b:
        if q["year"] and q["year"] < 1930:
            t = shapely.centroid(q["parts"][0])
            d.append(q["year"] - e[int((t.y - FINE[1]) / 20), int((t.x - FINE[0]) / 20)])
    d = np.array(d); print("standing buildings, years after the town came:", np.quantile(d, [0.02, 0.05, 0.1, 0.25, 0.5, 0.75]).round())
    im = np.dstack([np.asarray(Image.open(OUT / "years-fine.png"))])
    Image.fromarray(np.where((e < 2150)[..., None] | True, im, 0).astype(np.uint8)).resize((661, 1161)).save(HERE / "map.png")
