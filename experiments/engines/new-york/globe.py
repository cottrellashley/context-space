"""The Earth without people, as nested maps: the whole of it, and round each place that is held in detail a box of 5,000 km and one
of 640 km. Each map has the heights, the colour from above, and how far each spot is from the shore.

Colour: Blue Marble Next Generation (NASA Earth Observatory), out of the package basemap-data. Heights and depths: Terrain Tiles on
AWS. It is the Earth of today with its fields, and it stands in for all of recorded history.
"""
import json
import math
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from common import np
from PIL import Image
from scipy import ndimage

from ground import tile
from world import WORLD, save

Image.MAX_IMAGE_PIXELS = None
R = 6_371_000.0
PLACES = {"new-york": (-74.0060, 40.7128), "rome": (12.4922, 41.8902)}


def heights(lon, lat, z):
    """Heights at any points, from the tiles of one level."""
    n = 2**z * 256
    lat = np.clip(lat, -84.9, 84.9)
    px, py = ((lon + 180) % 360) / 360 * n - 0.5, (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n - 0.5
    tx, ty = np.clip(px // 256, 0, 2**z - 1).astype(int), np.clip(py // 256, 0, 2**z - 1).astype(int)
    need = sorted(set(zip(tx.ravel().tolist(), ty.ravel().tolist())))
    x0, x1, y0, y1 = min(a for a, _ in need), max(a for a, _ in need), min(b for _, b in need), max(b for _, b in need)
    big = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
    with ThreadPoolExecutor(16) as pool:
        for (a, b), t in zip(need, pool.map(lambda q: tile(z, *q), need)):
            big[(b - y0) * 256 : (b - y0 + 1) * 256, (a - x0) * 256 : (a - x0 + 1) * 256] = t
    return np.clip(ndimage.map_coordinates(big, [py - y0 * 256, px - x0 * 256], order=1, mode="nearest"), -11000, 8850)


def marble():
    """The picture of the Earth twice: its land running on under the sea, and its sea running on under the land."""
    im = np.asarray(Image.open("/tmp/hkp-bm/out/bmng.jpg").convert("RGB").resize((4096, 2048), Image.LANCZOS)).astype(np.float32) / 255
    lin = im**2.2
    lon, lat = np.meshgrid((np.arange(4096) + 0.5) / 4096 * 360 - 180, 90 - (np.arange(2048) + 0.5) / 2048 * 180)
    h = heights(lon, lat, 4)
    blue = lin[..., 2] > lin[..., 0] * 1.5
    land, sea = (h > 1) & ~blue, (h < -1) & blue
    land, sea = ndimage.binary_erosion(land) | (land & (h > 300)), ndimage.binary_erosion(sea)
    fill = lambda ok: lin[tuple(ndimage.distance_transform_edt(~ok, return_distances=False, return_indices=True))]
    L, S = fill(land), fill(sea)
    # a sea of one kind: the depths a little calmer than in the picture, and no black hole off Antarctica
    deep = np.clip(-h / 5000, 0, 1)[..., None] ** 0.6
    own = np.array([0.012, 0.055, 0.095]) * (1 - deep) + np.array([0.003, 0.014, 0.04]) * deep
    return h, L, 0.45 * np.minimum(S, 0.2) + 0.55 * own


def shore(h, steps=12):
    land = h > 0.3
    d = np.where(land, ndimage.distance_transform_edt(land) - 0.5, 0.5 - ndimage.distance_transform_edt(~land)) if land.any() and (~land).any() else np.where(land, 99, -99)
    return np.clip(128 + d * steps, 0, 255).round().astype(np.uint8), d


def noise(lon, lat, scale, seed):
    g = np.random.default_rng(seed).uniform(-1, 1, (256, 512))
    return ndimage.map_coordinates(g, [(lat + 90) * scale % 256, (lon + 180) * scale % 512], order=1, mode="wrap")


def put(name, h, rgb, step, half=None):
    d = WORLD / "earth"
    Image.fromarray((np.clip(rgb, 0, 1) ** (1 / 2.2) * 255).round().astype(np.uint8)).save(d / f"{name}.webp", quality=90, method=4)
    small = h if half else (h[::2, ::2] + h[1::2, ::2] + h[::2, 1::2] + h[1::2, 1::2]) / 4
    s, _ = shore(h)
    return {"colour": {"file": f"{name}.webp", "bytes": (d / f"{name}.webp").stat().st_size}, "shore": save(d / f"{name}-shore.gz", s), "heights": save(d / f"{name}-heights.gz", np.round((small + 11000) / step).astype(np.uint16)), "step": step, "low": -11000, **({"half": half} if half else {})}


def main():
    (WORLD / "earth").mkdir(parents=True, exist_ok=True)
    h, L, S = marble()
    land = shore(h)[1] > 0
    out = {"earth": put("earth", h, np.where(land[..., None], L, S), 0.5), "boxes": []}
    rows = lambda lon, lat: [np.clip((90 - lat) / 180 * 2048 - 0.5, 0, 2047), ((lon + 180) / 360 * 4096 - 0.5) % 4096]
    for name, (lo, la) in PLACES.items():
        for half, z in ((2_500_000, 5), (320_000, 8)):
            lon0, lat0, n = math.radians(lo), math.radians(la), 1024
            x, s = np.meshgrid(np.linspace(-half, half, n), np.linspace(-half, half, n))
            x, y = x / R, -s / R  # as seen from straight above, x to the east and y to the north
            up = np.sqrt(np.maximum(0, 1 - x * x - y * y))
            v = np.stack([up * math.cos(lat0) - y * math.sin(lat0), x, up * math.sin(lat0) + y * math.cos(lat0)], -1)
            lon, lat = np.degrees(lon0 + np.arctan2(v[..., 1], v[..., 0])), np.degrees(np.arcsin(np.clip(v[..., 2], -1, 1)))
            q, at = heights(lon, lat, z), rows(lon, lat)
            pick = lambda a: np.stack([ndimage.map_coordinates(a[..., k], at, order=1, mode="grid-wrap") for k in range(3)], -1)
            a, b = pick(L), pick(S)
            # the picture is too coarse for this box: valleys a little lighter than the slopes, and some grain
            step = 2 * half / n
            hollow = np.clip((ndimage.gaussian_filter(q, 6) - q) / (60 + step * 0.03), -1, 1)
            slope = np.clip(np.hypot(np.gradient(q, axis=0), np.gradient(q, axis=1)) / step * 9, 0, 1)
            k = 1 + (0.16 * hollow - 0.22 * slope + 0.1 * noise(lon, lat, 41.3, 5) + 0.08 * noise(lon, lat, 97.0, 6)) * (1 if half < 1e6 else 0.5)
            on = shore(q)[1] > 0
            box = put(f"{name}-{round(2 * half / 1000)}", q, np.where(on[..., None], a * k[..., None], b), 0.5, half)
            out["boxes"].append({"place": name, "lon": lo, "lat": la, **box})
            print(name, half, q.min().round(), q.max().round(), box["colour"]["bytes"] // 1000, box["shore"]["bytes"] // 1000, box["heights"]["bytes"] // 1000, "KB", flush=True)
    (WORLD / "earth" / "earth.json").write_text(json.dumps(out))
    print("earth", *(out["earth"][k]["bytes"] // 1000 for k in ("colour", "shore", "heights")), "KB")


if __name__ == "__main__":
    main()
