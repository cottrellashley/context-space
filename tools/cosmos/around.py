"""
Makes the two tables of what lies round us, galaxies.json and stars.json. The sky of the universe is drawn from them.

    curl -L -o a.zip https://zenodo.org/records/11489180   # Addison: data/2mrs_1175_done.fits, saved as 2mrs.fits
    curl -L -o b.zip https://zenodo.org/records/24739701   # Pace: data/dwarf_all.csv, gc_harris.csv and gc_mw_new.csv
    pip download --no-deps pyongc==1.2.2                   # Mattia Verga: ongc.db
    celestia_1.6.1+dfsg.orig.tar.gz, from old-releases.ubuntu.com: data/galaxies.dsc, stars.txt and nearstars.stc
    python3 -I tools/cosmos/around.py <a folder that holds all of these files>

There are far more galaxies and stars than a page can show, so of each step of distance only the brightest are kept. Then
as many are near the reader at every zoom. docs/sky.md says how that is done and what is made up.
"""
import csv
import json
import re
import sqlite3
import sys
from pathlib import Path

import numpy as np
from scipy.sparse import coo_array
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

OUT = Path(__file__).resolve().parents[2] / "packages/assets/src/universe/data/around"
IN = Path(sys.argv[1])
STEP = 1.26  # one step of distance is so many times as far as the one before
GALAXIES, STARS = 1000, 500  # so many are kept of each step
SHAPED = 60  # so far off a galaxy is still drawn with its shape, in millions of parsecs
FAINTEST = 5.5  # and every star that is brighter than this from here, as the eye sees it without a telescope
HUBBLE, LIGHT = 67.4, 299792.458  # km/s for each million parsecs, as in the curves of the universe, and km/s
ROUND, LENS, SPIRAL, BARRED, LOOSE, CLUSTER = range(6)
SURE = ("NED-1D", "rgb", "cep", "sbf", "SBF", "mem", "tf", "T-F", "method: h", "method: bs", "method: P")
# the north pole and the start of right ascension, in the coordinates of the Galaxy (J2000)
GALACTIC = np.array(
    [
        [-0.0548755604, -0.8734370902, -0.4838350155],
        [0.4941094279, -0.4448296300, 0.7469822445],
        [-0.8676661490, -0.1980763734, 0.4559837762],
    ]
)
chance = np.random.default_rng(7)


def way(lon: np.ndarray, lat: np.ndarray) -> np.ndarray:
    a, b = np.radians(np.asarray(lon, float)), np.radians(np.asarray(lat, float))
    return np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)], -1)


