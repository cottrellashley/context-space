"""The buildings of today: outline, height, ground, year, floors and floor area, from the city's open data."""
import csv
import gzip
import pickle

from common import HERE, flat, np
import shapely

csv.field_size_limit(10**9)
FT = 0.3048


def number(s):
    s = (s or "").strip()
    return float(s.replace(".", "").replace(",", ".")) if s else 0.0


def plots():
    """PLUTO by plot: floors, floor area in square metres, class, year."""
    out = {}
    for r in csv.DictReader(gzip.open(HERE / "amr/data/source_snapshot/pluto_26v1.csv.gz", "rt")):
        n = lambda k: float((r[k] or "0").replace(",", "") or 0)
        out[r["BBL"].split(".")[0]] = (n("numfloors"), n("bldgarea") * FT * FT, r["bldgclass"], int(n("yearbuilt")), r["landuse"], r["landmark"], int(n("numbldgs")))
    return out


def buildings():
    lots, out = plots(), []
    for r in csv.DictReader(gzip.open(HERE / "amr/data/source_snapshot/BUILDING.csv.gz", "rt")):
        if r["Feature Code"].replace(".", "") in ("2110",) or not r["the_geom"]:
            continue
        g = shapely.from_wkt(r["the_geom"])
        g = shapely.transform(g, lambda c: np.column_stack(flat(c[:, 0], c[:, 1])))
        g = shapely.make_valid(shapely.simplify(g, 0.35))
        parts = [q for q in shapely.get_parts(g) if q.geom_type == "Polygon" and shapely.area(q) > 6]
        if not parts:
            continue
        bbl = r["Map Pluto BBL"].split(".")[0]
        out.append(dict(parts=parts, area=sum(shapely.area(q) for q in parts), high=number(r["Height Roof"]) * FT, base=number(r["Ground Elevation"]) * FT, year=int(number(r["Construction Year"])), name=r["NAME"], bbl=bbl, bin=r["BIN"], lot=lots.get(bbl) or lots.get(r["BASE_BBL"].split(".")[0]), code=r["Feature Code"].replace(".", "")))
    return out


if __name__ == "__main__":
    b = buildings()
    pickle.dump(b, open(HERE / "buildings.pkl", "wb"))
    print(len(b), "with a plot", sum(1 for x in b if x["lot"]))
    from common import round_
    for x in sorted(b, key=lambda x: -x["high"])[:75]:
        c = shapely.centroid(x["parts"][0]); lon, lat = round_(c.x, c.y)
        print(round(x["high"]), x["year"], x["name"][:28] or "-", x["bbl"], x["bin"], f"{lat:.4f},{lon:.4f}", "area", round(x["area"]), "floors", x["lot"][0] if x["lot"] else None, "fill", round(x["lot"][1] / max(1, x["area"] * x["lot"][0]), 2) if x["lot"] and x["lot"][0] else None, x["lot"][3] if x["lot"] else None)
