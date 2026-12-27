"""Write the squares as the pictures and rows of numbers that the page loads.

heights.bin   1024 x 1024 whole numbers of 2 bytes for each square, with scale and offset in ground.json
colour-k.webp colour of the land, with the share of it that people have built over as alpha
shape-k.webp  slope east and north, openness to the sky, greenness
"""
import json, sys, zlib, os
import numpy as np, cv2
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
from place import *
from ground import gaussian_filter, smooth
OUT = sys.argv[1]; N = int(sys.argv[2]) if len(sys.argv) > 2 else SIDE

def srgb(a): a = np.clip(a, 0, 1); return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)

def openness(h, px):
    """How much of the sky is seen from each point, from the horizon in sixteen directions."""
    n = 512; s = cv2.resize(h, (n, n), interpolation=cv2.INTER_AREA); p = px * h.shape[0] / n; s = np.maximum(s, 0); out = np.zeros_like(s)
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    for a in np.arange(16) * np.pi / 8:
        top = np.zeros_like(s)
        for r in (1, 2, 3, 5, 8, 13, 21, 34):
            t = cv2.remap(s, x + r * np.float32(np.cos(a)), y + r * np.float32(np.sin(a)), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
            top = np.maximum(top, (t - s) / (r * p))
        out += 1 - top / np.sqrt(1 + top * top)
    return cv2.resize(out / 16, h.shape, interpolation=cv2.INTER_LINEAR)

def one(k):
    q = np.load(f'{WORK}/ground{k:02d}.npz'); h = q['h']; px = 2 * half(k) / SIDE; land = q['w'] < 0.5
    gy, gx = np.gradient(h, px); nx, ny = -gx, gy; nz = 1 / np.sqrt(1 + nx * nx + ny * ny)
    o = openness(h, px); fine = np.clip(1 - (gaussian_filter(h, 6) - h) / (px * 9), 0.45, 1.0)     # small hollows are darker
    sh = np.stack([nx * nz * 127 + 128, ny * nz * 127 + 128, np.clip(o * fine, 0, 1) * 255, np.clip(q['v'], 0, 1) * 255], -1).round().clip(0, 255).astype(np.uint8)
    co = np.concatenate([srgb(q['c'].transpose(1, 2, 0)), np.clip(q['m'], 0, 1)[..., None]], -1); co = (co * 255).round().astype(np.uint8)
    if N != SIDE: sh, co = (cv2.resize(a, (N, N), interpolation=cv2.INTER_AREA) for a in (sh, co))
    Image.fromarray(sh).save(f'{OUT}/shape-{k}.webp', quality=88, method=4, exact=True); Image.fromarray(co).save(f'{OUT}/colour-{k}.webp', quality=84, method=4, exact=True)
    s = cv2.resize(h, (1024, 1024), interpolation=cv2.INTER_AREA); lo, hi = float(s.min()), float(s.max()); u = np.round((s - lo) / (hi - lo) * 65535).astype(np.uint16)
    d = u.copy(); d[:, 1:] -= u[:, :-1]; raw = d.astype('<u2').view(np.uint8).reshape(-1, 2).T.tobytes(); z = zlib.compress(raw, 9); open(f'{OUT}/height-{k}.bin', 'wb').write(z)
    return dict(k=k, low=lo, high=hi, bytes=len(z))

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); ks = [int(a) for a in sys.argv[3:]] or [k for k in range(16) if os.path.exists(f'{WORK}/ground{k:02d}.npz')]
    with ProcessPoolExecutor(3) as p: r = list(p.map(one, ks))
    f = f'{OUT}/ground.json'; old = {s['k']: s for s in json.load(open(f))['squares']} if os.path.exists(f) else {}
    old.update({s['k']: s for s in r}); json.dump(dict(lon=LON, lat=LAT, side=N, squares=[old[k] for k in sorted(old)]), open(f, 'w'))
    print(sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) / 1e6, 'MB')
