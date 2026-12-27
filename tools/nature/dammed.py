"""
Gives a year to the parts of rivers that lie in a reservoir which the fine coasts don't have, such as Itaipu or Lake Assad.

    python3 tools/nature/dammed.py GDAT_v1_dams.shp ne_10m_lakes.geojson folder-of-gshhs_f.dat/

Run it after dams.ts, with the same files as reservoirs.py. A part that has no year yet gets that of the reservoir of Natural Earth it
lies in. A lake or an arm that only begins in a known reservoir is of it too. Of the rest, a part that was measured as a lake, or that is far wider than its river, gets that of the nearest large dam on
the same water, unless the coasts or Natural Earth know a lake there: that one is natural, or not known to be otherwise.

At last, a lake or an arm that the coasts have an outline of gets the width of the river itself, since that outline is its shore.
"""

import json
import math
import sys
from collections import Counter, defaultdict
from pathlib import Path

import shapely
from reservoirs import GDAT, KM, KNOWN, LAKES, NATURAL, OF_ICE, ROOT, dams, outlines, titled

RIVERS = ROOT / "packages/nature/src/data/rivers.json"
NEAR = 2  # kilometres from a dam to the water
BROAD = 3  # times as wide as the river mostly is
LEAST = 5  # square kilometres of a large reservoir
HIGH = 15  # metres of a large dam
OUTLINED = 1 / 3  # of a part whose shore the coasts have
SOME = 0.15  # of a lake or an arm that begins in a reservoir


