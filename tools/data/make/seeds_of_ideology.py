"""Takes two small tables out of a replication package of 19 GB, without fetching the rest of it.

    python tools/data/make/seeds_of_ideology.py

It needs pandas. The files it writes are kept with the sets that use them.
"""

import io
import struct
import urllib.request
import zlib

import pandas as pd

RECORD = "https://zenodo.org/api/records/23399014"
YEARS = range(1900, 1941)
ITALY = 434  # the general code for a place of birth in the census files of IPUMS


def part(url: str, first: int, last: int | str) -> bytes:
    ask = urllib.request.Request(url, headers={"Range": f"bytes={first}-{last}"})
    with urllib.request.urlopen(ask, timeout=120) as answer:
        if answer.status != 206:
            raise RuntimeError("The server sends only the whole file")
        return answer.read()


def index(url: str, size: int) -> dict[str, tuple[int, int, int]]:
    """Where each file in the zip begins, how long it is, and how it was packed. It is a zip64."""
    tail = part(url, size - 65_557, size - 1)
    end = tail.rindex(b"PK\x06\x06")
    long, at = struct.unpack("<QQ", tail[end + 40 : end + 56])
    b, files, o = part(url, at, at + long - 1), {}, 0
    while o < len(b):
        way, packed, whole = *struct.unpack("<H", b[o + 10 : o + 12]), *struct.unpack("<II", b[o + 20 : o + 28])
        name, extra, note = struct.unpack("<HHH", b[o + 28 : o + 34])
        begin = struct.unpack("<I", b[o + 42 : o + 46])[0]
        x, stop = o + 46 + name, o + 46 + name + extra
        while x < stop:
            kind, n = struct.unpack("<HH", b[x : x + 4])
            if kind == 1:
                more = list(struct.unpack(f"<{n // 8}Q", b[x + 4 : x + 4 + n // 8 * 8]))
                whole = more.pop(0) if whole == 0xFFFFFFFF else whole
                packed = more.pop(0) if packed == 0xFFFFFFFF else packed
                begin = more.pop(0) if begin == 0xFFFFFFFF else begin
            x += 4 + n
        files[b[o + 46 : o + 46 + name].decode()] = (begin, packed, way)
        o = stop + note
    return files


def take(url: str, files: dict[str, tuple[int, int, int]], name: str) -> pd.DataFrame:
    begin, packed, way = next(v for k, v in files.items() if k.endswith("/" + name))
    head = part(url, begin, begin + 29)
    first = begin + 30 + sum(struct.unpack("<HH", head[26:30]))
    data = part(url, first, first + packed - 1)
    return pd.read_stata(io.BytesIO(zlib.decompress(data, -15) if way == 8 else data))


def main() -> None:
    record = pd.read_json(RECORD, typ="series")
    file = next(f for f in record["files"] if f["key"].endswith(".zip"))
    url, files = file["links"]["self"], None
    files = index(url, file["size"])

    votes = take(url, files, "complete_presidential_levels.dta").dropna(subset=["year", "statefip", "countyfip"])
    votes = votes[votes.year.isin(YEARS) & (votes.totalvotes > 0)]
    fips = votes.statefip.astype(int) * 1000 + votes.countyfip.astype(int)
    table = pd.DataFrame({"county": fips.map("{:05d}".format), "year": votes.year.astype(int)})
    for name, column in (("votes", "totalvotes"), ("republican", "repvotes"), ("democratic", "demvotes")):
        table[name] = votes[column].round().astype("Int64")
    table.sort_values(["county", "year"]).to_csv("content/data/us-county-votes/votes.csv", index=False)

    flows = take(url, files, "COUNTYflows.dta")
    people = flows[f"flow_county_{ITALY}"].round().fillna(0).astype(int)
    came = pd.DataFrame({"county": flows.new_county.astype(int).map("{:05d}".format), "census": flows.year.astype(int)})
    came["italians"] = people
    came = came[came.italians > 0].sort_values(["county", "census"])
    came.to_csv("content/data/us-county-italians/arrivals.csv", index=False)


if __name__ == "__main__":
    main()
