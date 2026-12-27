"""Write the picture of the whole Earth, and the picture of its clouds on one day.

globe.webp   colour, with alpha as the share of dry land. North is up, and it starts at 180 degrees west.
clouds.webp  red is how thick the cloud is, green is how high its top is.

    python globe_pack.py OUT DAY.nc OTHER.nc...

The clouds come from the worldwide infrared mosaic of NOAA (GMGSI). Cloud is what is colder than the same place was on
the clearest of all the days given.
"""
import sys
import numpy as np, cv2, h5py
from PIL import Image
from place import *
OUT, DAYS = sys.argv[1], sys.argv[2:]
W, H = 4096, 2048

def srgb(a): a = np.clip(a, 0, 1); return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)

def globe():
    q = np.load(f'{WORK}/globe.npz')
    c = cv2.resize(q['c'].astype(np.float32).transpose(1, 2, 0), (W, H), interpolation=cv2.INTER_AREA)
    dry = cv2.resize(q['dry'].astype(np.float32), (W, H), interpolation=cv2.INTER_AREA)
    a = (np.concatenate([srgb(c), np.clip(dry, 0, 1)[..., None]], -1) * 255).round().astype(np.uint8)
    Image.fromarray(a).save(f'{OUT}/globe.webp', quality=86, method=4, exact=True)

def level(path):
    f = h5py.File(path); a = f['data'][0].astype(np.float32); lat = f['lat'][:, 0]; lon = f['lon'][len(lat) // 2]
    a[f['dqf'][0] != 0] = np.nan; a = np.where(np.isfinite(a), a, np.nanmedian(a))
    order = np.argsort(lon); a = a[:, order]; lon = lon[order]
    x = np.interp((np.arange(W) + 0.5) / W * 360 - 180, lon, np.arange(len(lon))); up = lat[::-1]
    y = np.interp(90 - (np.arange(H) + 0.5) / H * 180, up, np.arange(len(up))[::-1])
    return cv2.remap(cv2.GaussianBlur(a, (0, 0), 0.7), *np.meshgrid(x.astype(np.float32), y.astype(np.float32)), cv2.INTER_LINEAR)

def clouds():
    a = np.stack([level(p) for p in DAYS]); clear = cv2.GaussianBlur(np.partition(a, 1, 0)[1], (0, 0), 25) - 4
    more = a[0] - clear; t = np.clip((more - 8) / 95, 0, 1); thick = t * t * (3 - 2 * t); high = np.clip((a[0] - 80) / 150, 0, 1)
    lat = np.abs(90 - (np.arange(H) + 0.5) / H * 180); keep = np.clip((74 - lat) / 6, 0, 1)[:, None]
    # nothing was measured near the poles, so what lies at the edge is spread over them, thinner
    edge = lambda p: np.where(keep > 0, p, cv2.GaussianBlur(p, (0, 0), 60) * 1.0) * (0.35 + 0.65 * keep)
    print('cloud over', float((thick * np.cos(np.radians(90 - (np.arange(H) + 0.5) / H * 180))[:, None]).mean() / (2 / np.pi)))
    o = np.stack([edge(thick), high, np.zeros_like(high)], -1); Image.fromarray((o * 255).round().astype(np.uint8)).save(f'{OUT}/clouds.webp', quality=88, method=4)

globe(); clouds()
