"""
Makes what the drawing of the Moon needs: `seas.json`, which has the outlines of its dark plains and says where the lava that filled
them came up, and `craters.json`, which says where its craters are and how wide.

The plains are darker than the highlands round them, so their outlines are read off a map that was made from photographs. The
rays of a few young craters lie over them in white, and are left out of that. The craters come from the catalogue of Head and
others (2010), which has every one that is twenty kilometres wide or more. Where the rims of two of them cross, only the wider
one is kept, because on a small drawing the two would be a tangle.

    pip install numpy pillow
    # the map: https://www.solarsystemscope.com/textures/ (the Moon, 2k)
    # the craters: the file HeadCraters.csv in https://github.com/silburt/DeepMoon, or the table of the paper itself
    python3 tools/earth/moon.py /somewhere/2k_moon.jpg /somewhere/HeadCraters.csv
"""

import csv
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[2] / "packages/assets/src/moon/more"
STEP = 0.05  # degrees
WIDE, TALL = 1024, 512
CELL = 360 / WIDE  # degrees

# A place is part of a sea where the map is darker than this, from 0 for black to 255.
DARK = 124
# The Sea of Cold and the marshes are paler than the others: west, east, south, north, and how dark is dark enough there.
PALE = [(-60, -32, 50, 62, 140), (-32, 6, 54, 62.5, 140), (6, 46, 49, 60, 139), (-42, 12, -12, 14, 133), (24, 44, 36, 47, 132)]
# The far side has a wide dark hollow in the south that is not a sea. Only what is really dark is taken there.
FAR = [(-180, -112, -90, 0, 88), (108, 180, -90, -14, 96), (92, 180, 0, 90, 108), (-180, -100, 0, 90, 100), (-60, -35, -62, -45, 100)]
# Two craters with a dark floor that would be missed: Tsiolkovskiy, which is what one knows the far side by, and Endymion.
FLOORS = [(124, 134, -25, -15, 134), (52, 61, 50, 58, 134)]
# White rays over the seas: longitude, latitude, how far they are painted over, in degrees.
RAYS = [(-20.1, 9.6, 6.5), (-38.0, 8.1, 5.5), (-47.5, 23.7, 4.5), (-11.3, 14.5, 3), (-13.1, 26.7, 1.6), (-29.2, 23.3, 1.6), (-28, 13.5, 3)]
# The smallest sea that is kept, and the smallest piece of high ground within one, in square degrees at the equator.
SMALLEST, ISLE = 5.0, 9.0
# Where the lava came up in the large seas: longitude, latitude, and when that was, as a share of all the lava there would be, from the
# first of it to the last. The Sea of Serenity was the first of the large ones to fill, and the Sea of Rains and the Ocean of Storms
# came later (Needham and Kring, 2017). The order of the others, and the places, are guesses. A sea that is not here fills from its middle.
WELLS = [
    (18, 27, 0, 0.42),
    (31, 9, 0.05, 0.5),
    (35, -15, 0.08, 0.36),
    (51, -7, 0.12, 0.52),
    (59, 17, 0.16, 0.5),
    (-4, 14, 0.2, 0.55),
    (-12, 39, 0.26, 0.74),
    (-22, 27, 0.3, 0.78),
    (-17, -21, 0.3, 0.7),
    (-39, -24, 0.34, 0.7),
    (-23, -9, 0.36, 0.78),
    (-28, 8, 0.42, 0.86),
    (30, 55, 0.36, 0.76),
    (-2, 57, 0.4, 0.8),
    (-38, 57, 0.46, 0.88),
    (-45, 38, 0.5, 0.94),
    (-61, 26, 0.55, 1),
    (-50, 14, 0.5, 0.97),
    (-46, -4, 0.52, 0.95),
]
# How far off a thinned outline may be, in degrees.
OFF = 0.11
# Wider than this it is a basin, and the basins have a file of their own. In kilometres.
WIDEST = 260
# So many craters lie under the lava. There must have been as many there as anywhere else, but where they were is a guess.
BURIED = 120

