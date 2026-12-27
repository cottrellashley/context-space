"""The colour of the whole Earth's land without clouds, one minute of arc a pixel.

Source: Sentinel-2 L2A 120 m mosaic, 2020, by Sentinel Hub, CC BY 4.0. Contains modified Copernicus data 2020.
Usage: python globe_colour.py OUT.npy YEAR/MONTH/DAY
"""
import os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
from rasterio.transform import from_origin

os.environ.update(AWS_NO_SIGN_REQUEST='YES', GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MAX_RETRY='4', GDAL_HTTP_RETRY_DELAY='1', GDAL_CACHEMAX='256')
BASE = '/vsicurl/https://sentinel-s2-l2a-mosaic-120.s3.eu-central-1.amazonaws.com'
OUT, DAY = sys.argv[1], sys.argv[2]
W, H, STEP = 21600, 10800, 1 / 60
BANDS = 'CDEFGHJKLMNPQRSTUVWX'
whole = np.lib.format.open_memmap(OUT, 'w+', np.uint16, (3, H, W))

def one(job):
    zone, band, k = job
    lon0 = (int(zone[:-1]) - 1) * 6 - 180
    south = -80 + 8 * BANDS.index(zone[-1])
    north = south + (12 if zone[-1] == 'X' else 8)
    w, h = 360, round((north - south) / STEP)
    try:
        with rasterio.open(f'{BASE}/{DAY}/{zone}/{band}.tif', overview_level=2) as d, \
             WarpedVRT(d, crs='EPSG:4326', transform=from_origin(lon0, north, STEP, STEP), width=w, height=h, resampling=Resampling.bilinear, src_nodata=0, nodata=0) as v:
            a = v.read(1)
    except Exception as e:
        return f'{zone} {band} {str(e)[:80]}'
    y, x = round((90 - north) / STEP), round((lon0 + 180) / STEP)
    part = whole[k, y:y + h, x:x + w]
    part[a > 0] = a[a > 0]

zones = [z.strip() for z in open(sys.argv[3])]
jobs = [(z, b, k) for z in zones for k, b in enumerate(('B04', 'B03', 'B02'))]
with ThreadPoolExecutor(24) as pool:
    bad = [r for r in pool.map(one, jobs) if r]
print(len(jobs), 'read,', len(bad), 'missing', bad[:4])
