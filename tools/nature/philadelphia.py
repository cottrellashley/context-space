"""The rivers and the height of the ground round Philadelphia, from surveys of today.

Get these from the United States Geological Survey (public domain), and unpack the two .zip files:
    https://prd-tnm.s3.amazonaws.com/StagedProducts/Hydrography/NHD/HU8/Shape/NHD_H_02040202_HU8_Shape.zip
    https://prd-tnm.s3.amazonaws.com/StagedProducts/Hydrography/NHD/HU8/Shape/NHD_H_02040203_HU8_Shape.zip
    https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1/TIFF/current/n40w076/USGS_1_n40w076.tif
    https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1/TIFF/current/n41w076/USGS_1_n41w076.tif
    and the same for n40w075 and n41w075

    python3 -I tools/nature/philadelphia.py <NHD_02040202 folder> <NHD_02040203 folder> <this repository> <the four .tif files>

It writes the banks into the settings of 1752 in the evidence, and the heights into a file of their own.
"""

import json
import math
import sys

import numpy as np
import shapefile
import tifffile
from shapely.affinity import scale
from shapely.geometry import LineString, Point, Polygon, box, shape
from shapely.ops import linemerge, unary_union

LON, LAT = -75.15, 39.95
EAST = 111320 * math.cos(math.radians(LAT))
NORTH = 111320
NOTE = (
    "The banks of today, from a survey. In 1752 the west bank of the Delaware by the town lay up to about 150 metres "
    "further west, at Water Street, and marshes that are filled in now lay along both rivers."
)


def rivers(folders):
    whole = {}
    for folder, name in zip(folders, ("delaware", "schuylkill")):
        r = shapefile.Reader(f"{folder}/Shape/NHDArea.shp")
        at = [f[0].lower() for f in r.fields[1:]].index("ftype")
        big = max((shape(s.shape.__geo_interface__) for s in r.iterShapeRecords() if s.record[at] == 460), key=lambda g: g.area)
        whole[name] = big
    return whole


def rows(name, title, area, within, fine, small, narrow):
    """Its islands first, as marsh, and then the water: the first that claims a spot has it."""
    # creeks that run into it are left out, by drawing it in and letting it out again
    flat = scale(area, EAST / NORTH, 1, origin=(LON, LAT)).simplify(5 / NORTH)
    flat = flat.buffer(-narrow / NORTH).buffer(narrow / NORTH)
    near = scale(flat, NORTH / EAST, 1, origin=(LON, LAT)).intersection(
        box(LON - within / EAST, LAT - within / NORTH, LON + within / EAST, LAT + within / NORTH)
    )
    parts = [p for p in getattr(near, "geoms", [near]) if p.geom_type == "Polygon" and p.area * EAST * NORTH > small]
    known = {"sure": "modelled", "sources": ["nhd"], "note": NOTE}

    def ring(g):
        return [[round(x, 5), round(y, 5)] for x, y in g.simplify(fine / NORTH).exterior.coords]

    out = []
    for p in parts:
        for i in p.interiors:
            isle = Polygon(i)
            if isle.area * EAST * NORTH > small:
                out.append({"id": f"{name}-island-{len(out) + 1}", "name": f"An island in the {title}", "cover": "marsh", "rings": [ring(isle)], **known})
    for n, p in enumerate(parts):
        out.append({"id": name if n == 0 else f"{name}-{n + 1}", "name": f"The {title}", "cover": "river", "rings": [ring(Polygon(p.exterior))], **known})
    return out


