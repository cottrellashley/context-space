"""
Makes the coasts of today, with the lakes and the islands in them, true to about 300 metres, as one small file for each square of
five degrees. docs/nature.md says how to read them.

    pip download --no-deps basemap-data-hires==2.0.0        # and unpack it
    python3 -I tools/nature/coasts.py <the folder mpl_toolkits/basemap_data in it>

It has the full lines of GSHHG 2.3.6 (Wessel and Smith), which were drawn from maps at 1:250,000 and larger.
"""
import json
import sys
from collections import defaultdict
from multiprocessing import Pool
from pathlib import Path

import numpy as np
import shapely

OUT = Path(__file__).resolve().parents[2] / "packages/nature/src/data/coasts"
STEP = 0.001  # degrees
CELL = 5  # degrees
WIDE, HIGH = 360 // CELL, 180 // CELL
UNIT = round(CELL / STEP)
DETAIL = 200  # metres: how closely a line is followed
LAND, LAKE, ISLAND, ICE = 1, 2, 3, 5  # what the lines are of, in GSHHG. Ice is where the shelves of Antarctica end
LEAST = {LAND: 0.1, LAKE: 1, ISLAND: 0.1, ICE: 0.1}  # square kilometres
INSIDE = 0.0003  # degrees: a corner is asked about so far inside its square, since a coast may run right through it
SHORE = 16  # so many points of the shore of a lake go with it, to say how high it lies

FOLDER = Path(sys.argv[1])


