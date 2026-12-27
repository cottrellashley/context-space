"""
Adds the reservoirs of the Earth to lakes.json, each with the year of its dam, so that none lies there before it was built.

    pip install shapely numpy pyshp
    # GDAT_data_v1.zip from https://zenodo.org/records/7616852, ne_10m_lakes.geojson from Natural Earth, and the full GSHHG that
    # coasts.py reads
    python3 tools/nature/reservoirs.py GDAT_v1_dams.shp ne_10m_lakes.geojson folder-of-gshhs_f.dat/

An outline of the fine coasts is a reservoir if Natural Earth calls it one, or if a high dam stands at its shore whose reservoir is as
large and as deep as such a dam makes it. The year is that of the dam in GDAT, or else the one in Natural Earth. What we know better
than both is in evidence/reservoirs.json, with the lakes that a dam only raised. Entries of lakes.json from other sources stay as they
are, so it can be run again.
"""

import json
import math
import re
import sys
from pathlib import Path

import numpy as np
import shapefile
import shapely

ROOT = Path(__file__).resolve().parents[2]
LAKES = ROOT / "packages/nature/src/data/lakes.json"
KNOWN = json.loads((ROOT / "tools/nature/evidence/reservoirs.json").read_text())
GDAT, NATURAL = "gdat-2023", "natural-earth-lakes"
LEAST = 10  # square kilometres
NEAR = 5  # kilometres from the dam to the shore
KM = 111.2
# most of their lakes were left by the ice, and many a dam only raised one a little
OF_ICE = {"Canada", "Sweden", "Norway", "Finland", "Iceland", "New Zealand", "Switzerland", "Austria", "Italy", "Japan"}
OF_ICE |= {"United Kingdom", "Ireland", "Germany"}
# the names and years of GDAT belong to other dams there
MIXED = {"Mexico", "Australia"}
# GDAT has no area for them
NO_AREA = {"India", "Brazil"}


def number(value: object) -> float:
    found = re.search(r"\d+(\.\d+)?", str(value or "").replace(",", ""))
    return float(found[0]) if found else 0


def dams(path: str) -> list[dict]:
    out = []
    for row in shapefile.Reader(path, encoding="utf_8", encodingErrors="replace").iterShapeRecords():
        d = row.record.as_dict()
        if not row.shape.points or not re.fullmatch(r"1[89]\d\d", str(d["Year_Fin"])) or d["Admin0"] in MIXED:
            continue
        areas = [a for k in ("Area_Con", "Area_Pol", "Area_Rep") if (a := number(d[k])) > 0]
        volume = max(number(d[k]) for k in ("Volume_Con", "Volume_Rep", "Volume_Max"))
        high = number(d["Height"])
        if max(areas, default=0) > 4 or volume > 50 or high > 20:
            name = next((str(d[k]) for k in ("Reservoir", "Dam_Name") if len(str(d[k] or "")) > 2 and d[k] != "-999"), "")
            own = name == d["Reservoir"]
            out.append({"name": name, "own": own, "at": row.shape.points[0], "land": d["Admin0"], "year": int(d["Year_Fin"])}
                       | {"areas": areas, "volume": volume, "high": high})  # fmt: skip
    return out