def middle(folder, name, title, area):
    """The course of a river, in stretches that each have one width: twice the way from the middle to the nearer bank."""
    r = shapefile.Reader(f"{folder}/Shape/NHDFlowline.shp")
    at = [f[0].lower() for f in r.fields[1:]].index("gnis_name")
    own = [LineString([p[:2] for p in s.shape.points]) for s in r.iterShapeRecords() if s.record[at] == title]
    whole = linemerge(unary_union(own))
    line = max(getattr(whole, "geoms", [whole]), key=lambda g: g.length)
    near = line.intersection(box(LON - 0.52, LAT - 0.4, LON + 0.52, LAT + 0.4))
    line = max(getattr(near, "geoms", [near]), key=lambda g: g.length)
    line = scale(line, EAST / NORTH, 1, origin=(LON, LAT))
    # small islands do not make a river narrow
    bank = scale(Polygon(area.exterior), EAST / NORTH, 1, origin=(LON, LAT)).simplify(5 / NORTH).boundary
    line = line.simplify(40 / NORTH)
    step = 400 / NORTH
    at_step = [line.interpolate(step * i) for i in range(int(line.length / step) + 1)]
    wide = [2 * p.distance(bank) * NORTH for p in at_step]
    wide = [sorted(wide[max(0, i - 4) : i + 5])[len(wide[max(0, i - 4) : i + 5]) // 2] for i in range(len(wide))]
    out, start = [], 0
    for i in range(1, len(at_step) + 1):
        part = wide[start:i]
        if i < len(at_step) and max(*part, wide[i]) < 1.6 * min(*part, wide[i]):
            continue
        end = min(i, len(at_step) - 1)
        if end > start:
            course = LineString(at_step[start : end + 1]).simplify(45 / NORTH)
            course = scale(course, NORTH / EAST, 1, origin=(LON, LAT))
            out.append({
                "id": f"{name}-{len(out) + 1}", "name": f"The {title}", "cover": "river",
                "wide": max(20, round(sum(part) / len(part) / 10) * 10),
                "along": [[round(x, 5), round(y, 5)] for x, y in course.coords],
                "sure": "modelled", "sources": ["nhd"], "note": NOTE,
            })
        start = i
    return out


def heights(tifs, half, cell):
    """The mean height of each cell, in whole metres, in rows from the north-west corner."""
    n = round(2 * half / cell)
    total, count = np.zeros((n, n)), np.zeros((n, n))
    for path in tifs:
        with tifffile.TiffFile(path) as t:
            page = t.pages[0]
            z = page.asarray()
            size = page.tags["ModelPixelScaleTag"].value
            tie = page.tags["ModelTiepointTag"].value
        lon = tie[3] + (np.arange(z.shape[1]) + 0.5) * size[0]
        lat = tie[4] - (np.arange(z.shape[0]) + 0.5) * size[1]
        i = np.floor(((lon - LON) * EAST + half) / cell).astype(int)
        j = np.floor((half - (lat - LAT) * NORTH) / cell).astype(int)
        across, down = (i >= 0) & (i < n), (j >= 0) & (j < n)
        if not down.any():
            continue
        part = z[np.ix_(down, across)]
        jj, ii = np.meshgrid(j[down], i[across], indexing="ij")
        ok = part > -100
        np.add.at(total, (jj[ok], ii[ok]), part[ok])
        np.add.at(count, (jj[ok], ii[ok]), 1)
    assert (count > 0).all()
    return {"cell": cell, "across": n, "metres": [int(v) for v in np.rint(total / count).ravel()]}


def main(delaware, schuylkill, root, *tifs):
    where = f"{root}/tools/nature/evidence/philadelphia-1752.json"
    with open(where, encoding="utf-8") as f:
        d = json.load(f)
    both = rivers((delaware, schuylkill))
    courses = [
        *middle(delaware, "delaware-river", "Delaware River", both["delaware"]),
        *middle(schuylkill, "schuylkill-river", "Schuylkill River", both["schuylkill"]),
    ]
    print(len(courses), "stretches,", sum(len(c["along"]) for c in courses), "points")
    for s in d["settings"]:
        reach = (LON, LAT, 6000 / NORTH if s["id"] == "philadelphia-town" else 1)
        near = [c for c in courses if LineString(c["along"]).distance(Point(reach[:2])) < reach[2]]
        s["lines"] = [*near, *(x for x in s.get("lines", []) if "nhd" not in x["sources"])]
        town = s["id"] == "philadelphia-town"
        size = (4000, 15, 20000, 30) if town else (42000, 70, 250000, 45)
        old = [a for a in s.get("areas", []) if "nhd" not in a["sources"]]
        s["areas"] = [
            *rows("delaware", "Delaware", both["delaware"], *size),
            *rows("schuylkill", "Schuylkill", both["schuylkill"], *size),
            *old,
        ]
        print(s["id"], [(a["id"], len(a["rings"][0])) for a in s["areas"]])
    with open(where, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    out = {
        "source": "3dep",
        "at": [LON, LAT],
        "say": "The height of the ground today, without buildings. The first number is the north-west corner. Streets and filled marsh have made the town smoother than it was.",
        "grids": [heights(tifs, 6000, 75), heights(tifs, 40000, 500)],
    }
    with open(f"{root}/packages/nature/src/data/philadelphia-heights.json", "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
        f.write("\n")
    for g in out["grids"]:
        m = np.array(g["metres"])
        print(g["cell"], g["across"], m.min(), m.max(), m.mean())


main(*sys.argv[1:])