def angles(v: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    return np.degrees(np.arctan2(v[..., 1], v[..., 0])) % 360, np.degrees(np.arcsin(np.clip(v[..., 2], -1, 1)))


def from_equator(ra: np.ndarray, dec: np.ndarray) -> np.ndarray:
    return way(ra, dec) @ GALACTIC.T


def near(a: np.ndarray, b: np.ndarray, degrees: float) -> np.ndarray:
    """For each of a the nearest of b on the sky, or -1."""
    far, i = cKDTree(b).query(a)
    return np.where(far < 2 * np.sin(np.radians(degrees) / 2), i, -1)


def fits(path: Path) -> np.ndarray:
    data, at = path.read_bytes(), 0

    def head() -> dict[str, str]:
        nonlocal at
        out: dict[str, str] = {}
        while True:
            block, at = data[at : at + 2880], at + 2880
            for card in (block[k : k + 80].decode("latin1") for k in range(0, 2880, 80)):
                if card.startswith("END "):
                    return out
                if card[8:10] == "= ":
                    out[card[:8].strip()] = card[10:].split("/")[0].strip().strip("'").strip()

    head()
    h = head()
    kinds = {"A": "S", "E": ">f4", "J": ">i4", "I": ">i2"}
    fields = []
    for k in range(1, int(h["TFIELDS"]) + 1):
        form = h[f"TFORM{k}"]
        fields.append((h[f"TTYPE{k}"], kinds[form[-1]] + ((form[:-1] or "1") if form[-1] == "A" else "")))
    return np.frombuffer(data, np.dtype(fields), count=int(h["NAXIS2"]), offset=at)


def table(name: str) -> list[dict[str, str]]:
    with open(IN / name, encoding="utf8") as f:
        return list(csv.DictReader(f))


def number(text: str, other: float = np.nan) -> float:
    return float(text) if text else other


def kind_of(hubble: str) -> int:
    if re.match(r"E|cE|dE|dSph|cD", hubble):
        return ROUND
    if re.match(r"I|SBm|Sm|dI|P", hubble):
        return LOOSE
    if hubble.startswith("S0"):
        return LENS
    return BARRED if re.match(r"SA?B", hubble) else SPIRAL if hubble.startswith("S") else ROUND


# ---------------------------------------------------------------------------------------------------- galaxies near us
def shapes() -> dict[str, np.ndarray]:
    """How wide a galaxy is and how it lies, from OpenNGC."""
    rows = sqlite3.connect(IN / "ongc.db").execute(
        "select ra, dec, majax, minax, pa, hubble from objects where type = 'G' and majax is not null"
    )
    ra, dec, long, short, turn, hubble = zip(*rows)
    return {
        "way": from_equator(np.degrees(ra), np.degrees(dec)),
        "ra": np.degrees(ra),
        "dec": np.degrees(dec),
        "wide": np.array(long, float) / 2,
        "flat": np.array([(b or a) / a for a, b in zip(long, short)]),
        "turn": np.array([t if t is not None else np.nan for t in turn], float),
        "kind": np.array([kind_of(h or "") for h in hubble]),
    }


def pole_of(ra: np.ndarray, dec: np.ndarray, turn: np.ndarray, flat: np.ndarray) -> np.ndarray:
    """Which way the axis of a disc points that looks so flat and lies so on the sky. Which side is nearer is not known."""
    a, d, p = np.radians(ra), np.radians(dec), np.radians(np.where(np.isnan(turn), chance.uniform(0, 180, len(turn)), turn))
    north = np.stack([-np.sin(d) * np.cos(a), -np.sin(d) * np.sin(a), np.cos(d)], -1)
    east = np.stack([-np.sin(a), np.cos(a), 0 * a], -1)
    across = -np.sin(p)[:, None] * north + np.cos(p)[:, None] * east
    lean = np.sqrt(np.clip((flat**2 - 0.15**2) / (1 - 0.15**2), 0, 1))[:, None]
    side = np.where(chance.random(len(ra)) < 0.5, -1, 1)[:, None]
    return (-lean * way(ra, dec) + side * np.sqrt(1 - lean**2) * across) @ GALACTIC.T


def neighbours(known: dict[str, np.ndarray]) -> dict[str, np.ndarray]:
    """The galaxies nearer than 12 million parsecs whose distance has been measured, and the star clusters of our own."""
    out: dict[str, list] = {k: [] for k in ("way", "far", "light", "kind", "wide", "pole")}

    def put(way_: np.ndarray, far: np.ndarray, light: np.ndarray, kind: np.ndarray, wide: np.ndarray, axis: np.ndarray) -> None:
        for k, v in zip(out, (way_, far, light, kind, wide, axis)):
            out[k].append(v)

    small = [r for r in table("dwarf_all.csv") if r["distance"] and r["M_V"] and r["confirmed_real"] == "1"]
    ra, dec = (np.array([float(r[k]) for r in small]) for k in ("ra", "dec"))
    far = np.array([float(r["distance"]) for r in small]) / 1000
    flat = 1 - np.array([number(r["ellipticity"], 0.2) for r in small])
    axis = pole_of(ra, dec, np.array([number(r["position_angle"]) for r in small]), flat)
    light = np.array([float(r["M_V"]) for r in small])
    wide = np.array([number(r["rhalf"], 0.2) for r in small]) * 2 / 3437.75 * far * 1000
    mine = from_equator(ra, dec)
    put(mine, far, light - 2.3, np.where(light < -13.5, LOOSE, ROUND), wide, axis)

    text = (IN / "galaxies.dsc").read_text(encoding="latin1")
    rows = []
    for name, body in re.findall(r'Galaxy\s+"([^"]*)"\s*\{(.*?)\n\}', text, re.S):
        get = lambda k: re.search(rf"^\s*{k}\s+(\S+)[ \t]*(#.*)?", body, re.M)
        d = get("Distance")
        if name != "Milky Way" and any(s in (d[2] or "") for s in SURE):
            rows.append((float(get("RA")[1]) * 15, float(get("Dec")[1]), float(d[1]) / 3.261564e6, float(get("AbsMag")[1]), kind_of(get("Type")[1].strip('"')), float(get("Radius")[1]) / 3261.564))
    ra, dec, far, light, kind, wide = (np.array(x) for x in zip(*rows))
    w = from_equator(ra, dec)
    new = near(w, mine, 0.12) < 0
    drawn = near(w, known["way"], 0.08)
    flat = np.where(drawn >= 0, known["flat"][drawn], 0.6)
    axis = pole_of(ra, dec, np.where(drawn >= 0, known["turn"][drawn], np.nan), flat)
    measured = {"way": w, "far": far, "new": new}
    here = new & (far < 12)
    put(w[here], far[here], (light - 3.6)[here], kind[here], wide[here], axis[here])

    balls = [r for r in table("gc_harris.csv") + table("gc_mw_new.csv") if r["distance"] and r["M_V"]]
    l, b, d, m = (np.array([float(r[k]) for r in balls]) for k in ("ll", "bb", "distance", "M_V"))
    put(way(l, b), d / 1000, m, np.full(len(l), CLUSTER), 0 * l + 0.01, way(l, b))
    return {k: np.concatenate(v) for k, v in out.items()} | {"measured": measured}


# ----------------------------------------------------------------------------------------------- galaxies further away
def together(w: np.ndarray, speed: np.ndarray) -> np.ndarray:
    """Which galaxies belong to one group: near each other on the sky, and going away about as fast (Huchra and Geller, 1982)."""
    m = np.linspace(-29, -12, 3000)
    x = 10 ** (-0.4 * (m + 24.2 + 5 * np.log10(HUBBLE / 70)))
    many = np.cumsum(x**0.0 * np.exp(-x)) * (m[1] - m[0])
    limit = lambda v: 11.75 - 25 - 5 * np.log10(np.maximum(v, 300) / HUBBLE)
    loose = (np.interp(limit(speed), m, many) / np.interp(limit(1000.0), m, many)) ** (-1 / 3)
    # along the line of sight they may lie further apart than across it, so more are asked than are taken
    i, j = cKDTree(w * (speed / HUBBLE)[:, None]).query_pairs(14, output_type="ndarray").T
    v = (speed[i] + speed[j]) / 2
    k = np.clip((loose[i] + loose[j]) / 2, 1, 4)
    across = np.linalg.norm(w[i] - w[j], axis=1) * v / HUBBLE
    keep = (across < 0.75 * k) & (np.abs(speed[i] - speed[j]) < np.minimum(350 * k, 900))
    ties = coo_array((np.ones(keep.sum()), (i[keep], j[keep])), (len(w), len(w)))
    return connected_components(ties, directed=False)[1]


def far_ones(measured: dict[str, np.ndarray], near_ones: np.ndarray) -> dict[str, np.ndarray]:
    """The 2MASS Redshift Survey. A galaxy goes away from us the faster the further it is, and those of a group are at one place."""
    g = fits(IN / "2mrs.fits")
    w = way(g["GLON"], g["GLAT"])
    g, w = (x[near(w, near_ones, 0.1) < 0] for x in (g, w))
    speed = g["V"].astype(float) + 300 * w[:, 1]  # as the Local Group sees it
    # the Virgo cluster is so heavy that some of its galaxies come towards us
    virgo = (w @ way(283.8, 74.5) > np.cos(np.radians(6.8))) & (speed < 2700)
    speed = np.where(virgo, 16.5 * HUBBLE, np.maximum(speed, 150))
    group = together(w, speed)
    group[virgo] = -1
    z = speed / LIGHT
    far = LIGHT / HUBBLE * (z - 0.236 * z * z)
    same = near(w, measured["way"], 0.06)
    direct = np.where(same >= 0, measured["far"][same], np.nan)
    direct[(np.abs(direct / far - 1) > 0.45) | (far > 60)] = np.nan
    order = np.argsort(group, kind="stable")
    for part in np.split(order, np.flatnonzero(np.diff(group[order])) + 1):
        d = direct[part][~np.isnan(direct[part])]
        middle = 16.5 if virgo[part[0]] else np.median(d) if len(d) else np.median(far[part])
        if len(part) > 2:
            m = w[part].mean(0)
            wide = np.sqrt((np.linalg.norm(w[part] - m / np.linalg.norm(m), axis=1) ** 2).mean()) * middle
            deep = np.clip(chance.normal(0, 0.71, len(part)), -1.8, 1.8) * wide
            far[part] = middle + np.clip(deep, -0.3 * middle, 0.3 * middle)
        else:
            far[part] = middle
    light = g["MKTC"].astype(float) - 25 - 5 * np.log10(far)
    types = [t.decode("latin1") for t in g["TYPE"]]
    kind = np.array([kind_2mrs(t) for t in types])
    # the dust of our own Galaxy hides what lies behind it, so there the sky on both sides is mirrored
    l, b = angles(w)
    band = np.where(np.abs((l + 180) % 360 - 180) < 30, 8, 5)
    side = (np.abs(b) >= band) & (np.abs(b) < 2 * band) & (far > 12)
    l2 = l[side] + chance.normal(0, 1.5, side.sum())
    b2 = np.sign(b[side]) * (2 * band[side] - np.abs(b[side]))
    open_ = np.abs(b) >= band * 0.98
    w = np.concatenate([w[open_], way(l2, b2)])
    far = np.concatenate([far[open_], far[side] * chance.uniform(0.96, 1.04, side.sum())])
    return {"way": w, "far": far, "light": np.concatenate([light[open_], light[side]]), "kind": np.concatenate([kind[open_], kind[side]])}


def threads(w: np.ndarray, far: np.ndarray, pick: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Which way the galaxies round each one lie, and how long a stroke along them is, in tenths of a million parsecs."""
    at = w * far[:, None]
    gap, i = cKDTree(at).query(at[pick], 14)
    d = at[i] - at[i].mean(1, keepdims=True)
    size, axis = np.linalg.eigh(np.einsum("nki,nkj->nij", d, d))
    # they lie along a thread if they are spread one way more than the others
    much = np.clip((1 - np.sqrt(size[:, 1] / size[:, 2])) * 2 - 0.35, 0, 1)
    long = np.where(far[pick] > SHAPED, np.minimum(gap[:, 4] * 0.5, far[pick] * 0.016) * much, 0)
    return axis[:, :, 2], np.round(long * 10)


def kind_2mrs(t: str) -> int:
    """The type is written as in the ZCAT: -9 to -5 are round, up to 0 are lenses, to 9 are spirals, and then come loose ones."""
    try:
        n = int(t[:2])
    except ValueError:
        return SPIRAL if chance.random() < 0.6 else ROUND
    if n <= -4:
        return ROUND
    if n <= 0:
        return LENS
    return (BARRED if t[2:3] in "BX" else SPIRAL) if n < 9 else LOOSE


def rounded(far: np.ndarray) -> np.ndarray:
    """A distance as the tables hold it, in thousandths of its logarithm."""
    return np.round(np.log10(far) * 1000)


def steps(far: np.ndarray) -> np.ndarray:
    # told from the rounded distance, as the page does, or some would be counted with their neighbours
    return np.floor(rounded(far) / 1000 / np.log10(STEP) + 1e-6).astype(int)


def chosen(far: np.ndarray, light: np.ndarray, each: int, always: np.ndarray | None = None) -> np.ndarray:
    """The brightest of each step of distance, nearest step first and the brightest of it first."""
    step, out = steps(far), []
    for s in np.unique(step):
        i = np.flatnonzero(step == s)
        i = i[np.argsort(light[i], kind="stable")]
        out.append(np.concatenate([i[:each], i[each:][always[i[each:]]] if always is not None else i[:0]]))
    return np.concatenate(out)


def save(name: str, data: dict) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    text = json.dumps({k: [int(x) for x in v] if isinstance(v, np.ndarray) else v for k, v in data.items()}, separators=(",", ":"))
    (OUT / name).write_text(text + "\n")
    print(name, len(text) // 1024, "KB")


def galaxies() -> None:
    known = shapes()
    a = neighbours(known)
    b = far_ones(a["measured"], a["way"][a["kind"] != CLUSTER])
    b = {k: v[(b["far"] < 330)] for k, v in b.items()}
    w, far, light, kind = (np.concatenate([a[k], b[k]]) for k in ("way", "far", "light", "kind"))
    pick = chosen(far, light, GALAXIES)
    l, lat = angles(w[pick])
    along, long = threads(w, far, pick)
    along = along * np.where(along[:, 2:] < 0, -1, 1)  # one end of it is as good as the other
    al, ab = (np.where(long > 0, np.round(x), 0) for x in angles(along))
    # how wide the nearer ones are and how they lie: from the lists, or else as one so bright is, and any way
    of = pick[: int((steps(far[pick]) <= steps(np.array([SHAPED]))[0]).sum())]
    wide = 17 * 10 ** (-0.16 * (light[of] + 24))
    pole = way(chance.uniform(0, 360, len(of)), np.degrees(np.arcsin(chance.uniform(-1, 1, len(of)))))
    drawn = near(w[of], known["way"], 0.05)
    has = drawn >= 0
    i = drawn[has]
    wide[has] = known["wide"][i] / 3437.75 * far[of[has]] * 1000
    pole[has] = pole_of(known["ra"][i], known["dec"][i], known["turn"][i], known["flat"][i])
    mine = of < len(a["far"])
    wide[mine], pole[mine] = a["wide"][of[mine]], a["pole"][of[mine]]
    pl, pb = angles(pole)
    save(
        "galaxies.json",
        {
            "format": "around@1",
            "each": GALAXIES,
            "step": STEP,
            "l": np.round(l * 10) % 3600,
            "b": np.round(lat * 10),
            "away": rounded(far[pick]),
            "kind": kind[pick],
            "long": long[len(of) :],
            "alongL": al[len(of) :] % 360,
            "alongB": ab[len(of) :],
            "wide": np.round(np.clip(wide, 0.05, 60) * 10),
            "bright": np.round(light[of] * 10),
            "poleL": np.round(pl) % 360,
            "poleB": np.round(pb),
        },
    )
    s = steps(far[pick])
    print("galaxies", len(pick), "with a shape", len(of), "of which measured", int(has.sum() + (mine & ~has).sum()), {f"{STEP**int(k):.3g}": int((s == k).sum()) for k in np.unique(s)})


# ------------------------------------------------------------------------------------------------------------- stars
# The stars that can be gone to are where apps/universe/src/places.ts has them: galactic longitude and latitude, parsecs.
PLACES = {27989: (199.79, -8.96, 168.1), 70890: (313.94, -1.93, 1.301), 32349: (227.23, -8.89, 2.64), 98298: (71.33, 3.07, 2220)}


def heat(kind: str) -> int:
    """How hot the outside of a star is, from 0 for the hottest to 69 for the coolest of the ordinary ones."""
    m = re.match(r"(?:sd|d|g|c)?([OBAFGKMLT])\s*(\d)?", kind)
    if m:
        return "OBAFGKMLT".index(m[1]) * 10 + int(m[2] or 5)
    return {"W": 0, "D": 20, "C": 62, "S": 62, "N": 62, "R": 60}.get(kind[:1], 45)


def stars() -> None:
    rows = {}
    for line in (IN / "stars.txt").read_text(encoding="latin1").splitlines():
        p = line.split(None, 5)
        if len(p) > 4 and not line.startswith("#"):
            far = float(p[3]) / 3.261564
            rows[int(p[0])] = (float(p[1]), float(p[2]), far, float(p[4]) - 5 * np.log10(far / 10), p[5] if len(p) > 5 else "")
    text = (IN / "nearstars.stc").read_text(encoding="latin1")
    for k, body in enumerate(re.findall(r"^[^\n#{]*\n?\{(.*?)^\}", text, re.S | re.M)):
        get = lambda name: re.search(rf"^\s*{name}\s+(\S+)", body, re.M)
        ra, dec, far, light = (get(n) for n in ("RA", "Dec", "Distance", "AbsMag"))
        seen = get("AppMag")
        if not (ra and dec and far and float(far[1]) > 0 and (light or seen)):
            continue
        d = float(far[1]) / 3.261564
        rows[-1 - k] = (float(ra[1]), float(dec[1]), d, float(light[1]) if light else float(seen[1]) - 5 * np.log10(d / 10), (get("SpectralType") or ["", ""])[1].strip('"'))
    ids = np.array(list(rows))
    ra, dec, far, light = (np.array([r[i] for r in rows.values()]) for i in range(4))
    w = from_equator(ra, dec)
    # a star that is in both lists is taken from the first
    twice = (ids < 0) & (near(w, w[ids > 0], 0.03) >= 0)
    for hip, (l, b, d) in PLACES.items():
        i = np.flatnonzero(ids == hip)[0]
        light[i] += 5 * np.log10(far[i] / d)
        w[i], far[i] = way(l, b), d
    seen = light + 5 * np.log10(far / 10)
    good = ~twice & ((far < 700) | (seen < FAINTEST)) & (far < 3000)
    hot = np.array([heat(r[4]) for r in rows.values()])
    ids, w, far, light, seen, hot = (x[good] for x in (ids, w, far, light, seen, hot))
    pick = chosen(far, light, STARS, seen < FAINTEST)
    l, b = angles(w[pick])
    save(
        "stars.json",
        {
            "format": "around@1",
            "each": STARS,
            "step": STEP,
            "l": np.round(l * 100) % 36000,
            "b": np.round(b * 100),
            "away": rounded(far[pick]),
            "bright": np.round(light[pick] * 10),
            "heat": hot[pick],
        },
    )
    s = steps(far[pick])
    print("stars", len(pick), "seen without a telescope", int((seen < FAINTEST).sum()), {f"{STEP**int(k):.3g}": int((s == k).sum()) for k in np.unique(s)})


galaxies()
stars()
