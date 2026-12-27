"""Fetch the ground, the colour and the waters of every square, as they were measured.

Heights:  Copernicus DEM GLO-30 (ESA, free for any use with credit), and beyond 16 km the AWS Terrain Tiles
          (SRTM, ETOPO1 and others, public domain or with credit), which also have the floor of the sea.
Colour:   ESA WorldCover 2021 Sentinel-2 composites at 10 m, CC BY 4.0.
Waters and cover: ESA WorldCover 2021 map at 10 m, CC BY 4.0.
Usage: python squares.py 0 1 2 ...
"""
import sys, io, math, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio
import rasterio.warp, rasterio.windows, rasterio.errors
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from PIL import Image
from place import *
os.environ.update(AWS_NO_SIGN_REQUEST='YES', GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MAX_RETRY='4', GDAL_HTTP_RETRY_DELAY='1', GDAL_CACHEMAX='512')

def ns(lat): return f"{'N' if lat >= 0 else 'S'}{abs(lat):02d}"
def ew(lon): return f"{'E' if lon >= 0 else 'W'}{abs(lon):03d}"

def cover(k, step):
    lon, lat = lonlat(k, 128)
    s = {(math.floor(b / step) * step, math.floor(a / step) * step) for a, b in zip(lon.ravel(), lat.ravel()) if -60 < b < 82}
    return sorted(s)

def warp(urls, k, bands, method, dtype, fill=0, src_nodata=0):
    s = half(k); t = from_origin(-s, s, 2 * s / SIDE, 2 * s / SIDE)
    out = np.full((len(bands), SIDE, SIDE), fill, dtype)
    def one(u):
        try:
            with rasterio.open('/vsicurl/' + u) as d:
                # the overview that is just finer than the square, so that nothing is fetched in vain
                want = 2 * s / SIDE / (abs(d.res[0]) * 111320 * math.cos(math.radians(LAT)))
                ov = [o for o in d.overviews(1) if o <= max(1, want)]
                kw = dict(overview_level=len(ov) - 1) if ov else {}
            with rasterio.open('/vsicurl/' + u, **kw) as d, WarpedVRT(d, crs=CRS, transform=t, width=SIDE, height=SIDE, resampling=method, src_nodata=src_nodata, nodata=src_nodata) as v:
                w = v.window(*rasterio.warp.transform_bounds('EPSG:4326', CRS, *d.bounds, densify_pts=21)).round_offsets().round_lengths()
                w = w.intersection(rasterio.windows.Window(0, 0, SIDE, SIDE))
                return w, v.read(bands, window=w)
        except rasterio.errors.WindowError: return None
        except rasterio.errors.RasterioIOError as e:
            if '404' in str(e) or 'does not exist' in str(e) or 'not recognized' in str(e): return None
            return str(e)
    bad = 0
    with ThreadPoolExecutor(16) as pool:
        for r in pool.map(one, urls):
            if r is None: continue
            if isinstance(r, str): bad += 1; print('  ', r[:120]); continue
            w, a = r; p = out[:, w.row_off:w.row_off + w.height, w.col_off:w.col_off + w.width]
            ok = np.isfinite(a) & (a != src_nodata) if src_nodata is not None else np.isfinite(a)
            p[ok] = a[ok]
    return out

def heights_fine(k):
    urls = [f'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_{ns(a)}_00_{ew(o)}_00_DEM/Copernicus_DSM_COG_10_{ns(a)}_00_{ew(o)}_00_DEM.tif' for a, o in cover(k, 1)]
    return warp(urls, k, [1], Resampling.cubic_spline, np.float32, 0, -9999)[0]

def tiles(z, x0, x1, y0, y1):
    n = 2 ** z; big = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
    def one(q):
        x, y = q
        for go in range(4):
            try:
                b = urllib.request.urlopen(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x % n}/{y}.png', timeout=30).read(); break
            except Exception as e:
                if go == 3: print('  tile', z, x, y, e); return
        a = np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.float32)
        big[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    with ThreadPoolExecutor(24) as pool: list(pool.map(one, [(x, y) for x in range(x0, x1 + 1) for y in range(max(0, y0), min(n - 1, y1) + 1)]))
    return big

def heights_coarse(k):
    from scipy.ndimage import map_coordinates
    lon, lat = lonlat(k); lat = np.clip(lat, -85, 85)
    z = min(13, max(0, round(math.log2(40075016 * math.cos(math.radians(LAT)) / 256 / (2 * half(k) / SIDE)))))
    n = 2 ** z * 256
    X = (lon + 180) / 360 * n; Y = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
    x0, x1, y0, y1 = int(X.min() // 256) , int(X.max() // 256), int(max(0, Y.min() // 256)), int(min(2 ** z - 1, Y.max() // 256))
    print('  zoom', z, (x1 - x0 + 1) * (y1 - y0 + 1), 'tiles')
    big = tiles(z, x0, x1, y0, y1)
    return map_coordinates(big, [Y - y0 * 256 - 0.5, X - x0 * 256 - 0.5], order=1, mode='nearest').astype(np.float32)

def colour(k):
    urls = [f'https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/{ns(a)}/ESA_WorldCover_10m_2021_v200_{ns(a)}{ew(o)}_S2RGBNIR.tif' for a, o in cover(k, 1)]
    return warp(urls, k, [1, 2, 3, 4], Resampling.bilinear if k < 8 else Resampling.average, np.uint16)

def kinds(k):
    urls = [f'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{ns(a)}{ew(o)}_Map.tif' for a, o in cover(k, 3)]
    return warp(urls, k, [1], Resampling.nearest, np.uint8)[0]

if __name__ == '__main__':
    import time
    for k in map(int, sys.argv[1:]):
        t = time.time(); r = {}
        r['h'] = heights_fine(k) if k <= 7 else heights_coarse(k)
        if k <= 13: r['c'] = colour(k); r['w'] = kinds(k)
        np.savez(f'{WORK}/square{k:02d}.npz', **r); print(k, half(k), 'm', {a: (b.shape, float(b.min()), float(b.max())) for a, b in r.items()}, round(time.time() - t), 's', flush=True)
