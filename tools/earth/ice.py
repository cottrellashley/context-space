"""
Makes `ice.json`: how far the ice sheets of the last eighty thousand years reached, every 2,500 years, as how deep inside the ice
each point of a grid lies. Between two such grids there is always a third, so the drawing can hold any moment between them.

The outlines are those of PaleoMIST 1.0 (Gowan and others, 2021), as its author keeps them with the program that made it.

    pip install shapely==2.1.2 numpy
    python3 tools/earth/ice.py /somewhere/empty        # downloads what is missing there, 90 MB
"""

import json
import sys
import urllib.request
from pathlib import Path

import numpy as np
import shapely
from land import RADIUS, Flat
from shapely.geometry import Polygon
from shapely.ops import unary_union

HOME = "https://raw.githubusercontent.com/evangowan/icesheet/master/global"
OUT = Path(__file__).resolve().parents[2] / "packages/assets/src/earth/more/ice.json"
TIMES = range(0, 80_001, 2_500)
# West, south, how many columns and rows, and from one to the next. In degrees.
GRIDS = {
    "North_America": (-174, 36, 84, 51, 2, 1),
    "Eurasia": (-16, 47, 56, 40, 2, 1),
    "Patagonia": (-80, -59, 19, 36, 1, 1),
}
# How deep inside the ice a point lies is told in tenths of a degree, and not beyond four of them.
MOST = 40
KILOMETRES = RADIUS * np.pi / 1800


def on_globe(lon: np.ndarray, lat: np.ndarray) -> np.ndarray:
    a, b = np.radians(lon), np.radians(lat)
    return np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)], axis=1)


def outlines(path: Path) -> list[np.ndarray]:
    """Every ring in a file of GMT. A line that begins with > starts a new one."""
    found, ring = [], []
    for line in [*path.read_text().splitlines(), ">"]:
        if line.startswith(">"):
            if len(ring) > 3:
                found.append(np.array(ring))
            ring = []
        elif line and not line.startswith("#"):
            ring.append([float(x) for x in line.split()[:2]])
    return found


def depths(folder: Path, region: str, time: int) -> np.ndarray:
    west, south, wide, tall, east, north = GRIDS[region]
    path = folder / f"{region}-{time}.gmt"
    if not path.exists():
        urllib.request.urlretrieve(f"{HOME}/{region}/margins/{time}.gmt", path)
    lat, lon = np.meshgrid(south + north * np.arange(tall), west + east * np.arange(wide), indexing="ij")
    points = on_globe(lon.ravel(), lat.ravel())
    flat = Flat(points)
    ice = [Polygon(flat.down(on_globe(r[:, 0], r[:, 1]))).buffer(0) for r in outlines(path)]
    # a sheet thinner than the grid would come and go between its points
    whole = unary_union(ice).simplify(3)
    whole = whole.buffer(12).buffer(-12) if region != "Patagonia" else whole.buffer(25)
    whole = unary_union([p for p in getattr(whole, "geoms", [whole]) if p.area > 25_000])
    at = shapely.points(flat.down(points))
    if whole.is_empty:
        return np.zeros(len(points), dtype=int)
    away = shapely.distance(at, whole.boundary) * np.where(shapely.contains(whole, at), 1, -1)
    return np.clip(np.round(away / KILOMETRES), -MOST, MOST).astype(int) + MOST


def letters(depth: np.ndarray) -> str:
    """One letter for each point, from # on. The backslash is left out, because it means something else in a file like this."""
    return "".join(chr(35 + d + (35 + d >= 92)) for d in depth.tolist())


def main(folder: Path) -> None:
    grids = []
    for region, (west, south, wide, tall, east, north) in GRIDS.items():
        rows = [letters(depths(folder, region, time)) for time in TIMES]
        grids.append({"west": west, "south": south, "wide": wide, "tall": tall, "step": [east, north], "rows": rows})
        print(region, sum(map(len, rows)), "letters")
    data = {
        "format": "depths@1",
        "time": "ago",
        "sources": ["gowan-2021"],
        "at": list(TIMES),
        # what a letter is worth: the first is this far outside the ice, and each next one is so much further in, in degrees
        "from": -MOST / 10,
        "each": 0.1,
        "grids": grids,
    }
    OUT.write_text(json.dumps(data, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
