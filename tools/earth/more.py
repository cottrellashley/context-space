"""
Makes what the drawing of the Earth needs besides `today.json`: how far the land would reach if the sea fell by two hundred
metres, which is where the ice ages laid it bare, and where the deserts are.

    pip install shapely==2.1.2 numpy
    git clone --depth 1 https://github.com/nvkelso/natural-earth-vector /somewhere/natural-earth
    python3 tools/earth/more.py /somewhere/natural-earth
"""

import json
import sys
from pathlib import Path

import numpy as np
from land import Flat, deltas, joined
from shapely.geometry import MultiPolygon, Polygon, box
from shapely.ops import unary_union

OUT = Path(__file__).resolve().parents[2] / "packages/assets/src/earth/more/ground.json"
STEP = 0.05  # degrees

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


def shallow(folder: Path) -> list[dict]:
    """Everything that is not deep sea."""
    deep = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in polygons(folder, "ne_10m_bathymetry_K_200")])
    # The sea comes in tiles that do not quite meet. What is left between two of them is thinner than any shelf.
    dry = box(-180, -90, 180, 90).difference(deep)
    dry = parts(dry.buffer(-0.06, join_style="mitre").buffer(0.06, join_style="mitre").simplify(0.05))
    alone, north, south, holes = [], [], [], []
    for p in dry:
        west, low, east, high = p.bounds
        cut = max(-west, east) > 179.9
        (alone if not cut else north if low > -60 else south).append(on_globe(list(p.exterior.coords)))
        holes += [on_globe(list(h.coords)) for h in p.interiors]
    shapes = []
    for group in [[r] for r in alone] + [g for g in (north, south) if g]:
        for ring, hole in joined(group, 14, 12_000, 6, hollow=1e12):
            if not hole:
                shapes.append({"kind": "shallow", "ring": deltas(ring, STEP)})
    for h in holes:
        for ring, _ in joined([h], 14, 12_000, 6, hollow=1e12):
            shapes.append({"kind": "shallow", "hole": True, "ring": deltas(ring[::-1], STEP)})
    return shapes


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
    shapes = shallow(folder) + deserts(folder)
    data = {
        "format": "outlines@1",
        "time": "ago",
        "sources": ["natural-earth"],
        "at": 0,
        "step": STEP,
        "shapes": shapes,
    }
    OUT.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    for kind in ("shallow", "desert"):
        some = [s for s in shapes if s["kind"] == kind]
        print(kind, len(some), "shapes,", sum(len(s["ring"]) // 2 for s in some), "points")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
