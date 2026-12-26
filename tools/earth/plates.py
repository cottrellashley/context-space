"""
Makes the Earth's moving land from the plate model of Cao and others (2024), which covers the last 1.8 billion years.

    pip install pygplates==1.1.0 shapely==2.1.2 numpy
    # from https://zenodo.org/records/13628813 fetch 1.8Ga_model_GSF.zip and unzip it
    python3 tools/earth/plates.py /somewhere/1.8Ga_model_GSF

Every piece of land is kept where it is today and rides on a plate. A plate is a list of turns, each of which carries
today's position to the position at that moment. Between two of them the engine turns evenly, and keys are left out
wherever that comes within TURN of the model.

The land of the model is cut up by rock type and age. Pieces that move as one and are of one age are joined here, so
that no seam is drawn inside a continent.
"""

import json
import math
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import pygplates
from land import deltas, joined

OUT = Path(__file__).resolve().parents[2] / "packages/assets/src/earth/data/plates.json"
OLDEST = 1800  # millions of years, where the model starts
EVERY = 5  # millions of years between looks at the model
TURN = math.radians(0.3)
SAME = math.radians(0.3)  # two plates that are never further apart than this move as one
STEP = 0.05  # degrees

# In kilometres: how finely an edge is followed, how small a piece is left out, how far pieces reach under their
# neighbours so that no crack opens between them.
KINDS = {
    "continent": {"file": "shapes_continents.gpmlz", "detail": 30, "least": 60_000, "reach": 12},
    "coast": {"file": "shapes_coasts.gpmlz", "detail": 14, "least": 6_000, "reach": 10},
}


def round_age(ma: float) -> float:
    """The age of a piece, to the nearest 20 million years, and to the nearest 100 before the first animals."""
    if ma >= 4000:
        return 4000.0
    step = 20 if ma < 600 else 100
    return float(max(step, round(ma / step) * step))


def quaternion(rotation: pygplates.FiniteRotation) -> np.ndarray:
    if rotation.represents_identity_rotation():
        return np.array([0.0, 0.0, 0.0, 1.0])
    pole, angle = rotation.get_euler_pole_and_angle()
    return np.array([*(math.sin(angle / 2) * np.array(pole.to_xyz())), math.cos(angle / 2)])


def between(a: np.ndarray, b: np.ndarray, t: float) -> np.ndarray:
    cos = float(np.clip(a @ b, -1, 1))
    if cos > 1 - 1e-12:
        return a
    w = math.acos(cos)
    return (math.sin((1 - t) * w) * a + math.sin(t * w) * b) / math.sin(w)


def apart(a: np.ndarray, b: np.ndarray) -> float:
    return 2 * math.acos(min(1.0, abs(float(a @ b))))


def motion(model: pygplates.RotationModel, plate: int, times: range) -> np.ndarray:
    turns: list[np.ndarray] = []
    for t in times:
        q = quaternion(model.get_rotation(float(t), plate, 0.0))
        if turns and turns[-1] @ q < 0:
            q = -q
        turns.append(q)
    return np.array(turns)


def thinned(times: list[int], turns: np.ndarray) -> list[int]:
    """Which looks to keep: the fewest that stay within TURN of the rest."""
    keep = {0, len(times) - 1}
    todo = [(0, len(times) - 1)]
    while todo:
        a, b = todo.pop()
        worst, at = 0.0, -1
        for i in range(a + 1, b):
            guess = between(turns[a], turns[b], (times[i] - times[a]) / (times[b] - times[a]))
            off = apart(guess, turns[i])
            if off > worst:
                worst, at = off, i
        if worst > TURN:
            keep.add(at)
            todo += [(a, at), (at, b)]
    return sorted(keep)


def main(folder: Path) -> None:
    model = pygplates.RotationModel([str(folder / "1000_0_rotfile.rot"), str(folder / "1800_1000_rotfile.rot")])
    times = list(range(0, OLDEST + 1, EVERY))

    pieces = []
    for kind, how in KINDS.items():
        for f in pygplates.FeatureCollection(str(folder / how["file"])):
            begin, end = f.get_valid_time()
            if end > 0 or begin < 1:
                continue
            for g in f.get_geometries():
                if isinstance(g, pygplates.PolygonOnSphere):
                    ring = np.array([p.to_xyz() for p in g.get_exterior_ring_points()])
                    pieces.append((kind, f.get_reconstruction_plate_id(), round_age(min(begin, 4000)), ring))

    # Plates that move as one become one.
    leaders: list[tuple[int, np.ndarray]] = []
    rides: dict[int, int] = {}
    size: dict[int, float] = defaultdict(float)
    for _, plate, _, ring in pieces:
        size[plate] += abs(pygplates.PolygonOnSphere([tuple(p) for p in ring]).get_area())
    for plate in sorted(size, key=lambda p: -size[p]):
        turns = motion(model, plate, times)
        for leader, lead in leaders:
            if all(apart(a, b) < SAME for a, b in zip(turns, lead)):
                rides[plate] = leader
                break
        else:
            leaders.append((plate, turns))
            rides[plate] = plate

    groups = defaultdict(list)
    for kind, plate, begin, ring in pieces:
        groups[kind, rides[plate], begin].append(ring)
    shapes = []
    for (kind, plate, begin), rings in sorted(
        groups.items(), key=lambda g: (g[0][0] != "continent", -g[0][2], g[0][1])
    ):
        how = KINDS[kind]
        for ring, hole in joined(rings, how["detail"], how["least"], how["reach"]):
            shape = {"plate": plate, "kind": kind, "from": int(begin * 1e6), "to": 0, "ring": deltas(ring, STEP)}
            if hole:
                shape["hole"] = True
            shapes.append(shape)

    used = {s["plate"] for s in shapes}
    oldest = {p: max(s["from"] for s in shapes if s["plate"] == p) / 1e6 for p in used}
    plates = []
    for plate, turns in sorted(leaders, key=lambda x: x[0]):
        if plate not in used:
            continue
        n = min(len(times), math.ceil(oldest[plate] / EVERY) + 1)
        keep = thinned(times[:n], turns[:n])
        plates.append(
            {
                "id": plate,
                "at": [int(times[i] * 1e6) for i in keep],
                "turn": [[round(float(v), 4) + 0.0 for v in turns[i]] for i in keep],
            }
        )
    data = {
        "format": "plates@1",
        "time": "ago",
        "sources": ["cao-2024"],
        "known": int(OLDEST * 1e6),
        "step": STEP,
        "plates": plates,
        "shapes": shapes,
    }
    OUT.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(
        len(size),
        "plates in,",
        len(plates),
        "out,",
        sum(len(p["at"]) for p in plates),
        "turns,",
        len(shapes),
        "shapes,",
        sum(len(s["ring"]) // 2 for s in shapes),
        "points",
    )


main(Path(sys.argv[1]))