# Craters that are known by name. They are kept, whatever crosses them.
NAMED = {
    "Copernicus": (-20.1, 9.6),
    "Tycho": (-11.2, -43.3),
    "Kepler": (-38.0, 8.1),
    "Aristarchus": (-47.5, 23.7),
    "Proclus": (46.8, 16.1),
    "Jackson": (-163.1, 22.4),
    "Giordano Bruno": (102.9, 36.0),
    "Langrenus": (61.0, -8.9),
    "Theophilus": (26.3, -11.4),
    "Petavius": (60.7, -25.4),
    "Clavius": (-14.4, -58.8),
    "Plato": (-9.4, 51.6),
    "Gassendi": (-40.0, -17.6),
    "Ptolemaeus": (-1.9, -9.2),
    "Archimedes": (-4.0, 29.7),
    "Posidonius": (29.9, 31.8),
    "Tsiolkovskiy": (128.9, -20.4),
}

# Those that still have bright rays: how many years ago they were made if anybody has said so, how far the longest of their rays go in
# kilometres, and which ways they go, in degrees from north by east. The numbers are those of the page on each in Wikipedia. Where it
# has none the length is a guess from the map.
RAYED = {
    "Copernicus": (8.0e8, 800, [(0, 360)]),
    "Tycho": (1.08e8, 1500, [(0, 250), (300, 360)]),
    "Kepler": (None, 340, [(0, 360)]),
    "Aristarchus": (4.5e8, 330, [(110, 260)]),
    "Proclus": (None, 600, [(300, 360), (0, 75), (120, 150)]),
    "Jackson": (None, 700, [(0, 90), (150, 175), (180, 270)]),
    "Giordano Bruno": (4.0e6, 320, [(0, 360)]),
}


def longitudes() -> np.ndarray:
    return -180 + (np.arange(WIDE) + 0.5) * CELL


def latitudes() -> np.ndarray:
    return 90 - (np.arange(TALL) + 0.5) * CELL


def smooth(grey: np.ndarray, degrees: float) -> np.ndarray:
    """Blur the map by the same distance on the ground everywhere."""

    def kernel(cells: float) -> np.ndarray:
        reach = int(np.ceil(cells * 3))
        line = np.exp(-0.5 * (np.arange(-reach, reach + 1) / cells) ** 2)
        return line / line.sum()

    across = np.empty_like(grey)
    for row, lat in enumerate(latitudes()):
        line = kernel(min(degrees / CELL / max(np.cos(np.radians(lat)), 0.12), 60))
        reach = len(line) // 2
        across[row] = np.convolve(np.pad(grey[row], reach, mode="wrap"), line, mode="valid")
    line = kernel(degrees / CELL)
    reach = len(line) // 2
    padded = np.pad(across, ((reach, reach), (0, 0)), mode="edge")
    return np.stack([np.convolve(padded[:, i], line, mode="valid") for i in range(WIDE)], axis=1)


def depth(grey: np.ndarray) -> np.ndarray:
    """How much darker than dark enough each place is."""
    lon, lat = np.meshgrid(longitudes(), latitudes())
    grey = grey.copy()
    for x, y, far in RAYS:
        away = np.hypot((lon - x) * np.cos(np.radians(y)), lat - y)
        grey = np.where((away < far) & (grey > 92), 92, grey)
    enough = np.full(grey.shape, float(DARK))
    for west, east, south, north, value in PALE + FAR + FLOORS:
        enough[(lon > west) & (lon < east) & (lat > south) & (lat < north)] = value
    return smooth(enough, 1.2) - smooth(grey, 0.55)


def outlines(field: np.ndarray) -> list[np.ndarray]:
    """The lines where the field is 0, as closed rings of longitudes and latitudes. What is above 0 lies to their left."""
    lon, lat = longitudes(), latitudes()
    above = field > 0
    # each cell of four corners has one or two pieces of the line, from one of its sides to another
    ends: dict[tuple, tuple] = {}

    def crossing(side: tuple) -> tuple[float, float]:
        row, column, down = side
        a = field[row, column]
        b = field[row + 1, column] if down else field[row, column + 1]
        u = a / (a - b)
        if down:
            return lon[column], lat[row] + u * (lat[row + 1] - lat[row])
        return lon[column] + u * CELL, lat[row]

    rows, columns = np.nonzero(
        (above[:-1, :-1] != above[1:, :-1]) | (above[:-1, :-1] != above[:-1, 1:]) | (above[:-1, :-1] != above[1:, 1:])
    )
    for r, c in zip(rows.tolist(), columns.tolist()):
        top, left, right, bottom = (r, c, 0), (r, c, 1), (r, c + 1, 1), (r + 1, c, 0)
        # corners from the upper left, clockwise
        corners = [bool(above[r, c]), bool(above[r, c + 1]), bool(above[r + 1, c + 1]), bool(above[r + 1, c])]
        sides = [top, right, bottom, left]
        # going round clockwise, the line leaves the cell where it comes out of the dark and enters where it goes in
        leaves = [sides[i] for i in range(4) if corners[i] and not corners[(i + 1) % 4]]
        enters = [sides[i] for i in range(4) if not corners[i] and corners[(i + 1) % 4]]
        if len(leaves) == 2 and field[r : r + 2, c : c + 2].mean() > 0:
            leaves.reverse()
        for start, end in zip(leaves, enters):
            ends[start] = end
    rings = []
    while ends:
        first, at = next(iter(ends.items()))
        ring = [crossing(first)]
        del ends[first]
        while at != first and at in ends:
            ring.append(crossing(at))
            at = ends.pop(at)
        if at == first:
            rings.append(np.array(ring)[::-1])
    return rings


