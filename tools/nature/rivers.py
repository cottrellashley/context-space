"""
Makes the great rivers of today, each as lines with how wide the water is.

    pip install pyshp shapely scipy numpy
    # from https://zenodo.org/records/1297434 fetch GRWL_summaryStats_V01.01.zip and unzip it, CC BY 4.0
    # from https://github.com/nvkelso/natural-earth-vector fetch geojson/ne_10m_rivers_lake_centerlines.geojson, public domain
    python3 tools/nature/rivers.py /somewhere/GRWL_summaryStats.shp /somewhere/ne_10m_rivers_lake_centerlines.geojson

GRWL (Allen and Pavelsky 2018) measured every river that is wider than 30 metres, on pictures from space. Kept are the parts that run
along a river which Natural Earth counts as large, and gives a name, and every other part that is very wide.
"""

import json
import math
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapefile
from scipy.spatial import cKDTree
from shapely import LineString

OUT = Path(__file__).resolve().parents[2] / "packages/nature/src/data/rivers.json"
RANK = 6  # Natural Earth's own order, from 0 for the largest
NEAR = 9  # km between the two sources
WIDE = 500  # metres: a river of this width is kept without a name
LEAST = 30  # metres: what was seen as narrower, or not measured, is given this width
FINE = 0.002  # degrees, about 200 metres, how closely a line is followed
STEP = 0.001  # degrees
SQUARE = 5  # degrees
RIVER, LAKE, TIDAL = 0, 1, 2


def ball(points: np.ndarray) -> np.ndarray:
    lon, lat = np.radians(points).T
    return 6371 * np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], axis=1)


def named(file: Path) -> tuple[np.ndarray, list[str], np.ndarray]:
    """The large rivers with a name, as points no more than 3 km apart."""
    points, whose, names = [], [], []
    for f in json.loads(file.read_text())["features"]:
        p, g = f["properties"], f["geometry"]
        if p["scalerank"] > RANK:
            continue
        name = p.get("name_en") or p.get("name") or ""
        if name not in names:
            names.append(name)
        for line in g["coordinates"] if g["type"] == "MultiLineString" else [g["coordinates"]]:
            for a, b in zip(line, line[1:]):
                n = max(1, math.ceil(math.dist(a, b) * 111 / 3))
                for k in range(n):
                    points.append([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n])
                    whose.append(names.index(name))
    return np.array(points), names, np.array(whose)


def main(grwl: Path, natural: Path) -> None:
    points, names, whose = named(natural)
    tree = cKDTree(ball(points))
    squares = defaultdict(list)
    long, used = 0.0, {}
    for part in shapefile.Reader(str(grwl)).iterShapeRecords():
        r, line = part.record, np.array(part.shape.points)
        kind = {0: RIVER, 1: LAKE, 2: TIDAL}.get(r["lakeFlag"])
        if kind is None or len(line) < 2:
            continue
        far, at = tree.query(ball(line))
        name = ""
        if np.median(far) < NEAR:
            name = names[np.bincount(whose[at]).argmax()]
        elif kind == LAKE or r["width_med_"] < WIDE:
            continue
        thin = np.array(LineString(line).simplify(FINE).coords)
        lon, lat = line[len(line) // 2]
        steps = np.round(thin / STEP).astype(int)
        flat = [*steps[0].tolist(), *np.diff(steps, axis=0).ravel().tolist()]
        long += LineString(thin * [math.cos(math.radians(lat)), 1]).length * 111.2
        whom = used.setdefault(name, len(used))
        squares[f"{math.floor(lon / SQUARE) * SQUARE} {math.floor(lat / SQUARE) * SQUARE}"].append(
            [kind, max(LEAST, int(r["width_med_"])), whom, flat]
        )
    head = {
        "sources": ["grwl-2018", "natural-earth"],
        "step": STEP,
        "square": SQUARE,
        "kinds": ["river", "lake", "tidal"],
        "names": list(used),
    }
    body = ",\n".join(f"{json.dumps(k)}:{json.dumps(v, separators=(',', ':'))}" for k, v in sorted(squares.items()))
    OUT.write_text(json.dumps(head, separators=(",", ":"), ensure_ascii=False)[:-1] + ',\n"squares":{\n' + body + "\n}}\n")
    print(sum(map(len, squares.values())), "parts,", len(squares), "squares,", len(used), "names,", round(long), "km")


if __name__ == "__main__":
    main(*(Path(p) for p in sys.argv[1:3]))
