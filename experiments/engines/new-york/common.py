"""What all steps share: the flat map round the City Hall of New York, in metres, and where things are kept."""
import sys
from pathlib import Path

sys.path.insert(0, "/tmp/hkp-ny/py")
import numpy as np

HERE = Path("/tmp/hkp-ny")
OUT = HERE / "out"
LON, LAT = -74.0060, 40.7128  # the middle of the map: City Hall Park
R = 6_371_000.0
KX, KZ = np.radians(1) * R * np.cos(np.radians(LAT)), np.radians(1) * R
FINE = (-4200, -19200, 9000, 4000)  # west, north, east, south of the closer map, in metres; south is positive
WIDE = 40_000  # the wider map goes so far each way


def flat(lon, lat):
    """Metres east and south of the middle."""
    return (np.asarray(lon) - LON) * KX, -(np.asarray(lat) - LAT) * KZ


def round_(x, z):
    """Back to degrees."""
    return np.asarray(x) / KX + LON, LAT - np.asarray(z) / KZ


def drop(x, z):
    """How far the round Earth falls away below the flat map."""
    return (np.asarray(x) ** 2 + np.asarray(z) ** 2) / (2 * R)