def area(ring: np.ndarray) -> float:
    """In square degrees at the equator, and more than 0 if the ring runs counterclockwise."""
    x = ring[:, 0] * np.cos(np.radians(ring[:, 1].mean()))
    y = ring[:, 1]
    return float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y) / 2)


def simple(line: np.ndarray, off: float) -> np.ndarray:
    """Fewer corners, with none of the old ones further off than so many degrees (Douglas and Peucker, 1973)."""
    keep = np.zeros(len(line), dtype=bool)
    keep[[0, -1]] = True
    stack = [(0, len(line) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        squash = np.array([np.cos(np.radians(line[a, 1])), 1])
        p, q = line[a] * squash, line[b] * squash
        rest = line[a + 1 : b] * squash
        way = q - p
        long = np.hypot(*way)
        away = np.abs((rest - p) @ np.array([-way[1], way[0]])) / long if long > 1e-9 else np.hypot(*(rest - p).T)
        worst = int(np.argmax(away))
        if away[worst] > off:
            middle = a + 1 + worst
            keep[middle] = True
            stack += [(a, middle), (middle, b)]
    return line[keep]


def deltas(ring: np.ndarray) -> list[int]:
    steps = np.round(ring / STEP).astype(int)
    steps = steps[np.r_[True, np.any(np.diff(steps, axis=0) != 0, axis=1)]]
    return [int(v) for v in np.vstack([steps[:1], np.diff(steps, axis=0)]).ravel()]


def directions(lon: np.ndarray, lat: np.ndarray) -> np.ndarray:
    lon, lat = np.radians(lon), np.radians(lat)
    return np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], axis=-1)


def within(rings: list[np.ndarray]) -> np.ndarray:
    """Which cells of the map lie in a sea. The rings come from the largest to the smallest, so what lies in another comes later."""
    mask = Image.new("L", (WIDE, TALL))
    pen = ImageDraw.Draw(mask)
    for ring in rings:
        pen.polygon([((x + 180) / CELL - 0.5, (90 - y) / CELL - 0.5) for x, y in ring], fill=1 if area(ring) > 0 else 0)
    return np.asarray(mask) > 0


def wells(rings: list[np.ndarray]) -> list[float]:
    """Where the lava came up: longitude, latitude, how far it ran in degrees, and from when to when."""
    lon, lat = np.meshgrid(longitudes(), latitudes())
    found = list(WELLS)
    for i, ring in enumerate(r for r in rings if area(r) > 0):
        alone = within([ring])
        if any(alone[int((90 - y) / CELL), int((x + 180) / CELL)] for x, y, *_ in WELLS):
            continue
        middle = directions(ring[:, 0], ring[:, 1]).mean(axis=0)
        begins = 0.05 + 0.5 * ((i * 0.618) % 1)
        found.append((np.degrees(np.arctan2(middle[1], middle[0])), np.degrees(np.arcsin(middle[2] / np.linalg.norm(middle))), begins, begins + 0.3))
    # every place in a sea is filled from the well that is nearest to it
    places = directions(lon, lat)[within(rings)]
    middles = directions(np.array([w[0] for w in found]), np.array([w[1] for w in found]))
    away = np.degrees(np.arccos(np.clip(places @ middles.T, -1, 1)))
    nearest = away.argmin(axis=1)
    return [
        round(float(v), 2)
        for i, (x, y, begins, ends) in enumerate(found)
        for v in (x, y, away[nearest == i, i].max(initial=0) + 0.8, begins, ends)
    ]


