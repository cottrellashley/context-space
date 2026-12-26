"""
Makes `lights.json`: the larger towns of today, and the year from which each of them is drawn as a light on the side of the Earth
that is dark.

Where the towns are and how large they are comes from Natural Earth. The years do not. Public lamps came first to London (gas in
Pall Mall, 1807), and for some countries the first is known: those are in `FIRST`, from the articles on street lights and on gas
lighting in Wikipedia, and for Japan from the magazine of its government. From there the years are worked out, the richer the country
and the larger the town the earlier. They give the right look for a whole continent and are not to be believed for any one town.

    python3 -I tools/earth/lights.py ne_10m_populated_places_simple.geojson ne_110m_admin_0_countries.geojson
"""

import json
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "packages/assets/src/earth/more/lights.json"
SOURCES = ["highlighting-japan-2022", "natural-earth", "wikipedia-gas-lighting", "wikipedia-street-light"]
STEP = 0.1  # degrees
SMALLEST = 150_000
# How large a town is, as a number from 1 to 4.
SIZES = [300_000, 1_000_000, 3_000_000]

# From when to when the towns of a country are lit, by how Natural Earth sorts the countries.
YEARS = {
    "1": (1830, 1895),  # developed, in the G7
    "2": (1840, 1905),  # developed
    "3": (1868, 1945),  # emerging: Brazil, Russia, India and China
    "4": (1868, 1945),  # emerging: Mexico, Indonesia, Korea and Turkey
    "5": (1870, 1950),  # emerging, in the G20
    "6": (1880, 1970),  # developing
    "7": (1900, 1990),  # least developed
}
# The first public lamps of a country, where they are known.
FIRST = {
    "GBR": 1807,
    "USA": 1816,
    "RUS": 1819,
    "FRA": 1829,
    "CZE": 1847,
    "UKR": 1853,
    "NZL": 1862,
    "HRV": 1863,
    "JPN": 1872,
    "AUS": 1882,
    "ZAF": 1882,
    "CRI": 1884,
    "ROU": 1884,
}
# There were hardly any towns yet in the west of the United States.
WEST, LATER = -95, 55


def main(places: str, countries: str) -> None:
    kinds = {}
    for f in json.loads(Path(countries).read_text())["features"]:
        p = {k.lower(): v for k, v in f["properties"].items()}
        kinds[p["adm0_a3"]] = p["economy"][0]

    # the towns of a country whose first lamp is known are in a group of their own
    towns: dict[tuple[str, str], list] = {}
    for f in json.loads(Path(places).read_text())["features"]:
        p = f["properties"]
        if p["pop_max"] < SMALLEST:
            continue
        lon, lat = f["geometry"]["coordinates"]
        country = p["adm0_a3"]
        group = (kinds.get(country, "6"), country if country in FIRST else "")
        towns.setdefault(group, []).append((p["pop_max"], country, lon, lat))

    rows = []
    for (kind, country), some in towns.items():
        first, last = YEARS[kind]
        first = FIRST.get(country, first)
        some.sort(reverse=True)
        for i, (people, country, lon, lat) in enumerate(some):
            year = first + (last - first) * (i / len(some)) ** 0.75
            if country == "USA" and lon < WEST:
                year = min(year + LATER, last + 15)
            size = 1 + sum(people >= s for s in SIZES)
            rows.append((round(year), -people, round(lon / STEP), round(lat / STEP), size))
    rows.sort()

    # no two in the same place
    seen = set()
    flat = []
    for year, _, lon, lat, size in rows:
        if (lon, lat) in seen:
            continue
        seen.add((lon, lat))
        flat += [lon, lat, size, year]
    OUT.write_text(
        json.dumps(
            {"format": "lights@1", "time": "year", "sources": SOURCES, "step": STEP, "lights": flat},
            separators=(",", ":"),
        )
        + "\n"
    )
    print(len(flat) // 4, "towns,", OUT.stat().st_size, "bytes")


main(*sys.argv[1:3])
