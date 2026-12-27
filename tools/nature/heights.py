"""
Makes the heights of today's Earth: for each quarter of a degree how high the land lies on average, and how rough it is.

    pip install numpy pillow rasterio
    # fetch every tile of zoom 6 from https://s3.amazonaws.com/elevation-tiles-prod/terrarium/6/{x}/{y}.png as {x}_{y}.png
    python3 tools/nature/heights.py /somewhere/tiles

The tiles are Mapzen's, joined from public elevation maps such as SRTM, GMTED2010 and ETOPO1, and are open data on AWS. A pixel is
about 2.4 km wide at the equator, so hills smaller than that do not count, and real ground is rougher. They have
the rock under the ice of Greenland and Antarctica, so there the top of the ice comes from the Copernicus map of 90 metres, which is
open data on AWS too and is read from there square by square. That takes some minutes.

What comes out is two pictures in one, 1440 by 1440. The upper half has the mean height and the lower one the roughness, each number
as a grey of 8 bits on a scale of square roots: value = (grey / 255) ** 2 * most. Below the sea is 0.
"""

import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / "packages/nature/src/data"
ZOOM, SIZE, CELL = 6, 256, 0.25
WIDE, HIGH = round(360 / CELL), round(180 / CELL)
MOST = {"height": 6400, "rough": 1800}  # metres


ICE = [(lat, lon) for lat in range(-90, -60) for lon in range(-180, 180)] + [
    (lat, lon) for lat in range(59, 84) for lon in range(-74, -10)
]
LOOKS = 40  # so many each way in a square degree
os.environ.update(
    AWS_NO_SIGN_REQUEST="YES", GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY="4", GDAL_HTTP_RETRY_DELAY="1"
)


def ice(square: tuple[int, int]) -> np.ndarray | None:
    """The heights in one square degree, or nothing where it is all sea."""
    lat, lon = square
    name = f"Copernicus_DSM_COG_30_{'N' if lat >= 0 else 'S'}{abs(lat):02d}_00_{'E' if lon >= 0 else 'W'}{abs(lon):03d}_00_DEM"
    try:
        with rasterio.open(f"/vsis3/copernicus-dem-90m/{name}/{name}.tif") as d:
            return d.read(1, out_shape=(LOOKS, LOOKS)).astype(np.float64)
    except rasterio.errors.RasterioIOError as e:
        if "does not exist" in str(e) or "404" in str(e):
            return None
        raise


def rows_of(n: int) -> np.ndarray:
    """Which row of cells each row of pixels is in, on a map of Mercator."""
    y = (np.arange(n) + 0.5) / n
    lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * y))))
    return np.clip(((90 - lat) / CELL).astype(int), 0, HIGH - 1)


def main(tiles: Path) -> None:
    count = 2**ZOOM
    row = rows_of(count * SIZE)
    column = ((np.arange(count * SIZE) + 0.5) * WIDE / (count * SIZE)).astype(int)
    many, total, square = (np.zeros(WIDE * HIGH) for _ in range(3))
    for y in range(count):
        line = np.concatenate(
            [np.asarray(Image.open(tiles / f"{x}_{y}.png").convert("RGB"), dtype=np.float32) for x in range(count)], axis=1
        )
        z = line[..., 0] * 256 + line[..., 1] + line[..., 2] / 256 - 32768
        z = np.maximum(z, 0).astype(np.float64)
        at = (row[y * SIZE : (y + 1) * SIZE, None] * WIDE + column[None, :]).ravel()
        for into, v in ((many, None), (total, z.ravel()), (square, z.ravel() ** 2)):
            into += np.bincount(at, v, WIDE * HIGH)
    with np.errstate(invalid="ignore"):
        mean = total / many
        rough = np.sqrt(np.maximum(0, square / many - mean**2))
    mean, rough = mean.reshape(HIGH, WIDE), rough.reshape(HIGH, WIDE)
    mean, rough = np.nan_to_num(mean), np.nan_to_num(rough)
    n = round(1 / CELL)
    with ProcessPoolExecutor(24) as many_at_once:
        for (lat, lon), z in zip(ICE, many_at_once.map(ice, ICE, chunksize=20)):
            if z is None:
                continue
            parts = np.maximum(z, 0).reshape(n, LOOKS // n, n, LOOKS // n)
            y, x = round((89 - lat) / CELL), round((lon + 180) / CELL)
            mean[y : y + n, x : x + n] = parts.mean(axis=(1, 3))
            rough[y : y + n, x : x + n] = parts.std(axis=(1, 3))
    print("highest", mean.max(), "roughest", rough.max())
    grey = [np.round(255 * np.sqrt(np.clip(m / MOST[k], 0, 1))).astype(np.uint8) for m, k in ((mean, "height"), (rough, "rough"))]
    Image.fromarray(np.concatenate(grey)).save(OUT / "heights.png", optimize=True)
    about = {"sources": ["terrain-tiles", "copernicus-dem"], "cell": CELL, "wide": WIDE, "high": HIGH, "most": MOST}
    (OUT / "heights.json").write_text(json.dumps(about) + "\n")
    for name, lon, lat in (("Everest", 86.9, 27.9), ("Paris", 2.3, 48.8), ("La Paz", -68.1, -16.5), ("Dead Sea", 35.5, 31.5), ("Zermatt", 7.7, 46), ("South pole", 0, -89.9), ("Vostok", 107, -78.4), ("Middle of Greenland", -38, 72.5)):
        i, j = min(HIGH - 1, int((90 - lat) / CELL)), int((lon + 180) / CELL)
        print(name, round(mean[i, j]), round(rough[i, j]))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