def outlines(folder: Path, level: str, least: float) -> list[tuple[float, shapely.Polygon]]:
    rows = [line.split() for line in (folder / "gshhsmeta_f.dat").read_text().splitlines()]
    file = folder / "gshhs_f.dat"
    return [
        (float(m[1]), shapely.Polygon(np.fromfile(file, "<f4", int(m[6]) // 4, offset=int(m[5])).reshape(-1, 2)).buffer(0))
        for m in rows
        if m[0] == level and float(m[1]) >= least
    ]


WATER = r"(?i)\b(lake|reservoir)\b"


def written(name: str) -> str:
    """The name of a dam as that of its water."""
    name = re.split(r"[;(/]", name)[0].strip()
    if name.isupper():
        name = name.title()
    if pool := re.fullmatch(r"Lock & Dam #(\d+)", name):
        return f"Pool {pool[1]} of the Mississippi"
    if turned := re.fullmatch(r"(.+), (Lake|Res|Reservoir)", name):
        name = f"Lake {turned[1]}" if turned[2] == "Lake" else turned[1]
    name = re.sub(r"(?i)^(embalse|represa|réservoir|lac)( de)? ", "", name)
    name = re.sub(r"(?i)\s+(dam( and reservoir)?|res|shuiku|saddle dam|i)$", "", name)
    return name if re.search(WATER, name) else f"{name} Reservoir"


def titled(named: dict) -> str | None:
    """The name of a lake of Natural Earth, which often leaves out in English that it is one."""
    both = [n for n in (named["name_en"], named["name"]) if n]
    return next((n for n in both if re.search(WATER, n)), both and written(both[0]) or None)


def main(gdat: str, natural: str, folder: str) -> None:
    all_dams = dams(gdat)
    dam_tree = shapely.STRtree([shapely.Point(d["at"]) for d in all_dams])
    shapes = [
        (f["properties"], shapely.make_valid(shapely.geometry.shape(f["geometry"])))
        for f in json.loads(Path(natural).read_text())["features"]
    ]
    shape_tree = shapely.STRtree([g for _, g in shapes])
    islands = [p for _, p in outlines(Path(folder), "3", 0.5)]
    island_tree = shapely.STRtree(islands)
    lakes = outlines(Path(folder), "2", 1)
    old = [e for e in json.loads(LAKES.read_text()) if e["source"] not in (GDAT, NATURAL) and not e.get("listed")]

    def off(a: list[float], b: list[float]) -> float:
        side = abs(a[0] - b[0])
        return math.hypot(min(side, 360 - side) * math.cos(math.radians(a[1])), a[1] - b[1])

    def own(spots: list[dict], shape: shapely.Polygon) -> dict | None:
        return next((s for s in spots if shape.covers(shapely.Point(s["at"]))), None)

    new = []
    for size, shape in sorted(lakes, key=lambda x: -x[0]):
        if size < LEAST or own(old, shape) or own(KNOWN["raised"], shape):
            continue
        mid = shape.representative_point()
        narrow = math.cos(math.radians(mid.y))
        over = [shapes[i] for i in shape_tree.query(shape, "intersects")]
        there = max(over, key=lambda s: s[1].intersection(shape).area, default=None)
        named = there[0] if there and there[1].intersection(shape).area > 0.1 * shape.area else None
        kind = named and named["featurecla"]
        known = own(KNOWN["known"], shape)
        best = None
        for i in dam_tree.query(shape.buffer(NEAR / KM / max(0.2, narrow))):
            d = all_dams[i]
            flat = shapely.affinity.scale(shape, narrow, 1, origin=tuple(d["at"]))
            km = flat.distance(shapely.Point(d["at"])) * KM
            unlike = min((abs(math.log(a / size)) for a in d["areas"]), default=None)
            # how deep it would be on average, as a part of how high the dam is
            deep = d["volume"] / size / d["high"] if d["high"] else 0
            if km > NEAR:
                continue
            if unlike is None:
                fits = d["land"] in NO_AREA and km < 1.5 and d["high"] >= 20 and (not d["volume"] or 0.1 < deep < 0.9)
                unlike = 1.0
            elif kind == "Reservoir":
                fits = unlike < 1.3
            else:
                fits = kind is None and d["land"] not in OF_ICE and unlike < 0.7 and d["high"] >= 12 and 0.12 < deep < 0.9
            if fits and (kind is None or kind == "Reservoir") and (best is None or unlike + km / 4 < best[0]):
                best = (unlike + km / 4, d)
        year = named and kind == "Reservoir" and named["year"] and named["year"] > 1800 and named["year"]
        if known:
            made, source = known["made"], known["source"]
        elif best:
            made, source = best[1]["year"], GDAT
        elif year:
            made, source = year, NATURAL
        else:
            continue
        title = known["name"] if known else None
        title = title or (named and titled(named)) or (best and written(best[1]["name"]))
        if not title:
            continue
        if best and year and not known and abs(year - made) > 5:
            print("the years differ:", title, round(size), "GDAT", made, "Natural Earth", year)
        dry = shape.difference(shapely.unary_union([islands[i] for i in island_tree.query(shape, "intersects")]))
        spot = shapely.maximum_inscribed_circle(dry, tolerance=0.002).coords[0]
        entry = {"name": title, "at": [round(spot[0], 3), round(spot[1], 3)], "size": round(size), "water": "fresh"}
        new.append(entry | {"made": made, "source": source} | ({"listed": True} if known else {}))

    # a lake is found by its size and by about where it is, so of two alike near each other each needs a box
    sizes: dict[int, list[shapely.Polygon]] = {}
    for size, shape in lakes:
        sizes.setdefault(round(size), []).append(shape)
    kept = []
    for e in new:
        room = 1.6 + 3 * math.sqrt(e["size"]) / 111
        shape = next(s for s in sizes[e["size"]] if s.covers(shapely.Point(e["at"])))
        alike = [s for s in sizes[e["size"]] if s is not shape]
        alike = [s for s in alike if any(off(e["at"], list(p)) < room for p in s.exterior.coords[::20])]
        if alike:
            west, south, east, north = shape.bounds
            box = [math.floor(west * 100) / 100, math.floor(south * 100) / 100, math.ceil(east * 100) / 100, math.ceil(north * 100) / 100]
            if any(shapely.box(*box).intersects(s) for s in alike):
                print("left out, as another is as large:", e["name"], e["size"])
                continue
            e = {"name": e["name"], "at": e["at"], "size": e["size"], "box": box} | e
        kept.append(e)
    names: dict[str, int] = {}
    for e in old + kept:
        names[e["name"]] = names.get(e["name"], 0) + 1
    print("names that several have:", [(e["name"], e["at"], e["size"]) for e in kept if names[e["name"]] > 1])
    for e in kept:
        print("+", e["size"], e["at"], e["name"], e["made"], e["source"])
    lines = [json.dumps(e, ensure_ascii=False) for e in old + kept]
    LAKES.write_text("[\n " + ",\n ".join(lines) + "\n]\n")
    print(len(old), "were there,", len(kept), "reservoirs added")


if __name__ == "__main__":
    main(*sys.argv[1:4])
