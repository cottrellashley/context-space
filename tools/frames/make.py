"""Works out the frames of the sky and writes them to content/frames.

Run it with `python3 tools/frames/make.py`. It needs numpy and scipy. With `--check` it compares the planets and the
Moon with the ephemeris of astropy and writes nothing.

Sources:
- the paths of the planets: E. M. Standish, Approximate Positions of the Planets, JPL, table 1 (1800 to 2050)
  https://ssd.jpl.nasa.gov/planets/approx_pos.html
- how the Sun, the planets and the Moon turn, and their radii: B. A. Archinal and others, Report of the IAU Working
  Group on Cartographic Coordinates and Rotational Elements: 2015, doi 10.1007/s10569-017-9805-5. Compared with the
  file pck00011.tpc of NAIF at JPL. For Mars and the Moon the terms that go up and down are put in as they were at 2000
- the path of the Moon: J. Meeus, Astronomical Algorithms, 1998, chapter 47
- the turning of the Earth and the way its axis sways: IAU 1982 sidereal time, and N. Capitaine and others, 2003,
  doi 10.1051/0004-6361:20031539 (5,028.8 seconds of arc in a hundred years)
- the size of the universe through time: Planck Collaboration, Planck 2018 results VI, table 2, last column,
  arXiv 1807.06209
- the place of the Sun in the Milky Way: GRAVITY Collaboration, 2019, arXiv 1904.05721 (8.178 kpc); Bennett and Bovy,
  2019, arXiv 1809.03507 (20.8 pc above the plane)
"""

import json
import math
import pathlib
import sys

import numpy as np
from scipy.integrate import quad

HERE = pathlib.Path(__file__).resolve().parents[2] / "content" / "frames"
AU = 149_597_870_700
PC = 3.085_677_581_491_367e16
TILT = math.radians(23.439_291_1)  # between the equator and the ecliptic at 2000
CENTURY = 36525

# a (au), e, inclination, mean longitude and its rate a century, longitude of the nearest point and its rate, node and its rate
ORBITS = {
    "mercury": (0.38709927, 0.20563593, 7.00497902, 252.25032350, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081),
    "venus": (0.72333566, 0.00677672, 3.39467605, 181.97909950, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418),
    "earth-moon": (1.00000261, 0.01671123, -0.00001531, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0.0, 0.0),
    "mars": (1.52371034, 0.09339410, 1.84969142, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343),
    "jupiter": (5.20288700, 0.04838624, 1.30439695, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106),
    "saturn": (9.53667594, 0.05386179, 2.48599187, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794),
    "uranus": (19.18916464, 0.04725744, 0.77263783, 313.23810451, 428.48202785, 170.95427630, 0.40805281, 74.01692503, 0.04240589),
    "neptune": (30.06992276, 0.00859048, 1.77004347, -55.12002969, 218.45945325, 44.96476227, -0.32241464, 131.78422574, -0.00508664),
}

# right ascension and declination of the north pole, longitude 0 at 2000 and its rate a day, radii in km
TURNS = {
    "sun": (286.13, 63.87, 84.176, 14.1844, 695700, 695700),
    "mercury": (281.0103, 61.4155, 329.5988, 6.1385108, 2440.53, 2438.26),
    "venus": (272.76, 67.16, 160.20, -1.4813688, 6051.8, 6051.8),
    # counted from the equinox, which goes back by 50.29 seconds of arc a year
    "earth": (0.0, 90.0, 190.147, 360.98564736629, 6378.137, 6356.752314245),
    "moon": (266.8577, 65.6411, 41.1953, 13.17635815, 1737.4, 1737.4),
    "mars": (317.68143, 52.88650, 176.630, 350.89198226, 3396.19, 3376.20),
    "jupiter": (268.056595, 64.495303, 284.95, 870.5360000, 71492, 66854),
    "saturn": (40.589, 83.537, 38.90, 810.7939024, 60268, 54364),
    "uranus": (257.311, -15.175, 203.81, -501.1600928, 25559, 24973),
    "neptune": (299.36, 43.46, 249.978, 541.1397757, 24764, 24341),
}

STANDISH = {"source": "standish-approx-pos", "where": "table 1"}
ARCHINAL = {"source": "archinal-2018", "where": "tables 1, 2 and 4"}


