"""Streets and blocks from a few rules, for towns whose houses nobody has listed.

A district is a spot, the way its streets run, and how long and how deep its blocks are. Every place belongs to the district that is
nearest, and where two districts meet there is a street. Wide roads that cross them all are given as lines, and what is open ground
as outlines. From this come the streets for the map of the ground and the places for houses, so that both agree.
"""
from common import np
import shapely


class Districts:
    """`rows` has for each district: x, z, the bearing of the streets its houses look on, the length and the depth of a block, the width
    of those streets, and the width of the streets across them."""

    def __init__(self, rows, roads=(), open_=(), border=16.0):
        r = np.array(rows, float)
        self.at, a = r[:, :2], np.radians(r[:, 2])
        self.u, self.v = np.column_stack([np.sin(a), -np.cos(a)]), np.column_stack([np.cos(a), np.sin(a)])
        self.long, self.deep, self.along, self.across = r[:, 3:7].T
        self.roads = [(shapely.linestrings(p), w) for p, w in roads]
        self.open = shapely.union_all([shapely.polygons(p) for p in open_]) if len(open_) else None
        self.border = border

    def whose(self, p):
        """Which district a spot belongs to, and how far it is to the next one."""
        best, first, second, two = np.zeros(len(p), int), np.full(len(p), np.inf), np.full(len(p), np.inf), np.zeros(len(p), int)
        for i, c in enumerate(self.at):
            d = ((p - c) ** 2).sum(1)
            n = d < first
            m = ~n & (d < second)
            second, two = np.where(n, first, np.where(m, d, second)), np.where(n, best, np.where(m, i, two))
            first, best = np.where(n, d, first), np.where(n, i, best)
        gap = np.hypot(*(self.at[best] - self.at[two]).T)
        return best, (second - first) / (2 * np.maximum(gap, 1))

    def street(self, p):
        """How far a spot is from the edge of the nearest street, in metres; less than nothing in the street itself."""
        i, edge = self.whose(p)
        q = p - self.at[i]
        u, v = (q * self.u[i]).sum(1), (q * self.v[i]).sum(1)
        pu, pv = self.long[i] + self.across[i], self.deep[i] + self.along[i]
        d = np.minimum(self.long[i] / 2 - np.abs(u % pu - pu / 2), self.deep[i] / 2 - np.abs(v % pv - pv / 2))
        d = np.minimum(d, edge - self.border / 2)
        pts = shapely.points(p)
        for line, w in self.roads:
            d = np.minimum(d, shapely.distance(pts, line) - w / 2)
        return d

    def plots(self, wide, reach, rng, sides=2):
        """Places along both sides of every block, each `wide` metres: x, z of the middle of the block at that place, the turn of its long side, which district, and the number of its block."""
        out = []
        for i in range(len(self.at)):
            pu, pv = self.long[i] + self.across[i], self.deep[i] + self.along[i]
            nu, nv = int(reach / pu) + 1, int(reach / pv) + 1
            a, b = np.meshgrid(np.arange(-nu, nu), np.arange(-nv, nv), indexing="ij")
            a, b = a.ravel(), b.ravel()
            c = self.at[i] + ((a + 0.5) * pu)[:, None] * self.u[i] + ((b + 0.5) * pv)[:, None] * self.v[i]
            near = np.hypot(*(c - self.at[i]).T) < reach
            c, a, b = c[near], a[near], b[near]
            who, edge = self.whose(c)
            keep = (who == i) & (edge > -self.long[i] / 2)
            c, a, b = c[keep], a[keep], b[keep]
            n = max(1, int(round(self.long[i] / wide)))
            t = (np.arange(n) - (n - 1) / 2) * self.long[i] / n
            p = (c[:, None] + t[None, :, None] * self.u[i]).reshape(-1, 2)
            out.append(np.column_stack([p, np.full(len(p), np.arctan2(-self.u[i, 1], self.u[i, 0])), np.full(len(p), i), np.repeat(rng.integers(0, 1 << 30, len(c)), n), np.tile(np.arange(n), len(c))]))
        return np.concatenate(out)

    def clear(self, p, turn, half_long, half_deep, room=3.0):
        """Whether a thing of that size stands free of every street, road and open place."""
        c, s = np.cos(turn), np.sin(turn)
        ok = np.ones(len(p), bool)
        for a in (-1, 0, 1):
            for b in (-1, 1):
                q = p + np.column_stack([c * a * half_long + s * b * half_deep, -s * a * half_long + c * b * half_deep])
                i, edge = self.whose(q)
                ok &= edge > self.border / 2
                pts = shapely.points(q)
                for line, w in self.roads:
                    ok &= shapely.distance(pts, line) > w / 2 + room * 0.3
                if self.open is not None:
                    ok &= ~shapely.contains(self.open, pts)
        i0, i1 = self.whose(p)[0], None
        return ok
