"""The heights of the ground and the shore of today, as two maps: a closer one of Manhattan and a wider one of the land round it.

Heights: Terrain Tiles on AWS (3DEP of the US Geological Survey here). Shore: neighbourhood outlines of the City of New York, and
GSHHG for the other side of the Hudson and beyond.
"""
import gzip
import json
import math
import os
import subprocess
import threading
from concurrent.futures import ThreadPoolExecutor

from common import FINE, HERE, KX, KZ, LAT, LON, OUT, WIDE, flat, np, round_
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage

TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium"


def tile(z, x, y):
    f = HERE / "dem" / f"{z}-{x}-{y}.png"
    for _ in range(4):
        if not f.exists():
            part = f.with_suffix(f".{os.getpid()}-{threading.get_ident()}.part")
            subprocess.run(["curl", "-s", "--fail", "--retry", "5", "--retry-all-errors", "--retry-delay", "1", "-A", "Mozilla/5.0 (compatible; data-fetch)", "-o", str(part), f"{TILES}/{z}/{x}/{y}.png"], check=False)
            if part.exists():
                part.rename(f)
        try:
            a = np.asarray(Image.open(f).convert("RGB")).astype(np.float32)
            return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
        except OSError:  # it came only in part
            f.unlink(missing_ok=True)
    raise OSError(f"no tile {z}/{x}/{y}")


