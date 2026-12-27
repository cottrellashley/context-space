"""Where each kind of country lies, on a grid of half a degree.

Get Ecoregions2017.zip from https://storage.googleapis.com/teow2016/Ecoregions2017.zip (RESOLVE, CC BY 4.0), unpack it,
and run this with the path of its .shp file:

    python3 -I tools/nature/zones.py /tmp/eco/Ecoregions2017.shp packages/nature/src/data/zones.json

Each row of the grid is a list of runs: a code, and for how many cells it goes on. The code is the zone times ten plus
the realm, and 0 is the sea. The first row is the north, and the first cell is the west.
"""

import json
import sys

import numpy as np
import shapefile
from PIL import Image, ImageDraw

ZONES = {
    1: "rainforest", 2: "dry-forest", 3: "dry-forest", 4: "mixed-forest", 5: "conifer-forest", 6: "taiga",
    7: "savanna", 8: "steppe", 9: "wet-grass", 10: "mountain-grass", 11: "tundra", 12: "mediterranean",
    13: "desert", 14: "mangrove", 0: "ice",
}  # fmt: skip
NAMES = [
    "sea", "rainforest", "dry-forest", "savanna", "mixed-forest", "conifer-forest", "taiga", "steppe", "wet-grass",
    "mountain-grass", "tundra", "mediterranean", "desert", "mangrove", "ice",
]  # fmt: skip
REALMS = {
    "Nearctic": 0, "Neotropic": 1, "Palearctic": 2, "Afrotropic": 3, "Indomalayan": 4, "Australasia": 5,
    "Oceania": 6, "Antarctica": 7,
}  # fmt: skip
REALM_NAMES = [
    "north-america", "south-america", "europe-and-north-asia", "africa", "south-asia", "australia", "pacific",
    "antarctica", "madagascar",
]  # fmt: skip
FINE = 10  # cells in a degree while drawing
STEP = 5  # of those, along the side of one cell of the grid


def realm_of(name, box):
    west, south, east, north = box
    x, y = (west + east) / 2, (south + north) / 2
    if name == "Afrotropic" and 43 < x < 58 and -27 < y < -10:
        return 8
    if name == "Australasia" and x > 165 and y < -30:  # New Zealand has none of Australia's animals
        return 6
    return REALMS.get(name, 2)


def main(shp, out):
    wide, high = 360 * FINE, 180 * FINE
    fine = np.zeros((high, wide), dtype=np.uint8)
    reader = shapefile.Reader(shp, encoding="latin-1")
    for sr in reader.iterShapeRecords():
        biome, name = int(sr.record["BIOME_NUM"]), sr.record["REALM"]
        rock = biome in (98, 99) or biome == 11 and "ice" in sr.record["ECO_NAME"].lower()
        zone = NAMES.index("ice" if rock else ZONES.get(biome, "ice"))
        ends = [*sr.shape.parts, len(sr.shape.points)]
        rings = [sr.shape.points[a:b] for a, b in zip(ends, ends[1:])]
        west, south, east, north = sr.shape.bbox
        x0, y0 = max(0, int((west + 180) * FINE)), max(0, int((90 - north) * FINE))
        x1, y1 = min(wide, int((east + 180) * FINE) + 2), min(high, int((90 - south) * FINE) + 2)
        mask = Image.new("L", (x1 - x0, y1 - y0))
        pen = ImageDraw.Draw(mask)
        # an area goes with the clock and a hole against it
        for hole in (False, True):
            for ring in rings:
                area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:]))
                if (area > 0) == hole:
                    on = [((x + 180) * FINE - x0, (90 - y) * FINE - y0) for x, y in ring]
                    pen.polygon(on, fill=0 if hole else 1)
        inside = np.asarray(mask) > 0
        fine[y0:y1, x0:x1][inside] = zone * 10 + realm_of(name, sr.shape.bbox)
        if rock:
            south_of = fine[int(145 * FINE) :]
            south_of[south_of // 10 == NAMES.index("ice")] = NAMES.index("ice") * 10 + 7
    rows = []
    for j in range(high // STEP):
        row = []
        for i in range(wide // STEP):
            cell = fine[j * STEP : (j + 1) * STEP, i * STEP : (i + 1) * STEP].ravel()
            land = cell[cell > 0]
            code = int(np.bincount(land).argmax()) if len(land) * 3 >= len(cell) else 0
            if row and row[-2] == code:
                row[-1] += 1
            else:
                row += [code, 1]
        rows.append(row)
    text = ",\n".join(json.dumps(r, separators=(",", ":")) for r in rows)
    head = {"source": "resolve-2017", "cell": STEP / FINE, "zones": NAMES, "realms": REALM_NAMES}
    with open(out, "w", encoding="utf-8") as f:
        f.write(json.dumps(head)[:-1] + ',\n"rows": [\n' + text + "\n]}\n")


main(*sys.argv[1:3])
