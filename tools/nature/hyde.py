"""
Adds up how much land was ploughed and grazed, and how many people there were, from the five-minute maps of HYDE 3.3 (Klein
Goldewijk and others), for each kind of country in each of the 146 regions of ways.json. Every one of those is cut in up to three
parts: where most of the fields lay, where there were fewer, and where there were next to none. What it writes is for totals.ts.

    python3 tools/nature/hyde.py <a folder with cropland.nc, grazing_land.nc, population.nc and urban_population.nc> sums.json

The four files are at https://zenodo.org/records/23208896, a copy of the ones that Utrecht University gives out, 1.7 GB in all.
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import h5py
import numpy as np
from scipy.ndimage import distance_transform_edt, uniform_filter

DATA = Path(__file__).resolve().parents[2] / "packages/nature/src/data"
FILES = {"fields": "cropland", "grazing": "grazing_land", "people": "population", "urban": "urban_population"}
AT = [-10000, -8000, -6000, -5000, -4000, -3000, -2000, -1000, 0, 500, 1000, 1200, 1300, 1400, 1500, 1600, 1700,
      1750, 1800, 1850, 1900, 1950, 1980, 2000, 2023]
HIGH, WIDE = 2160, 4320
# a coast or a small island that falls outside the half-degree map belongs to the nearest cell on it, if that is within two degrees
REACH = 24
# the best land has this much of all fields, and with the next best it is this much. The rest has what is left
BEST, MOST = 0.5, 0.95
# the years that say which land that is
JUDGED = [0, 1000, 1300, 1500, 1700, 1850, 1950, 2000]
# with fewer cells than this a country is not cut up
FEW = 6


def grid(name: str) -> np.ndarray:
    d = json.loads((DATA / f"{name}.json").read_text())
    return np.array([np.repeat(r[::2], r[1::2]) for r in d["rows"]])


def year_map(name: str, year: int, folder: str) -> np.ndarray:
    with h5py.File(f"{folder}/{name}.nc") as f:
        years = np.rint(f["time"][:] / 365).astype(int) + 1
        v = f[name][int(np.flatnonzero(years == year)[0])]
        return v if f["lat"][0] > f["lat"][-1] else v[::-1]


def gather(job: tuple) -> tuple:
    """What there was in each half-degree cell in one year."""
    key, year, folder, cell, many = job
    v = year_map(FILES[key], year, folder)
    v = np.where(v > 0, v, 0).astype(float)
    return key, year, np.bincount(cell.ravel(), v.ravel(), many + 1)


def runs(row: np.ndarray) -> list[int]:
    cut = np.flatnonzero(np.diff(row)) + 1
    at = np.concatenate([[0], cut])
    return np.stack([row[at], np.diff(np.concatenate([at, [len(row)]]))], 1).ravel().tolist()


def main(folder: str, out: str) -> None:
    names = [r["name"] for r in json.loads((DATA / "ways.json").read_text())["regions"]]
    zones = json.loads((DATA / "zones.json").read_text())["zones"]
    region, zone = grid("ways"), grid("zones") // 10
    high, wide = region.shape
    by = HIGH // high
    mine = (region > 0) & (zone > 0)
    far, near = distance_transform_edt(~np.repeat(np.repeat(mine, by, 0), by, 1), return_indices=True)
    land = year_map(FILES["people"], 2000, folder) >= 0
    # the number of the half-degree cell that each of the small ones is counted in, or one more than all of them for none
    cell = np.where(land & (far <= REACH), near[0] // by * wide + near[1] // by, high * wide)
    lat = 90 - (np.arange(HIGH) + 0.5) / 12
    size = np.repeat(((111.2 / 12) ** 2 * np.cos(np.radians(lat)))[:, None], WIDE, 1)
    area = np.bincount(cell.ravel(), np.where(land, size, 0).ravel(), high * wide + 1)[:-1].reshape(high, wide)

    had = {key: np.zeros((len(AT), high, wide)) for key in FILES}
    with ProcessPoolExecutor(4) as pool:
        for key, year, v in pool.map(gather, [(k, y, folder, cell, high * wide) for k in FILES for y in AT]):
            had[key][AT.index(year)] = v[:-1].reshape(high, wide)
            if key == "people" and year == 2000:
                print(f"{v[-1] / v.sum():.2%} of the people of 2000 are in no region")

    # how good the land is, from how full of fields it was in all of those years, with its neighbours so that it has no specks
    good = np.zeros((high, wide))
    for y in JUDGED:
        fields = had["fields"][AT.index(y)]
        good += fields / fields.sum()
    good = uniform_filter(good, 3, mode=("nearest", "wrap")) / np.maximum(uniform_filter(area, 3, mode=("nearest", "wrap")), 1)

    part = np.zeros((high, wide), int)
    lands = []
    for n in range(1, len(names) + 1):
        for z in np.unique(zone[(region == n) & mine]):
            here = np.flatnonzero(((region == n) & (zone == z)).ravel())
            here = here[np.argsort(-good.ravel()[here], kind="stable")]
            worth = np.cumsum(good.ravel()[here] * area.ravel()[here])
            before = np.concatenate([[0], worth[:-1]]) / max(worth[-1], 1e-30)
            cut = len(here) >= FEW and worth[-1] > 0
            of = 1 + (before >= BEST) + (before >= MOST) if cut else np.ones(len(here), int)
            part.ravel()[here] = of
            for p in np.unique(of):
                at = here[of == p]
                sums = {k: [float(f"{v:.4g}") for v in had[k].reshape(len(AT), -1)[:, at].sum(1)] for k in FILES}
                lands.append({"region": names[n - 1], "zone": zones[z], "part": int(p), "land": round(area.ravel()[at].sum()), **sums})
    Path(out).write_text(json.dumps({"at": AT, "rows": [runs(r) for r in part], "lands": lands}))
    print(f"{len(lands)} lands")


if __name__ == "__main__":
    main(*sys.argv[1:3])
