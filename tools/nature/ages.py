"""
Says for each square degree of today's map how far north it lay in older ages, and whether it was land or sea.

    pip install pygplates==1.1.0 h5py numpy
    # from https://zenodo.org/records/13628813 fetch 1.8Ga_model_GSF.zip: the plates of Cao and others (2024), CC BY 4.0
    # from https://zenodo.org/records/5460860 fetch Scotese_Wright_2018_Maps_1-88_1degX1deg_PaleoDEMS_nc.zip, CC BY 4.0
    # from https://zenodo.org/records/7994000 fetch paleomap_global_plate_model_v3.zip, the plates of those maps, CC BY 4.0
    python3 tools/nature/ages.py /somewhere/1.8Ga_model_GSF /somewhere/PaleoDEMS_nc_v2 /somewhere/paleomap_model

How far north comes from Cao and others, as on the globe, so that the two agree. Land and sea come from the maps of Scotese and
Wright. Those have plates of their own, so each spot is first carried to where they put it, and the height is read there.
"""

import json
import re
import sys
from pathlib import Path

import h5py
import numpy as np
import pygplates

OUT = Path(__file__).resolve().parents[2] / "packages/nature/src/data/ages.json"
CELL, BAND = 1, 5
SHALLOW = -200  # metres: the sea over a continent, against the deep one
SEAS_FROM = 540  # millions of years, the first map of land and sea
TIMES = [*range(10, 541, 10), *range(600, 1801, 50)]
LAND, SHELF, DEEP = 0, 1, 2

LATS = 90 - CELL / 2 - np.arange(180 // CELL) * CELL
LONS = -180 + CELL / 2 + np.arange(360 // CELL) * CELL
POINTS = [pygplates.PointOnSphere(lat, lon) for lat in LATS for lon in LONS]


def carried(polygons: str, rotations: list[str]):
    """Which plate each spot of today is on, and since when, with a way to ask where it was."""
    model = pygplates.RotationModel(rotations)
    found = pygplates.PlatePartitioner(polygons, model)
    plates, since = np.full(len(POINTS), -1), np.zeros(len(POINTS))
    for i, p in enumerate(POINTS):
        on = found.partition_point(p)
        if on:
            plates[i] = on.get_feature().get_reconstruction_plate_id()
            since[i] = min(4e3, on.get_feature().get_valid_time()[0])
    xyz = np.array([p.to_xyz() for p in POINTS])

    def at(time: int) -> tuple[np.ndarray, np.ndarray]:
        out = np.full((len(POINTS), 3), np.nan)
        for plate in np.unique(plates[plates >= 0]):
            pick = plates == plate
            turn = model.get_rotation(float(time), int(plate), 0.0)
            pole, angle = turn.get_euler_pole_and_angle()
            k = np.array(pole.to_xyz())
            v = xyz[pick]
            out[pick] = v * np.cos(angle) + np.cross(k, v) * np.sin(angle) + np.outer(v @ k, k) * (1 - np.cos(angle))
        return np.degrees(np.arcsin(np.clip(out[:, 2], -1, 1))), np.degrees(np.arctan2(out[:, 1], out[:, 0]))

    return plates, since, at


def heights(folder: Path) -> dict[int, np.ndarray]:
    """The maps of Scotese and Wright, by their age, with the south pole first."""
    out = {}
    for f in folder.rglob("*.nc"):
        age = re.search(r"_(\d+)Ma", f.name)
        if not age:
            continue
        with h5py.File(f) as h:
            lat, z = h["lat"][:], h["z"][:]
            out[int(age[1])] = z if lat[0] < lat[-1] else z[::-1]
    return out


def main(cao: Path, dems: Path, paleomap: Path) -> None:
    plates, _, north = carried(
        str(cao / "shapes_continents.gpmlz"), [str(cao / "1000_0_rotfile.rot"), str(cao / "1800_1000_rotfile.rot")]
    )
    theirs, since, where = carried(
        str(paleomap / "PALEOMAP_PlatePolygons.gpml"), [str(paleomap / "PALEOMAP_PlateModel.rot")]
    )
    maps = heights(dems)
    today = np.repeat(LATS, len(LONS))
    # where the maps have no answer, what is land today was land, and the edges of the continents were under water
    now = maps[0]
    dry = np.repeat(np.repeat(now[1:, 1:] >= 0, 1, 0), 1, 1)[::-1].reshape(-1)
    ages = []
    for time in TIMES:
        lat = np.where(plates >= 0, north(time)[0], today)
        band = np.clip(((90 - lat) // BAND).astype(int), 0, 180 // BAND - 1)
        kind = np.where(plates >= 0, np.where(dry, LAND, SHELF), DEEP)
        if time <= SEAS_FROM:
            z = maps[min(maps, key=lambda a: abs(a - time))]
            y, x = where(time)
            known = (theirs >= 0) & (since >= time) & (plates >= 0)
            row = np.round((np.nan_to_num(y) + 90) * (z.shape[0] - 1) / 180).astype(int)
            col = np.round((np.nan_to_num(x) + 180) * (z.shape[1] - 1) / 360).astype(int)
            deep = z[row, col]
            read = np.where(deep >= 0, LAND, np.where(deep >= SHALLOW, SHELF, DEEP))
            kind = np.where(known, read, kind)
            if time in (10, 70, 100, 300, 540):
                print("  no answer for", round(float((~known & (plates >= 0)).sum() / (plates >= 0).sum()), 3))
        codes = (band * 3 + kind).reshape(len(LATS), len(LONS))
        rows = []
        for line in codes:
            cuts = np.flatnonzero(np.diff(line)) + 1
            ends = [0, *cuts.tolist(), len(line)]
            rows.append([int(n) for a, b in zip(ends, ends[1:]) for n in (line[a], b - a)])
        ages.append({"ago": time * 1_000_000, "rows": rows})
        if time in (10, 70, 100, 250, 300, 540):
            size = np.cos(np.radians(today))
            print(time, "land", round(float(size[kind == LAND].sum() / size.sum()), 3), "shallow", round(float(size[kind == SHELF].sum() / size.sum()), 3))
    head = {
        "sources": ["cao-2024", "scotese-wright-2018", "kocsis-scotese-2023"],
        "cell": CELL,
        "band": BAND,
        "kinds": ["land", "shallow", "deep"],
        "seas": SEAS_FROM * 1_000_000,
    }
    lines = ",\n".join(json.dumps(a, separators=(",", ":")) for a in ages)
    OUT.write_text(json.dumps(head, separators=(",", ":"))[:-1] + ',\n"ages":[\n' + lines + "\n]}\n")


if __name__ == "__main__":
    main(*(Path(p) for p in sys.argv[1:4]))