def rx(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


EQUATOR_TO_ECLIPTIC = rx(-TILT)


def quaternion(m):
    """x, y, z, w of a rotation."""
    w = math.sqrt(max(0, 1 + m[0, 0] + m[1, 1] + m[2, 2])) / 2
    x = math.copysign(math.sqrt(max(0, 1 + m[0, 0] - m[1, 1] - m[2, 2])) / 2, m[2, 1] - m[1, 2])
    y = math.copysign(math.sqrt(max(0, 1 - m[0, 0] + m[1, 1] - m[2, 2])) / 2, m[0, 2] - m[2, 0])
    z = math.copysign(math.sqrt(max(0, 1 - m[0, 0] - m[1, 1] + m[2, 2])) / 2, m[1, 0] - m[0, 1])
    return [round(v, 12) for v in (x, y, z, w)]


def spin(name):
    ra, dec, w0, rate, _, _ = TURNS[name]
    if name == "earth":  # the report leaves the Earth out; this is the angle of its rotation at 2000
        ra, w0 = -90.0, 280.460_618_37 + 0.0
    a, d = math.radians(ra), math.radians(dec)
    north = np.array([math.cos(d) * math.cos(a), math.cos(d) * math.sin(a), math.sin(d)])
    node = np.array([math.cos(a + math.pi / 2), math.sin(a + math.pi / 2), 0.0])
    w = math.radians(w0)
    zero = node * math.cos(w) + np.cross(north, node) * math.sin(w)
    north, zero = EQUATOR_TO_ECLIPTIC @ north, EQUATOR_TO_ECLIPTIC @ zero
    here = np.cross([0, 0, 1], north)
    here /= np.linalg.norm(here)
    start = math.degrees(math.atan2(zero @ np.cross(north, here), zero @ here)) % 360
    return {
        "kind": "spin",
        "north": [round(float(v), 9) for v in north],
        "days": round(360 / rate, 12),
        "start": round(start, 6),
        **({"sway": -25772} if name == "earth" else {}),
    }


def orbit(name):
    a, e, i, l0, l1, p0, p1, n0, n1 = ORBITS[name]
    return {
        "kind": "orbit",
        "half": f"{a} au",
        "eccentricity": e,
        "inclination": i,
        "node": n0 % 360,
        "nearest": round((p0 - n0) % 360, 8),
        "start": round((l0 - p0) % 360, 8),
        "days": round(360 * CENTURY / (l1 - p1), 9),
        "drift": {"node": n1, "nearest": round(p1 - n1, 8)},
    }


def moon():
    # mean longitude, longitude of the nearest point and node at 2000, and their rates a century (Meeus)
    # Meeus counts from the equinox of the date, which goes back a little each year; here the axes stay those of 2000
    back = 1.396971
    l0, l1 = 218.3164477, 481267.88123421 - back
    p0, p1 = 83.3532465, 4069.0137287 - back
    n0, n1 = 125.0445479, -1934.1362891 - back
    return {
        "kind": "orbit",
        "half": "383397.8 km",
        "eccentricity": 0.0549006,
        "inclination": 5.1453964,
        "node": n0,
        "nearest": round((p0 - n0) % 360, 7),
        "start": round((l0 - p0) % 360, 7),
        "days": round(360 * CENTURY / (l1 - p1), 9),
        "drift": {"node": n1, "nearest": round(p1 - n1, 7)},
    }


def moon_through_time():
    """How far off the Moon was, from what has been measured and what has been worked out, and so how long it took for a round."""
    today = moon()
    a, days, e = float(today["half"].split()[0]) * 1000, today["days"], today["eccentricity"]
    earth = 6371e3
    # where the great impact leaves the lump that becomes the Moon, 14 hours after the two worlds touched: how far off, and
    # how far round, both from middles.bin of great-impact. Its plane is that of the impact
    left, round_ = 3.565 * earth, 107.0
    struck, when = 2000 - 4519000000, "4519 Ma + 14 hours"
    p = struck - 1
    day = 365 * p + p // 4 - p // 100 + p // 400 - 730119 - 0.5 + 14 / 24
    nearest = today["node"] + today["nearest"] + (today["drift"]["node"] + today["drift"]["nearest"]) * day / CENTURY
    true = math.radians((round_ - nearest) % 360)
    x = 2 * math.atan2(math.sqrt(1 - e) * math.sin(true / 2), math.sqrt(1 + e) * math.cos(true / 2))
    first = left / (1 - e * math.cos(x)) / earth
    today["start"] = [[when, round(math.degrees(x - e * math.sin(x)) % 360, 4)], ["2000-01-01 12:00", today["start"]]]

    # At first the tides moved it out as the 2/13th power of time (Murray and Dermott, Solar System Dynamics, section 4.9), to
    # 19 radii of the Earth, where its rocks melted once more
    grew = lambda years: (first**6.5 + 19**6.5 * years / 169e6) ** (2 / 13)
    far = [[when, first]]
    far += [[f"4519 Ma + {n} years", grew(n)] for n in (300, 3000, 30000, 300000, 3000000, 20000000, 70000000)]
    far += [["4350 Ma", 19], ["3200 Ma", 46.45], ["2460 Ma", 50.24], ["1400 Ma", 53.27], ["620 Ma", 58.22], ["270 Ma", 58.95]]
    keys = [[when, round(r * earth)] for when, r in far] + [["0 Ma", a]]
    today["half"] = {"keys": keys, "between": "ratio"}
    today["days"] = {"keys": [[when, float(f"{days * (r / a) ** 1.5:.12g}")] for when, r in keys], "between": "ratio"}
    today["inclination"] = {"keys": [["4519 Ma", 0], ["4350 Ma", today["inclination"]]]}
    return today


def growth():
    """How large the universe was compared with today, by time since the Bang."""
    h0, matter, vacuum = 67.66, 0.3111, 0.6889
    light = 4.15e-5 / (h0 / 100) ** 2  # photons and three light neutrinos
    vacuum -= light
    second = h0 * 1000 / (PC * 1e6)
    year = 365.25 * 86400

    def age(a):
        # in the logarithm of a, so that the first moments count as they should
        f = lambda x: 1 / math.sqrt(light * math.exp(-4 * x) + matter * math.exp(-3 * x) + vacuum)
        return quad(f, math.log(1e-30), math.log(a), limit=400, epsabs=0, epsrel=1e-9)[0] / second / year

    now = age(1)
    keys = []
    for step in np.arange(-24, 1.0001, 0.25):
        a = 10.0**step
        keys.append((age(a) * 13.787e9 / now, a))
    for a in (0.6, 0.7, 0.8, 0.9, 1.1, 1.25, 1.5, 2, 3, 5):
        keys.append((age(a) * 13.787e9 / now, a))
    keys.sort()
    keys = [k for i, k in enumerate(keys) if i == 0 or k[0] > keys[i - 1][0] * 1.0001]
    return now, [[{"bang": float(f"{t:.6g}")}, float(f"{a:.6g}")] for t, a in keys]


def frames():
    out = {}
    # from the equator of the Earth to that of the Milky Way (the usual matrix, for the axes of 2000)
    galaxy = np.array(
        [
            [-0.0548755604, -0.8734370902, -0.4838350155],
            [0.4941094279, -0.4448296300, 0.7469822445],
            [-0.8676661490, -0.1980763734, 0.4559837762],
        ]
    )
    _, keys = growth()
    out["universe"] = {
        "name": "The universe",
        "in": None,
        "kind": "space",
        "across": "200 Gly",
        "stretch": {"keys": keys, "between": "ratio", "powers": True},
        "sources": [{"source": "planck-2018", "where": "table 2"}],
    }
    out["milky-way"] = {
        "name": "The Milky Way",
        "in": "universe",
        "kind": "space",
        "across": "600 kly",
        "turn": {"kind": "still", "turn": quaternion(galaxy.T)},
        "sources": ["gravity-2019"],
    }
    out["solar-system"] = {
        "name": "The Solar System",
        "in": "milky-way",
        "kind": "space",
        "across": "2 ly",
        "time": ["4568.6 Ma", None],
        # it goes round clockwise when seen from the north of the galaxy, once in about 230 million years
        "move": {
            "kind": "orbit",
            "half": "8178 pc",
            "eccentricity": 0,
            "inclination": 180,
            "node": 180,
            "nearest": 0,
            "start": 0,
            "days": 8.4e10,
        },
        "turn": {"kind": "still", "turn": quaternion(galaxy @ rx(TILT))},
        "lamp": {
            "light": {
                "keys": [
                    # before it burned hydrogen it shone by shrinking. These six are round numbers for a star of one Sun,
                    # and no paper has been checked for them yet
                    *[["4568.6 Ma", 3.4], ["4568.12 Ma", 3.4], ["4567.42 Ma", 2.2], ["4566.42 Ma", 1.5]],
                    *[["4563.42 Ma", 0.95], ["4530 Ma", 0.7]],
                    *[["3000 Ma", 0.79], ["2000 Ma", 0.86], ["1000 Ma", 0.93], ["0 Ma", 1]],
                ],
                "between": "straight",
            },
            "warmth": {
                "keys": [
                    *[["4568.12 Ma", 4050], ["4567.42 Ma", 4150], ["4566.42 Ma", 4250], ["4563.42 Ma", 4350]],
                    *[["4530 Ma", 5600], ["0 Ma", 5772]],
                ],
                "between": "straight",
            },
            "radius": {
                "keys": [
                    *[["4568.12 Ma", 2.468e9], ["4567.42 Ma", 1.87e9], ["4566.42 Ma", 1.541e9]],
                    *[["4563.42 Ma", 1.167e9], ["4530 Ma", 6.1e8], ["0 Ma", 6.957e8]],
                ],
                "between": "straight",
            },
        },
        "sources": ["gravity-2019", {"source": "gough-1981", "where": "the light of the young Sun"}],
    }
    names = {
        "sun": "The Sun",
        "mercury": "Mercury",
        "venus": "Venus",
        "mars": "Mars",
        "jupiter": "Jupiter",
        "saturn": "Saturn",
        "uranus": "Uranus",
        "neptune": "Neptune",
    }
    for name, title in names.items():
        a, b = TURNS[name][4:]
        out[name] = {
            "name": title,
            "in": "solar-system",
            "kind": "globe",
            "radii": [round(a * 1000, 3), round(b * 1000, 3)],
            "across": f"{round(a * 40)} km",
            "time": ["4567 Ma", None],
            **({"move": orbit(name)} if name != "sun" else {}),
            "turn": spin(name),
            "sources": [ARCHINAL] if name == "sun" else [STANDISH, ARCHINAL],
        }
    out["earth-moon"] = {
        "name": "The Earth and the Moon",
        "in": "solar-system",
        "kind": "space",
        "across": "3000000 km",
        "time": ["4540 Ma", None],
        "move": orbit("earth-moon"),
        "sources": [STANDISH],
    }
    a, b = TURNS["earth"][4:]
    out["earth"] = {
        "name": "The Earth",
        "in": "earth-moon",
        "kind": "globe",
        "radii": [a * 1000, round(b * 1000, 6)],
        "across": "150000 km",
        "time": ["4540 Ma", None],
        "turn": spin("earth"),
        "sources": ["wgs84"],
    }
    a, b = TURNS["moon"][4:]
    out["moon"] = {
        "name": "The Moon",
        "in": "earth-moon",
        "kind": "globe",
        "radii": [a * 1000, b * 1000],
        "across": "70000 km",
        "time": ["4519 Ma + 14 hours", None],
        "move": moon_through_time(),
        "turn": {"kind": "locked", "north": spin("moon")["north"]},
        "sources": [
            {"source": "meeus-1998", "where": "chapter 47"},
            ARCHINAL,
            {"source": "nimmo-2024", "where": "how far off it was 4.35 billion years ago"},
            {"source": "farhat-2022", "where": "tables 2 and 3, how far off it was at five later dates"},
        ],
    }
    return {k: {"id": k, **v} for k, v in out.items()}


# ---- the same sums as the engine does, to compare with astropy


def place(o, days):
    drift = o.get("drift", {})
    turns = days / CENTURY
    m = math.radians((o["start"] + 360 * days / o["days"]) % 360)
    e = o["eccentricity"]
    x = m
    for _ in range(12):
        x -= (x - e * math.sin(x) - m) / (1 - e * math.cos(x))
    a = float(o["half"].split()[0]) * (AU if o["half"].endswith("au") else 1000)
    p = np.array([a * (math.cos(x) - e), a * math.sqrt(1 - e * e) * math.sin(x), 0])
    n, i, w = (math.radians(v) for v in (o["node"] + drift.get("node", 0) * turns, o["inclination"], o["nearest"] + drift.get("nearest", 0) * turns))
    rz = lambda q: np.array([[math.cos(q), -math.sin(q), 0], [math.sin(q), math.cos(q), 0], [0, 0, 1]])
    return rz(n) @ rx(i) @ rz(w) @ p


def check(all_frames):
    from astropy.coordinates import get_body_barycentric, solar_system_ephemeris
    from astropy.time import Time

    worst = {}
    with solar_system_ephemeris.set("builtin"):
        for year in range(1850, 2041, 10):
            t = Time(f"{year}-03-05T00:00:00", scale="tt")
            days = t.jd - 2451545.0
            sun = get_body_barycentric("sun", t).xyz.to_value("m")
            earth = get_body_barycentric("earth", t).xyz.to_value("m")
            for name in ORBITS:
                body = {"earth-moon": "earth"}.get(name, name)
                true = EQUATOR_TO_ECLIPTIC @ (get_body_barycentric(body, t).xyz.to_value("m") - sun)
                ours = place(all_frames[name]["move"], days)
                off = math.degrees(math.acos(min(1, true @ ours / np.linalg.norm(true) / np.linalg.norm(ours))))
                worst[name] = max(worst.get(name, 0), off)
            true = EQUATOR_TO_ECLIPTIC @ (get_body_barycentric("moon", t).xyz.to_value("m") - earth)
            ours = place(moon(), days)
            off = math.degrees(math.acos(min(1, true @ ours / np.linalg.norm(true) / np.linalg.norm(ours))))
            worst["moon"] = max(worst.get("moon", 0), off)
    for name, off in worst.items():
        print(f"{name:12s} at most {off:.3f} degrees off")


if __name__ == "__main__":
    made = frames()
    if "--check" in sys.argv:
        check(made)
    else:
        HERE.mkdir(parents=True, exist_ok=True)
        for name, f in made.items():
            (HERE / f"{name}.json").write_text(json.dumps(f, indent=2, ensure_ascii=False) + "\n")
            print("wrote", name)
