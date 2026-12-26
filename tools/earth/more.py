"""
Makes what the drawing of the Earth needs besides `today.json`: `ground.json`, which says where the deserts are, and `shelf.json`,
which says how high the ground is beside every coast, so that the sea can fall and lay it bare as it did in the ice ages.

Natural Earth has the coast and the line where the sea is two hundred metres deep. Between the two the ground is taken to slope
evenly, which is not so in truth, but puts the shore in between.

    pip install shapely==2.1.2 numpy
    git clone --depth 1 https://github.com/nvkelso/natural-earth-vector /somewhere/natural-earth
    python3 tools/earth/more.py /somewhere/natural-earth
"""

import json
import sys
from pathlib import Path

import numpy as np
import shapely
from land import Flat, deltas
from shapely.affinity import scale
from shapely.geometry import MultiPolygon, Polygon, box
from shapely.ops import unary_union

OUT = Path(__file__).resolve().parents[2] / "packages/assets/src/earth/more"
STEP = 0.05  # degrees

# West, south, how many columns and rows, and from one to the next, in degrees.
SHELF = (-180, -58, 240, 141, 1.5, 1)
# The height of the ground is told in steps of four metres, from this far under the sea to this far above it.
DEEP, HIGH, EACH = -200, 40, 4

# Deserts that lie close together are drawn as one. Each group is laid on a flat map of its own.
GROUPS = {
    "north Africa and Arabia": (-20, 60, 8, 36),
    "the middle of Asia": (53, 120, 23, 49),
    "south Africa": (10, 30, -33, -12),
    "Australia": (118, 146, -33, -16),
    "north America": (-122, -98, 22, 42),
    "south America": (-74, -66, -30, -14),
}
# These are in the list of deserts and are not bare.
GREEN = {"PUNJAB", "CAATINGAS"}


def on_globe(ring: list) -> np.ndarray:
    # as in today.py: long edges are laid out in full, so that they come out straight and can be joined
    fine = []
    for (a, b), (c, d) in zip([p[:2] for p in ring], [p[:2] for p in ring[1:]]):
        n = max(1, int(max(abs(c - a), abs(d - b)) // 2))
        fine += [(a + (c - a) * i / n, b + (d - b) * i / n) for i in range(n)]
    lon, lat = np.radians(np.array(fine, dtype=float)).T
    return np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], axis=1)


def polygons(folder: Path, name: str, keep=lambda p: True) -> list:
    found = []
    for f in json.loads((folder / "geojson" / f"{name}.geojson").read_text())["features"]:
        g = f["geometry"]
        if keep({k.lower(): v for k, v in f["properties"].items()}):
            found += [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
    return found


def parts(shape) -> list[Polygon]:
    return [p for p in (shape.geoms if isinstance(shape, MultiPolygon) else [shape]) if not p.is_empty]


def shelf(folder: Path) -> str:
    """How high the ground is at each point of the grid, one letter for each, from # on."""
    west, south, wide, tall, east, north = SHELF
    deep = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in polygons(folder, "ne_10m_bathymetry_K_200")])
    # the sea comes in tiles that do not quite meet
    deep = deep.buffer(0.06).buffer(-0.06).simplify(0.08)
    land = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in polygons(folder, "ne_50m_land")]).simplify(0.08)
    lon = west + east * np.arange(wide)
    text = []
    for row in range(tall):
        lat = south + north * row
        # distances are measured on a map that is right along this parallel, with some of the far side joined on
        near = box(-180, lat - 14, 180, lat + 14)
        squash = np.cos(np.radians(lat))
        edges = []
        for whole in (deep, land):
            part = whole.intersection(near)
            round_ = unary_union([part, shapely.affinity.translate(part, 360), shapely.affinity.translate(part, -360)])
            edges.append(scale(round_, squash, 1, origin=(0, 0)))
        at = shapely.points(lon * squash, np.full(wide, lat))
        to_deep, to_land = (shapely.distance(at, e) for e in edges)
        inland = shapely.distance(at, edges[1].boundary)
        height = np.where(to_land > 0, DEEP * to_land / np.maximum(to_land + to_deep, 1e-6), inland * 20)
        step = np.clip(np.round((height - DEEP) / EACH), 0, (HIGH - DEEP) / EACH).astype(int)
        text += [chr(35 + d + (35 + d >= 92)) for d in step.tolist()]
    return "".join(text)


def deserts(folder: Path) -> list[dict]:
    dry = polygons(folder, "ne_10m_geography_regions_polys", lambda p: p["featurecla"] == "Desert" and p["name"] not in GREEN)
    land = polygons(folder, "ne_50m_land")
    shapes = []
    for west, east, low, high in GROUPS.values():
        inside = [p[0] for p in dry if all(west <= q[0] <= east and low <= q[1] <= high for q in p[0])]
        flat = Flat(np.concatenate([on_globe(r) for r in inside]))
        whole = unary_union([Polygon(flat.down(on_globe(r))).buffer(0) for r in inside])
        near = box(west - 12, max(low - 12, -89), east + 12, min(high + 12, 89))
        shore = unary_union(
            [
                Polygon(flat.down(on_globe(list(q.exterior.coords)))).buffer(0)
                for p in land
                for q in parts(Polygon(p[0]).buffer(0).intersection(near))
                if q.area > 1
            ]
        )
        # rounded, and kept a little way in from the coast
        soft = whole.buffer(90).buffer(-130).buffer(40).intersection(shore.buffer(-45)).simplify(22)
        for p in parts(soft):
            if p.area > 40_000:
                line = p.exterior if p.exterior.is_ccw else p.exterior.reverse()
                shapes.append({"kind": "desert", "ring": deltas(flat.back(np.array(line.coords)), STEP)})
    return shapes


def main(folder: Path) -> None:
    west, south, wide, tall, east, north = SHELF
    head = {"time": "ago", "sources": ["natural-earth"]}
    grid = {"west": west, "south": south, "wide": wide, "tall": tall, "step": [east, north], "rows": [shelf(folder)]}
    files = {
        "ground": {"format": "outlines@1", **head, "at": 0, "step": STEP, "shapes": deserts(folder)},
        "shelf": {"format": "depths@1", **head, "at": [0], "from": DEEP, "each": EACH, "grids": [grid]},
    }
    for name, data in files.items():
        (OUT / f"{name}.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
