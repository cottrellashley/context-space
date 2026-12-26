"""
Makes the Earth of today, finer than the plates have it, for looking at from close to: coasts, ice, ice shelves and lakes.

    pip install shapely==2.1.2 numpy
    git clone --depth 1 https://github.com/nvkelso/natural-earth-vector /somewhere/natural-earth
    python3 tools/earth/today.py /somewhere/natural-earth
"""

import json
import sys
from pathlib import Path

import numpy as np
from land import deltas, joined

OUT = Path(__file__).resolve().parents[2] / "packages/assets/src/earth/data/today.json"
STEP = 0.02  # degrees

# In kilometres: how finely an edge is followed, and how small a piece is left out.
KINDS = {
    "coast": ("ne_50m_land", 4, 600),
    "ice": ("ne_50m_glaciated_areas", 6, 1500),
    "shelf": ("ne_50m_antarctic_ice_shelves_polys", 6, 1500),
    "lake": ("ne_50m_lakes", 4, 1500),
}


def on_globe(ring: list) -> np.ndarray:
    # Edges along the poles and the 180th meridian are laid out in full, so that they come out straight and can be joined.
    fine = []
    for (a, b), (c, d) in zip([p[:2] for p in ring], [p[:2] for p in ring[1:]]):
        n = max(1, int(max(abs(c - a), abs(d - b)) // 2))
        fine += [(a + (c - a) * i / n, b + (d - b) * i / n) for i in range(n)]
    lon, lat = np.radians(np.array(fine, dtype=float)).T
    return np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], axis=1)


def main(folder: Path) -> None:
    shapes = []
    for kind, (name, detail, least) in KINDS.items():
        alone, north, south = [], [], []
        for f in json.loads((folder / "geojson" / f"{name}.geojson").read_text())["features"]:
            g = f["geometry"]
            for polygon in [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]:
                lons, lats = [p[0] for p in polygon[0]], [p[1] for p in polygon[0]]
                # The map this comes from is cut at the 180th meridian. A globe is not.
                cut = max(map(abs, lons)) > 179.99
                (alone if not cut else north if min(lats) > 30 else south if max(lats) < -60 else alone).append(polygon)
        for group in [[p] for p in alone] + [g for g in (north, south) if g]:
            for ring, hole in joined([on_globe(p[0]) for p in group], detail, least, 1.0):
                if not hole:
                    shapes.append({"kind": kind, "ring": deltas(ring, STEP)})
            for polygon in group:
                for inner in polygon[1:]:
                    for ring, _ in joined([on_globe(inner)], detail, least, 1.0):
                        shapes.append({"kind": kind, "hole": True, "ring": deltas(ring[::-1], STEP)})
    data = {
        "format": "outlines@1",
        "time": "ago",
        "sources": ["natural-earth"],
        "at": 0,
        "step": STEP,
        "shapes": shapes,
    }
    OUT.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(len(shapes), "shapes,", sum(len(s["ring"]) // 2 for s in shapes), "points")


main(Path(sys.argv[1]))
