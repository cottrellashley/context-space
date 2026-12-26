"""Outlines on the globe: joining pieces, following an edge less finely, and writing it down. For plates.py and today.py."""

import numpy as np
from shapely.geometry import MultiPolygon, Polygon
from shapely.ops import unary_union

RADIUS = 6371.0


class Flat:
    """A flat map in kilometres that keeps areas true, laid on the globe at the middle of what is put on it."""

    def __init__(self, points: np.ndarray):
        self.up = points.mean(axis=0)
        self.up /= np.linalg.norm(self.up)
        side = np.array([1.0, 0, 0]) if abs(self.up[0]) < 0.9 else np.array([0, 1.0, 0])
        self.x = np.cross(self.up, side)
        self.x /= np.linalg.norm(self.x)
        self.y = np.cross(self.up, self.x)

    def down(self, p: np.ndarray) -> np.ndarray:
        k = np.sqrt(2 / np.maximum(1 + p @ self.up, 1e-9))[:, None]
        return RADIUS * k * np.stack([p @ self.x, p @ self.y], axis=1)

    def back(self, xy: np.ndarray) -> np.ndarray:
        xy = xy / RADIUS
        r2 = (xy**2).sum(axis=1)[:, None]
        k = np.sqrt(np.maximum(1 - r2 / 4, 0))
        return k * (xy[:, :1] * self.x + xy[:, 1:] * self.y) + (1 - r2 / 2) * self.up


def deltas(points: np.ndarray, step: float) -> list[int]:
    """Longitudes run on past 180 where an edge crosses it, so that no step in the list is a leap round the world."""
    lat = np.degrees(np.arcsin(np.clip(points[:, 2], -1, 1)))
    lon = np.degrees(np.unwrap(np.arctan2(points[:, 1], points[:, 0])))
    whole = np.round(np.stack([lon, lat], axis=1) / step).astype(int)
    flat, last = [], (0, 0)
    for i, (u, v) in enumerate(whole.tolist()):
        if i and (u, v) == last:
            continue
        flat += [u - last[0], v - last[1]]
        last = (u, v)
    return flat


def joined(
    rings: list[np.ndarray], detail: float, least: float, reach: float, hollow: float | None = None
) -> list[tuple[np.ndarray, bool]]:
    """Pieces of land as one, simplified, with its lakes if they are larger than `hollow`. In kilometres."""
    hollow = least * 3 if hollow is None else hollow
    flat = Flat(np.concatenate(rings))
    pieces = [Polygon(flat.down(r)).buffer(0) for r in rings]
    whole = unary_union([p.buffer(reach * 2, join_style="mitre") for p in pieces]).buffer(-reach, join_style="mitre")
    whole = whole.simplify(detail)
    out = []
    for p in whole.geoms if isinstance(whole, MultiPolygon) else [whole]:
        if p.is_empty or p.area < least:
            continue
        # Seen from outside the globe the flat map is as it should be: an outer edge runs counterclockwise.
        for ring, hole in [(p.exterior, False), *((h, True) for h in p.interiors if Polygon(h).area > least * 3)]:
            line = ring if ring.is_ccw != hole else ring.reverse()
            out.append((flat.back(np.array(line.coords)), hole))
    return out
