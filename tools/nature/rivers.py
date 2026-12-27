"""
Makes the great rivers of today, each as lines with how wide the water is.

    pip install pyshp shapely scipy numpy
    # from https://zenodo.org/records/1297434 fetch GRWL_summaryStats_V01.01.zip and unzip it, CC BY 4.0
    # from https://github.com/nvkelso/natural-earth-vector fetch geojson/ne_10m_rivers_lake_centerlines.geojson, public domain
    # make widths.npy with widths.py
    python3 tools/nature/rivers.py /somewhere/GRWL_summaryStats.shp /somewhere/ne_10m_rivers_lake_centerlines.geojson \\
        /somewhere/widths.npy

GRWL (Allen and Pavelsky 2018) measured every river that is wider than 30 metres, on pictures from space. Kept are the parts that run
along a river which Natural Earth counts as large, and gives a name, every other part that is very wide, and the rivers that run by one of the
great cities of history in towns.json, so far that they don't end in sight of it.

A part of a river is cut where its width changes, so that each piece has the width that it has there. The last two numbers of each
are how wide the whole part is and which one it is, by which join.py tells which river goes on at a fork.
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

DATA = Path(__file__).resolve().parents[2] / "packages/nature/src/data"
RANK = 6  # Natural Earth's own order, from 0 for the largest
NEAR = 9  # km between the two sources
WIDE = 500  # metres: a river of this width is kept without a name
CITY = 8  # km: a river so near to a city is kept
SIGHT = 50  # km: and goes on until it is so far from it
MEET = 1  # km: two parts that end so near to each other are one river
SMALL = 4  # km between the two sources, for a river that Natural Earth counts as small
EACH = 0.4  # km: how often the width of a part is looked up
CHANGE = 1.7  # times: so much the width changes within a piece
SHORT = 3  # km: how long a piece is at the least
LONGER = 15  # times as long as wide, if that is more
FOUND = 1  # km: how far from a part its measured width can be
LEAST = 30  # metres: what was seen as narrower, or not measured, is given this width
FINE = 0.002  # degrees, about 200 metres, how closely a line is followed
STEP = 0.001  # degrees
SQUARE = 5  # degrees
RIVER, LAKE, TIDAL = 0, 1, 2


def ball(points: np.ndarray) -> np.ndarray:
    lon, lat = np.radians(points).T
    return 6371 * np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], axis=1)


def named(file: Path, small: bool) -> tuple[np.ndarray, list[str], np.ndarray]:
    """The rivers with a name, large or small, as points no more than 3 km apart."""
    points, whose, names, number = [], [], [], {}
    for f in json.loads(file.read_text())["features"]:
        p, g = f["properties"], f["geometry"]
        name = p.get("name_en") or p.get("name") or ""
        if (p["scalerank"] > RANK) != small or (small and not name):
            continue
        if name not in number:
            number[name] = len(names)
            names.append(name)
        for line in g["coordinates"] if g["type"] == "MultiLineString" else [g["coordinates"]]:
            for a, b in zip(line, line[1:]):
                n = max(1, math.ceil(math.dist(a, b) * 111 / 3))
                for k in range(n):
                    points.append([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n])
                    whose.append(number[name])
    return np.array(points), names, np.array(whose)


def by_cities(parts: list[dict], cities: np.ndarray) -> set[int]:
    """Which parts run by a city, or go on from one that does before they are out of its sight."""
    tree = cKDTree(ball(cities))
    ends = np.array([part["line"][k] for part in parts for k in (0, -1)])
    meet = cKDTree(ball(ends))
    kept = {n for n, part in enumerate(parts) if part["near"] < CITY}
    line = list(kept)
    for n in line:
        for k in (0, -1):
            end = ball(parts[n]["line"][[k]])[0]
            if tree.query(end)[0] > SIGHT:
                continue
            others = [m // 2 for m in meet.query_ball_point(end, MEET) if m // 2 != n]
            # if one of them is there already, the river goes on
            if others and not kept.intersection(others):
                best = max(others, key=lambda m: parts[m]["wide"])
                kept.add(best)
                line.append(best)
    return kept


def pieces(line: np.ndarray, usual: int, tree: cKDTree, widths: np.ndarray) -> list[tuple[np.ndarray, int]]:
    """A part of a river, cut where its width changes."""
    steps = np.hypot(np.diff(line[:, 0]) * math.cos(math.radians(line[0, 1])), np.diff(line[:, 1])) * 111.2
    along = np.concatenate([[0], np.cumsum(steps)])
    long = along[-1]
    at = np.linspace(0, long, max(2, math.ceil(long / EACH) + 1))
    spots = np.stack([np.interp(at, along, line[:, k]) for k in (0, 1)], axis=1)
    far, which = tree.query(ball(spots), distance_upper_bound=FOUND)
    wide = np.where(far < FOUND, widths[np.minimum(which, len(widths) - 1)], usual)
    cuts, first, least = [0], 0, max(SHORT, LONGER * float(np.median(wide)) / 1000)
    for i in range(1, len(at)):
        own = wide[first : i + 1]
        if own.max() > CHANGE * own.min() and at[i] - at[first] >= least and long - at[i] >= least:
            cuts.append(i)
            first = i
    cuts.append(len(at) - 1)
    out = []
    for a, b in zip(cuts, cuts[1:]):
        inside = line[(along > at[a]) & (along < at[b])]
        out.append((np.concatenate([spots[[a]], inside, spots[[b]]]), max(LEAST, round(float(np.median(wide[a : b + 1]))))))
    return out


def main(grwl: Path, natural: Path, measured: Path) -> None:
    (points, names, whose), (minor, less, whom) = named(natural, False), named(natural, True)
    tree, small = cKDTree(ball(points)), cKDTree(ball(minor))
    table = np.load(measured)
    everywhere, widths = cKDTree(ball(table[:, :2].astype(float))), table[:, 2]
    cities = np.array([t["at"] for t in json.loads((DATA / "towns.json").read_text())["towns"]], float)
    town = cKDTree(ball(cities))
    parts = []
    for part in shapefile.Reader(str(grwl)).iterShapeRecords():
        r, line = part.record, np.array(part.shape.points)
        kind = {0: RIVER, 1: LAKE, 2: TIDAL}.get(r["lakeFlag"])
        if kind is None or len(line) < 2:
            continue
        thick = np.array(LineString(line).segmentize(0.01).coords)
        near = float(town.query(ball(thick), distance_upper_bound=CITY)[0].min())
        parts.append({"kind": kind, "wide": int(r["width_med_"]), "line": line, "near": near})
    kept = by_cities(parts, cities)
    squares = defaultdict(list)
    long, used = 0.0, {}
    for n, part in enumerate(parts):
        kind, line = part["kind"], part["line"]
        far, at = tree.query(ball(line))
        name = ""
        if np.median(far) < NEAR:
            name = names[np.bincount(whose[at]).argmax()]
        elif n in kept:
            far, at = small.query(ball(line))
            if np.median(far) < SMALL:
                name = less[np.bincount(whom[at]).argmax()]
        elif kind == LAKE or part["wide"] < WIDE:
            continue
        # how wide a lake is behind its dam says nothing about the river
        cut = [(line, part["wide"])] if kind == LAKE else pieces(line, part["wide"], everywhere, widths)
        lon, lat = line[len(line) // 2]
        own = used.setdefault(name, len(used))
        for piece, wide in cut:
            thin = np.array(LineString(piece).simplify(FINE).coords)
            steps = np.round(thin / STEP).astype(int)
            flat = [*steps[0].tolist(), *np.diff(steps, axis=0).ravel().tolist()]
            long += LineString(thin * [math.cos(math.radians(lat)), 1]).length * 111.2
            lon, lat = piece[len(piece) // 2]
            squares[f"{math.floor(lon / SQUARE) * SQUARE} {math.floor(lat / SQUARE) * SQUARE}"].append(
                [kind, max(LEAST, wide), own, flat, part["wide"], n]
            )
    head = {
        "sources": ["grwl-2018", "natural-earth", "hotham-2026"],
        "step": STEP,
        "square": SQUARE,
        "kinds": ["river", "lake", "tidal"],
        "names": list(used),
    }
    body = ",\n".join(f"{json.dumps(k)}:{json.dumps(v, separators=(',', ':'))}" for k, v in sorted(squares.items()))
    (DATA / "rivers.json").write_text(json.dumps(head, separators=(",", ":"), ensure_ascii=False)[:-1] + ',\n"squares":{\n' + body + "\n}}\n")
    print(sum(map(len, squares.values())), "parts,", len(squares), "squares,", len(used), "names,", round(long), "km")


if __name__ == "__main__":
    main(*(Path(p) for p in sys.argv[1:4]))