def main(gdat: str, natural: str, folder: str) -> None:
    text = RIVERS.read_text()
    data = json.loads(text)
    step = data["step"]
    river, lake, arm = (data["kinds"].index(k) for k in ("river", "lake", "arm"))
    every = []
    for part in (p for square in data["squares"].values() for p in square):
        if part[0] not in (river, lake, arm):
            continue
        x = y = 0
        line = []
        for i in range(0, len(part[3]), 2):
            x, y = x + part[3][i], y + part[3][i + 1]
            line.append((x * step, y * step))
        if len(line) > 1 and line[0] != line[-1] or len(line) > 2:
            every.append((part, shapely.LineString(line)))
    parts = [(part, line) for part, line in every if not (len(part) > 5 and part[5])]
    tree = shapely.STRtree([line for _, line in parts])
    done: Counter = Counter()

    def give(part: list, made: int, name: str) -> None:
        if part[0] == river:
            part[0] = lake
        part[5:] = [made, part[6] if len(part) > 6 else 0]
        done[name, made] += 1

    # those of Natural Earth
    large = [d for d in dams(gdat) if d["high"] >= HIGH and (max(d["areas"], default=0) >= LEAST or d["volume"] >= 50)]
    dam_tree = shapely.STRtree([shapely.Point(d["at"]) for d in large])
    ours = [e for e in json.loads(LAKES.read_text()) if "made" in e]
    shapes = [
        (f["properties"], shapely.make_valid(shapely.geometry.shape(f["geometry"])))
        for f in json.loads(Path(natural).read_text())["features"]
    ]
    other, dated = [], []
    for named, shape in shapes:

        def own(spots: list[dict], shape: shapely.Geometry = shape) -> dict | None:
            return next((s for s in spots if shape.covers(shapely.Point(s["at"]))), None)

        if named["featurecla"] != "Reservoir" or own(KNOWN["raised"]):
            other.append(shape)
            continue
        known = own(KNOWN["known"]) or own(ours)
        made = known["made"] if known else named["year"] if (named["year"] or 0) > 1800 else 0
        if not made:
            size = shape.area * KM**2 * math.cos(math.radians(shape.centroid.y))
            near = [large[i] for i in dam_tree.query(shape, "dwithin", distance=5 / KM)]
            alike = [(abs(math.log(a / size)), d["year"]) for d in near for a in d["areas"]]
            made = min(alike, default=(9, 0))[1] if min(alike, default=(9, 0))[0] < 1 else 0
        if not made:
            print("no year for", titled(named), [round(c, 2) for c in shape.representative_point().coords[0]])
            continue
        dated.append((shape, made, titled(named) or "?"))
        for i in tree.query(shape, "intersects"):
            part, line = parts[i]
            if not (len(part) > 5 and part[5]) and line.intersection(shape).length > line.length / 2:
                give(part, made, titled(named) or "?")
    print(sum(done.values()), "parts in", len(done), "reservoirs of", NATURAL)

    for _, shape in outlines(Path(folder), "2", 1):
        known = next((e for e in ours if shape.covers(shapely.Point(e["at"]))), None)
        if known:
            dated.append((shape, known["made"], known["name"]))
        else:
            other.append(shape)
    for shape, made, name in dated:
        for i in tree.query(shape, "intersects"):
            part, line = parts[i]
            if part[0] != river and not (len(part) > 5 and part[5]) and line.intersection(shape).length > line.length * SOME:
                give(part, made, name)
    print(sum(done.values()), "with those that begin in one")

    # how wide each river mostly is
    wide = defaultdict(list)
    for square in data["squares"].values():
        for p in square:
            if p[0] == river:
                wide[p[4]].append((p[1], len(p[3])))
    usual = {}
    for one, all_widths in wide.items():
        half, so_far = sum(n for _, n in all_widths) / 2, 0
        for w, n in sorted(all_widths):
            so_far += n
            if so_far >= half:
                usual[one] = w
                break

    # those behind a dam
    other_tree = shapely.STRtree(other)
    left = []
    for part, line in parts:
        if len(part) > 5 and part[5]:
            continue
        if part[0] == river and part[1] < BROAD * usual.get(part[4], part[1]):
            continue
        if sum(line.intersection(other[i]).length for i in other_tree.query(line, "intersects")) < line.length * 0.2:
            left.append((part, line))
    ends = defaultdict(list)
    for k, (_, line) in enumerate(left):
        for x, y in (line.coords[0], line.coords[-1]):
            ends[round(x, 2), round(y, 2)].append(k)
    group = list(range(len(left)))

    def top(k: int) -> int:
        while group[k] != k:
            k = group[k]
        return k

    for ks in ends.values():
        for k in ks[1:]:
            group[top(k)] = top(ks[0])
    whole = defaultdict(list)
    for k in range(len(left)):
        whole[top(k)].append(k)
    before = sum(done.values())
    for ks in whole.values():
        water = shapely.MultiLineString([left[k][1] for k in ks])
        there = [large[i] for i in dam_tree.query(water, "dwithin", distance=NEAR / KM)]
        there = [d for d in there if d["land"] not in OF_ICE]
        for k in ks if there else []:
            part, line = left[k]
            d = min(there, key=lambda d: line.distance(shapely.Point(d["at"])))
            # a lake is not much longer than this for its size
            if line.distance(shapely.Point(d["at"])) * KM < 10 + 4 * math.sqrt(max(d["areas"], default=0) or d["volume"] / d["high"] * 3):
                give(part, d["year"], d["name"])
    print(sum(done.values()) - before, "parts behind a dam of", GDAT)
    print(", ".join(f"{n} {y} ({c})" for (n, y), c in done.most_common()))

    # those with a shore
    shores = [shape for _, shape in outlines(Path(folder), "2", 1)]
    shore_tree = shapely.STRtree(shores)
    slim = 0
    for part, line in every:
        if part[0] not in (lake, arm):
            continue
        if len(part) < 7:
            part[5:] = [0, 0]
        own_width = part[6] or usual.get(part[4], 0)
        inside = sum(line.intersection(shores[i]).length for i in shore_tree.query(line, "intersects"))
        if 0 < own_width < part[1] and inside > line.length * OUTLINED:
            part[1] = own_width
            slim += 1
    print(slim, "parts with a shore of their own are as wide as their river")
    head = text[: text.index('"squares":{\n') + 12]
    lines = [f"{json.dumps(n)}:{json.dumps(p, ensure_ascii=False, separators=(',', ':'))}" for n, p in data["squares"].items()]
    RIVERS.write_text(head + ",\n".join(lines) + "\n}}\n")


if __name__ == "__main__":
    main(*sys.argv[1:4])
