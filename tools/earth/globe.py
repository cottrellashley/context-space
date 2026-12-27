"""The whole Earth on one picture, and the two widest squares, which are cut from it.

Colour: Sentinel-2 120 m mosaic (see globe_colour.py), darker of two dates so that stray clouds go. Coasts, lakes and ice:
Natural Earth, public domain. Heights and the floor of the sea: AWS Terrain Tiles. Clouds: NOAA GMGSI, the infrared
picture of all weather satellites together at one hour, public domain.
"""
import sys, math
import numpy as np, cv2, shapefile
from place import *
from squares import tiles
from ground import gaussian_filter, smooth
W, H = 10800, 5400

def fill(files):
    a = np.zeros((H, W), np.uint8)
    for f, v in files:
        r = shapefile.Reader(f'/vsizip/{f}' if False else f)
        for s in r.shapes():
            if s.shapeType not in (5, 15): continue
            p = np.array(s.points)[:, :2]; ends = list(s.parts) + [len(p)]
            rings = [np.round(np.stack([(p[i:j, 0] + 180) / 360 * W - .5, (90 - p[i:j, 1]) / 180 * H - .5], 1) * 16).astype(np.int32) for i, j in zip(ends[:-1], ends[1:])]
            cv2.fillPoly(a, rings, v, cv2.LINE_AA, 4)
    return a.astype(np.float32) / 255

def spread(a, ok):
    """Fill what is missing from ever further away."""
    out = np.zeros_like(a); got = np.zeros(a.shape[1:], np.float32)
    for s in (0, 2, 6, 20, 60, 200):
        k = ok if s == 0 else gaussian_filter(ok, s); part = (1 - got) * np.clip(k * 4, 0, 1)
        out += part * np.stack([(b * ok if s == 0 else gaussian_filter(b * ok, s)) / np.maximum(k, 1e-3) for b in a]); got += part
    return out / np.maximum(got, 1e-3)

def main():
    a = np.load(f'{WORK}/g0812.npy', mmap_mode='r'); b = np.load(f'{WORK}/g0911.npy', mmap_mode='r')
    pic = []
    A = np.stack([np.asarray(a[k]).astype(np.float32) for k in range(3)]); B = np.stack([np.asarray(b[k]).astype(np.float32) for k in range(3)])
    la, lb = A.sum(0), B.sum(0); use_b = (lb > 0) & ((la == 0) | (lb < la * 0.8)); A = np.where(use_b, B, A); ok = (A.min(0) > 0).astype(np.float32); del B
    A = np.stack([cv2.resize(x * ok, (W, H), interpolation=cv2.INTER_AREA) for x in A]); k = cv2.resize(ok, (W, H), interpolation=cv2.INTER_AREA); A = A / np.maximum(k, 1e-3) / 10000; ok = (k > 0.3).astype(np.float32)
    land = fill([(f'{WORK}/ne_land.zip', 255)]); lakes = fill([(f'{WORK}/ne_lakes.zip', 255)]); ice = np.maximum(fill([(f'{WORK}/ne_ice.zip', 255)]), fill([(f'{WORK}/ne_shelf.zip', 255)])); land = np.maximum(land, fill([(f'{WORK}/ne_shelf.zip', 255)]))
    dry = np.clip(land - lakes, 0, 1); inner = cv2.erode(dry, np.ones((3, 3)))
    c = spread(A, ok * (inner > 0.6)); lat = 90 - (np.arange(H) + .5) / H * 180
    z = tiles(5, 0, 31, 0, 31)                                    # web mercator, to our own map
    Y = (1 - np.arcsinh(np.tan(np.radians(np.clip(lat, -85, 85)))) / math.pi) / 2 * z.shape[0] - .5; X = (np.arange(W) + .5) / W * z.shape[1] - .5
    h = cv2.remap(z, np.tile(X.astype(np.float32), (H, 1)), np.tile(Y.astype(np.float32)[:, None], (1, W)), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    snow = np.array([.80, .84, .88])[:, None, None]; icy = np.maximum(ice, smooth(-60, -62, lat)[:, None] * land); c = c * (1 - icy) + snow * icy
    cold = smooth(72, 76, lat)[:, None] * (1 - ok) * dry; c = c * (1 - .6 * cold) + np.array([.30, .30, .30])[:, None, None] * .6 * cold
    h = np.where(dry > .5, np.maximum(h, 1), np.minimum(h, -2)); np.savez(f'{WORK}/globe.npz', c=c.astype(np.float16), h=h.astype(np.float32), dry=dry.astype(np.float16)); print('globe', h.min(), h.max())
    for k in (14, 15): cut(k, c, h, dry)

def cut(k, c, h, dry):
    lon, lat = lonlat(k); x = ((lon + 180) % 360 / 360 * W - .5).astype(np.float32); y = ((90 - lat) / 180 * H - .5).astype(np.float32)
    g = lambda a: cv2.remap(a.astype(np.float32), x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP); d = g(dry); land = d > .5
    hh = g(h); hh = np.where(land, np.maximum(hh, 1), np.minimum(hh, -2)); cc = np.stack([g(a) for a in c]); floor = np.array([.24, .22, .155])[:, None, None]; cc = np.where(land, cc, floor)
    np.savez(f'{WORK}/ground{k:02d}.npz', h=hh, c=cc, m=np.zeros_like(hh), w=(~land).astype(np.float32), v=np.zeros_like(hh)); print(k, hh.min(), hh.max())

if __name__ == '__main__': main()
