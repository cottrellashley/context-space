"""
Reads how wide the rivers of the Earth are at every place, for rivers.py, which gives each part of a river its own width with it.

    pip install scipy numpy
    # from https://zenodo.org/records/1297434 fetch GRWL_vector_V01.01.zip, CC BY 4.0. It has 3 GB, and is read as it is
    python3 tools/nature/widths.py /somewhere/GRWL_vector_V01.01.zip /somewhere/widths.npy

GRWL (Allen and Pavelsky 2018) has the width at every 30 metres or so along a river. Bridges, ships and islands make that jump, so what is
written is the middle one of all within about 1.5 km up and down the river, for every tenth place.
"""

import re
import struct
import sys
import zipfile
from pathlib import Path

import numpy as np
from scipy.ndimage import median_filter

AROUND = 101  # places
EVERY = 10
LEAST = 30  # metres: what is written as narrower was not measured


def table(raw: bytes) -> dict[str, np.ndarray]:
    """The numbers in a dBase file, by column."""
    many, head, long = struct.unpack("<IHH", raw[4:12])
    rows = np.frombuffer(raw, "S1", count=many * long, offset=head).reshape(many, long)
    out, at, i = {}, 1, 32
    while raw[i] != 13:
        name, wide = raw[i : i + 11].split(b"\0")[0].decode(), raw[i + 16]
        if name.lower() in ("lon", "lat", "width_m", "segmentid"):
            cells = np.ascontiguousarray(rows[:, at : at + wide]).view(f"S{wide}")[:, 0]
            out[name.lower()] = np.char.strip(cells).astype(float)
        at, i = at + wide, i + 32
    return out


def smooth(sheet: dict[str, np.ndarray]) -> np.ndarray:
    """Places as longitude, latitude and width."""
    there = sheet["width_m"] >= LEAST
    lon, lat, wide, of = (sheet[k][there] for k in ("lon", "lat", "width_m", "segmentid"))
    out = []
    for own in np.split(np.arange(len(of)), np.flatnonzero(np.diff(of)) + 1):
        if len(own):
            middle = median_filter(wide[own], min(AROUND, len(own)), mode="nearest")
            keep = slice(min(EVERY // 2, len(own) - 1), None, EVERY)
            out.append(np.stack([lon[own][keep], lat[own][keep], middle[keep]], axis=1))
    return np.concatenate(out) if out else np.zeros((0, 3))


def main(archive: Path, to: Path) -> None:
    with zipfile.ZipFile(archive) as z:
        sheets = sorted(n for n in z.namelist() if re.search(r"\.dbf$", n, re.I))
        places = np.concatenate([smooth(table(z.read(n))) for n in sheets])
    np.save(to, places.astype(np.float32))
    print(len(sheets), "sheets,", len(places), "places")


if __name__ == "__main__":
    main(*(Path(p) for p in sys.argv[1:3]))