def seas(folder: Path) -> list[np.ndarray]:
    grey = np.asarray(Image.open(folder).convert("L").resize((WIDE, TALL), Image.LANCZOS), dtype=float)
    kept = []
    for ring in outlines(depth(grey)):
        size = area(ring)
        if size > SMALLEST or size < -ISLE:
            half = len(ring) // 2
            line = np.vstack([ring, ring[:1]])
            # a ring is thinned in two halves, because a line needs two ends that are apart
            thin = np.vstack([simple(line[: half + 1], OFF)[:-1], simple(line[half:], OFF)[:-1]])
            kept.append(thin)
    # what is high within a sea runs the other way round, and is taken out of it
    return sorted(kept, key=lambda ring: -abs(area(ring)))


def craters(path: Path, sea: np.ndarray) -> dict:
    with path.open(newline="") as file:
        found = [(float(r["Lon"]), float(r["Lat"]), float(r["Diam_km"])) for r in csv.DictReader(file)]
    found = [c for c in found if c[2] < WIDEST]
    lon, lat, km = np.array(found).T
    x = directions(lon, lat)
    reach = km / 2 / 1737.4
    named = []
    first = []
    for name, (a, b) in NAMED.items():
        away = np.degrees(np.arccos(np.clip(x @ directions(np.array(a), np.array(b)), -1, 1)))
        near = np.where(away < 1.2)[0]
        if len(near) == 0:
            raise SystemExit(f"{name} is not in the catalogue.")
        i = int(near[np.argmax(km[near])])
        first.append(i)
        named.append((name, i))
    order = first + [i for i in np.argsort(-km).tolist() if i not in set(first)]
    kept: list[int] = []
    for i in order:
        if kept:
            others = np.array(kept)
            away = np.arccos(np.clip(x[others] @ x[i], -1, 1))
            clear = (away > 1.04 * (reach[others] + reach[i])) | (away < 0.86 * (reach[others] - reach[i]))
            if not clear.all():
                continue
        kept.append(i)
    kept.sort(key=lambda i: -km[i])
    place = {i: n for n, i in enumerate(kept)}
    on = [n for n, i in enumerate(kept) if sea[min(int((90 - lat[i]) / CELL), TALL - 1), int((lon[i] + 180) / CELL) % WIDE]]
    return {
        "named": [{"name": name, "which": place[i], **rays(name)} for name, i in named],
        "seas": on,
        "buried": buried(sea, km[kept]),
        "craters": [v for i in kept for v in (round(lon[i] * 10), round(lat[i] * 10), round(km[i]))],
    }


def buried(sea: np.ndarray, km: np.ndarray) -> list[int]:
    chance = np.random.default_rng(1969)
    rows, columns = np.nonzero(sea)
    weight = np.cos(np.radians(latitudes()[rows]))
    wide = np.sort(chance.choice(km[km > 42], BURIED))[::-1]
    middles, reach, found = np.empty((0, 3)), np.empty(0), []
    for size in wide:
        for _ in range(60):
            i = chance.choice(len(rows), p=weight / weight.sum())
            lon, lat = longitudes()[columns[i]], latitudes()[rows[i]]
            at, far = directions(lon, lat), size / 2 / 1737.4
            away = np.arccos(np.clip(middles @ at, -1, 1))
            if ((away > 1.06 * (reach + far)) | (away < 0.8 * (reach - far))).all():
                middles, reach = np.vstack([middles, at]), np.append(reach, far)
                found += [round(lon * 10), round(lat * 10), round(size)]
                break
    return found


def rays(name: str) -> dict:
    if name not in RAYED:
        return {}
    at, km, ways = RAYED[name]
    return {"at": at, "rays": km, "ways": ways}


def main(map_: Path, catalogue: Path) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    rings = seas(map_)
    files = {
        "seas": {
            "format": "outlines@1",
            "time": "ago",
            "sources": ["solar-system-scope", "needham-2017"],
            "at": 0,
            "step": STEP,
            "shapes": [{"kind": "sea", "ring": deltas(ring)} for ring in rings],
            "wells": wells(rings),
        },
        "craters": {
            "format": "craters@1",
            "sources": ["head-2010", "wikipedia-ray-system"],
            "step": 0.1,
            **craters(catalogue, within(rings)),
        },
    }
    for name, data in files.items():
        (OUT / f"{name}.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