def heights(box, step, z):
    """An even map of heights, row by row from the north."""
    xs, zs = np.arange(box[0], box[2] + 1, step), np.arange(box[1], box[3] + 1, step)
    lon, lat = round_(xs, 0)[0], round_(0, zs)[1]
    n = 2**z * 256
    px = (lon + 180) / 360 * n - 0.5
    py = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n - 0.5
    x0, x1, y0, y1 = int(px.min() // 256), int((px.max() + 1) // 256), int(py.min() // 256), int((py.max() + 1) // 256)
    with ThreadPoolExecutor(12) as pool:
        got = list(pool.map(lambda q: tile(z, *q), [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]))
    w = x1 - x0 + 1
    big = np.vstack([np.hstack(got[r * w : (r + 1) * w]) for r in range(y1 - y0 + 1)])
    gy, gx = np.meshgrid(py - y0 * 256, px - x0 * 256, indexing="ij")
    return ndimage.map_coordinates(big, [gy, gx], order=1, mode="nearest")


def draw(polygons, box, step):
    """1 where there is land."""
    w, h = round((box[2] - box[0]) / step) + 1, round((box[3] - box[1]) / step) + 1
    im = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(im)
    for g in polygons:
        for q in shapely.get_parts(g):
            p = shapely.get_coordinates(q.exterior)
            d.polygon([tuple(v) for v in ((p - [box[0], box[1]]) / step)], fill=1)
            for hole in q.interiors:
                p = shapely.get_coordinates(hole)
                d.polygon([tuple(v) for v in ((p - [box[0], box[1]]) / step)], fill=0)
    return np.asarray(im)


def away(land, step):
    """How far each spot is from the shore, in metres: more than nothing on land, less on water."""
    return (ndimage.distance_transform_edt(land) - ndimage.distance_transform_edt(1 - land)) * step


def outlines():
    d = json.load(gzip.open(HERE / "amr/data/source_snapshot/nyc_neighborhoods.geojson.gz", "rt"))
    city, parks, islands = [], [], []
    for f in d["features"]:
        p, g = f["properties"], f["geometry"]
        g = shapely.from_geojson(json.dumps(g)) if g else shapely.from_wkt(p["the_geom"])
        g = shapely.transform(g, lambda c: np.column_stack(flat(c[:, 0], c[:, 1])))
        g = shapely.make_valid(g)
        g = shapely.multipolygons([q for q in shapely.get_parts(g) if q.geom_type == "Polygon"])
        city.append((p["boroname"], p["ntaname"], g))
        if p["ntatype"] in (7, 9):
            parks.append((p["boroname"], p["ntaname"], g))
    return city, parks


def beyond():
    """The land outside the city, from GSHHG."""
    folder = HERE / "basemap/mpl_toolkits/basemap_data"
    box = shapely.box(*(np.array([-1, -1, 1, 1]) * WIDE * 1.1))
    out = []
    for line in (folder / "gshhsmeta_f.dat").read_text().splitlines():
        q = line.split()
        if q[0] != "1":
            continue
        area, start, size = float(q[1]), int(q[5]), int(q[6])
        p = np.fromfile(folder / "gshhs_f.dat", "<f4", size // 4, offset=start).reshape(-1, 2).astype(float)
        p[:, 0] = np.where(p[:, 0] > 180, p[:, 0] - 360, p[:, 0])
        x, z = flat(p[:, 0], p[:, 1])
        near = (np.abs(x) < WIDE * 1.2) & (np.abs(z) < WIDE * 1.2)
        if not near.any():
            continue
        if len(p) > 200_000:  # a whole continent: only what is near counts, and far corners do for the rest
            keep = (np.abs(x) < WIDE * 2) & (np.abs(z) < WIDE * 2)
            keep |= np.arange(len(p)) % 400 == 0
            x, z = x[keep], z[keep]
        g = shapely.make_valid(shapely.polygons(np.column_stack([x, z])))
        out.append((area, shapely.intersection(g, box)))
    return out


if __name__ == "__main__":
    city, parks = outlines()
    others = beyond()
    print("others", [(round(a), round(shapely.area(g) / 1e6)) for a, g in others][:12])
    allcity = shapely.union_all([g for *_, g in city])
    # the small gaps between neighbourhoods are streets, not water
    allcity = shapely.buffer(shapely.buffer(allcity, 30), -30)
    five = shapely.union_all([shapely.convex_hull(q) for q in shapely.get_parts(allcity) if shapely.area(q) > 1e6])
    land = shapely.union_all([allcity] + [shapely.difference(g, shapely.buffer(allcity, 700)) if a < 1e5 and shapely.area(g) < 2.5e8 else g for a, g in others])
    np.save(HERE / "land.npy", np.array([shapely.to_wkb(land)], dtype=object), allow_pickle=True)
    np.save(HERE / "city.npy", np.array([shapely.to_wkb(allcity)], dtype=object), allow_pickle=True)
    np.save(HERE / "names.npy", np.array([(b, n, shapely.to_wkb(g)) for b, n, g in city], dtype=object), allow_pickle=True)
    shores(land, allcity, city)


def shores(land, allcity, city):
    """The two maps of the shore. GSHHG takes the Hudson above the city for land, and so does it with the Harlem River: there the
    outlines of the city count, and beyond them the heights, since both rivers lie as low as the sea."""
    both = shapely.convex_hull(shapely.union_all([g for b, _, g in city if b in ("Manhattan", "Bronx")]))
    middle = [(-74.032, 40.69), (-74.0205, 40.74), (-74.0095, 40.768), (-73.985, 40.81), (-73.9585, 40.845), (-73.937, 40.875), (-73.918, 40.915), (-73.9, 40.97), (-73.885, 41.03), (-73.885, 41.08)]
    river = shapely.buffer(shapely.linestrings(np.column_stack(flat(*np.array(middle).T))), 680)
    for name, box, step, z, keep in (("fine", FINE, 4, 13, 2), ("wide", (-WIDE, -WIDE, WIDE, WIDE), 20, 12, 0.25)):
        ground, inside, own = draw([land], box, step), draw([both], box, step), draw([allcity], box, step)
        h = heights(box, step * 5 if name == "fine" else 40, z)
        big = ndimage.zoom(h, (ground.shape[0] / h.shape[0], ground.shape[1] / h.shape[1]), order=1)[: ground.shape[0], : ground.shape[1]]
        north = np.arange(ground.shape[0])[:, None] * step + box[1]  # metres south of the middle: less than nothing in the north
        ground = np.where((inside == 1) & (own == 0) & ((north > flat(0, 40.878)[1]) | (big < 1)), 0, ground)
        ground = np.where((draw([river], box, step) == 1) & (own == 0) & (big < 4) & (north < flat(0, 40.7605)[1]), 0, ground)
        marks, _ = ndimage.label(ground)
        sizes = np.bincount(marks.ravel())
        ground = np.where((ground == 1) & (sizes[marks] * step * step < 6e4) & (own == 0), 0, ground)
        d = away(ground, step)
        Image.fromarray(np.clip(128 + d * keep, 0, 255).astype(np.uint8)).save(OUT / f"shore-{name}.png")
        print(name, ground.shape, round(ground.mean(), 3), (OUT / f"shore-{name}.png").stat().st_size)
    hf, hw = heights(FINE, 20, 13), heights((-WIDE, -WIDE, WIDE, WIDE), 160, 11)
    np.save(HERE / "hf.npy", hf), np.save(HERE / "hw.npy", hw)
