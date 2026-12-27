"""One place on the Earth, and the nested squares of ground around it.

Every square is centred on the place and lies in one flat map in which distances and directions from the place are true
(azimuthal equidistant on WGS84). Square k reaches 128 * 2^k metres each way. North is up.
"""
import math, os
import numpy as np
from pyproj import Transformer

LON, LAT = 24.024590, 37.650212          # the middle of the temple, from OpenStreetMap
AXIS = 104.7                             # where its front looks, in degrees from north, from the same outline
SIDE = 2048                              # points along each side of a square
SQUARES = 16
CRS = f'+proj=aeqd +lat_0={LAT} +lon_0={LON} +datum=WGS84 +units=m +no_defs'
WORK = os.environ.get('WORK', '/tmp/geo')
to_geo = Transformer.from_crs(CRS, 'EPSG:4326', always_xy=True)
to_flat = Transformer.from_crs('EPSG:4326', CRS, always_xy=True)

def half(k): return 128 * 2 ** k

def grid(k, n=SIDE):
    s = half(k); c = (np.arange(n) + 0.5) * 2 * s / n - s
    return np.meshgrid(c, -c)

def lonlat(k, n=SIDE):
    # exact on a coarse grid, then smooth in between: the map bends far less than one coarse step
    m = 257; s = half(k); c = np.linspace(-s, s, m); x, y = np.meshgrid(c, -c)
    lon, lat = to_geo.transform(x, y)
    from scipy.ndimage import map_coordinates
    t = (np.arange(n) + 0.5) / n * (m - 1); a, b = np.meshgrid(t, t)
    lon = np.rad2deg(np.unwrap(np.unwrap(np.deg2rad(lon), axis=0), axis=1))
    return (map_coordinates(lon, [b, a], order=1), map_coordinates(lat, [b, a], order=1))