def plainer(job: tuple[int, int, bool]) -> np.ndarray:
    """A ring in steps, with fewer points. It is done a stretch at a time, each at its own distance from the equator."""
    p = np.fromfile(FOLDER / "gshhs_f.dat", "<f4", job[1] // 4, offset=job[0]).reshape(-1, 2).astype(float)
    parts = []
    cuts = np.linspace(0, len(p) - 1, max(3, len(p) // 1500 + 2)).astype(int)
    for a, b in zip(cuts, cuts[1:]):
        flat = np.array([max(0.02, np.cos(np.radians(p[a : b + 1, 1].mean()))), 1.0])
        line = shapely.simplify(shapely.linestrings(p[a : b + 1] * flat), DETAIL / 111_320, preserve_topology=False)
        parts.append(shapely.get_coordinates(line)[:-1] / flat)
    q = np.rint(np.concatenate(parts) / STEP).astype(int)
    q = q[np.any(q != np.roll(q, 1, 0), 1)]
    if len(q) < 3:
        return q[:0]
    # with the land on the left, whoever goes along a line round land goes against the clock, and round a lake with it
    x, y = q.T
    around = np.dot(x, np.roll(y, -1)) - np.dot(np.roll(x, -1), y)
    if (around > 0) == job[2]:
        q = q[::-1]
    return np.concatenate([q, q[:1]])


def cut(ring: np.ndarray) -> np.ndarray:
    """The same with a point more wherever it goes from one square into the next."""
    out = []
    for a, b in zip(ring[:-1].tolist(), ring[1:].tolist()):
        out.append((0.0, a))
        more = []
        for i in (0, 1):
            low, high = sorted((a[i], b[i]))
            for at in range((low // UNIT + 1) * UNIT, high, UNIT):
                u = (at - a[i]) / (b[i] - a[i])
                p = [round(a[k] + (b[k] - a[k]) * u) for k in (0, 1)]
                p[i] = at
                more.append((u, p))
        out += sorted(more)
    p = np.array([p for _, p in out])
    # it begins where it comes over a border, so that no line is in two parts for nothing
    borders = np.flatnonzero(np.any(p % UNIT == 0, 1))
    if len(borders):
        p = np.roll(p, -borders[0], 0)
    p = np.concatenate([p, p[:1]])
    return p[np.concatenate([[True], np.any(p[1:] != p[:-1], 1)])]


def known(rings: list[tuple[int, np.ndarray]]) -> np.ndarray:
    """What there is at the south-west corner of each square: 1 on land, and twice the number of a lake more in one."""
    is_ = np.zeros((HIGH, WIDE), int)
    corners = -180 + np.arange(WIDE) * CELL + INSIDE
    for of, ring in rings:
        p = ring * STEP
        low, high = np.minimum(p[:-1, 1], p[1:, 1]), np.maximum(p[:-1, 1], p[1:, 1])
        for y in range(HIGH):
            lat = 90 - (y + 1) * CELL + INSIDE
            if not low.min() <= lat < high.max():
                continue
            k = np.flatnonzero((low <= lat) & (high > lat))
            x = p[k, 0] + (p[k + 1, 0] - p[k, 0]) * (lat - p[k, 1]) / (p[k + 1, 1] - p[k, 1])
            for v in x.tolist():
                is_[y, np.searchsorted(corners, v) :] ^= of
    return is_


def main() -> None:
    meta = [m.split() for m in (FOLDER / "gshhsmeta_f.dat").read_text().splitlines()]
    meta = [m for m in meta if int(m[0]) in LEAST and float(m[1]) >= LEAST[int(m[0])]]
    with Pool(4) as pool:
        lines = pool.map(plainer, [(int(m[5]), int(m[6]), int(m[0]) == LAKE) for m in meta], chunksize=64)
    lines = [(int(m[0]), float(m[1]), r) for m, r in zip(meta, lines) if len(r)]

    lakes = [(area, r) for kind, area, r in lines if kind == LAKE]
    tree = shapely.STRtree([shapely.Polygon(r).buffer(0) for _, r in lakes])
    rings = [(1, r) for kind, _, r in lines if kind in (LAND, ICE)] + [(2 * (n + 1), r) for n, (_, r) in enumerate(lakes)]
    for kind, _, r in lines:
        if kind == ISLAND:
            home = tree.query(shapely.Point(r[0]), "intersects")
            # an island whose lake was too small is left out with it
            if len(home):
                rings.append((2 * (int(home[0]) + 1), r))
    print(len(rings), "rings,", len(lakes), "lakes,", sum(len(r) for _, r in rings), "points")
    corners = known(rings)

    squares = defaultdict(list)
    for of, ring in rings:
        p = cut(ring)
        a, b = p[:-1], p[1:]
        # where a map ends there is no shore, and Antarctica is cut along Greenwich as well
        edge = (np.abs(a[:, 0]) == round(180 / STEP)) & (a[:, 0] == b[:, 0]) | (a[:, 1] <= round(-89.9 / STEP)) & (b[:, 1] <= round(-89.9 / STEP))
        edge |= (a[:, 0] == 0) & (b[:, 0] == 0) & (a[:, 1] < round(-69 / STEP)) & (b[:, 1] < round(-69 / STEP))
        x = np.floor((a[:, 0] + b[:, 0]) / 2 / UNIT).astype(int) + WIDE // 2
        y = HIGH // 2 - 1 - np.floor((a[:, 1] + b[:, 1]) / 2 / UNIT).astype(int)
        own = np.where(edge, -1, np.clip(y, 0, HIGH - 1) * WIDE + x % WIDE)
        starts = np.flatnonzero(np.diff(own, prepend=-2))
        for i, k in zip(starts, [*starts[1:], len(own)]):
            if own[i] >= 0:
                squares[int(own[i])].append((of, p[i : k + 1]))

    OUT.mkdir(exist_ok=True)
    for old in OUT.glob("*.json"):
        old.unlink()
    rows = []
    for y in range(HIGH):
        row = ""
        for x in range(WIDE):
            corner = int(corners[y, x])
            some = squares.get(y * WIDE + x)
            if not some:
                assert corner < 2, (x, y, corner)
                row += "~#"[corner]
                continue
            row += "x"
            used = sorted({of for of, _ in some if of > 1} | {corner & ~1} - {0})
            number = {0: 0, **{of: 2 * (i + 1) for i, of in enumerate(used)}}
            text = {
                "corner": (corner & 1) + number[corner & ~1],
                "lines": [
                    [1 if of == 1 else number[of], np.diff(p, axis=0, prepend=[[0, 0]]).ravel().tolist()] for of, p in some
                ],
                "lakes": [
                    [round(lakes[of // 2 - 1][0]), np.round(s[np.linspace(0, len(s) - 1, SHORE).astype(int)] * STEP, 2).ravel().tolist()]
                    for of, s in ((of, lakes[of // 2 - 1][1]) for of in used)
                ],
            }
            (OUT / f"{y}-{x}.json").write_text(json.dumps(text, separators=(",", ":")) + "\n")
        rows.append(row)
    about = {"source": "gshhg", "step": STEP, "cell": CELL, "loose": 300, "rows": rows}
    (OUT.parent / "coasts.json").write_text(json.dumps(about, indent=1) + "\n")
    sizes = sorted(f.stat().st_size for f in OUT.glob("*.json"))
    print(len(sizes), "files,", sum(sizes), "bytes, the middle one", sizes[len(sizes) // 2], "and the largest", sizes[-1])


if __name__ == "__main__":
    main()
