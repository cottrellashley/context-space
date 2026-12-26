"""Draw the pictograms of Theory Space and write them to src/js/glyphs.js.

One glyph per idea: the doodle a physicist would put on the board for it, on a 24-unit grid,
single weight, round joins. Arrowheads and the curves that need arithmetic are computed here.
usage: python3 tools/glyphs.py <out.js> [contact-sheet.html]
"""
import json, math, sys

F = 'fill="currentColor" stroke="none"'

def n(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s

def dot(x, y, r=1.5):
    return f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}" {F}/>'

def ring(x, y, r):
    return f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}"/>'

def path(d, extra=""):
    return f'<path d="{d}"{(" " + extra) if extra else ""}/>'

def head(x, y, dx, dy, s=2.5, spread=0.5):
    """An open arrowhead with its tip at (x, y), flying along (dx, dy)."""
    L = math.hypot(dx, dy) or 1
    ux, uy = dx / L, dy / L
    a = math.atan2(uy, ux)
    pts = []
    for sign in (1, -1):
        b = a + math.pi - sign * spread
        pts.append((x + s * math.cos(b), y + s * math.sin(b)))
    return path(f"M{n(pts[0][0])} {n(pts[0][1])}L{n(x)} {n(y)}L{n(pts[1][0])} {n(pts[1][1])}")

def cubic_point(p0, p1, p2, p3, t):
    mt = 1 - t
    x = mt**3 * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t**3 * p3[0]
    y = mt**3 * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t**3 * p3[1]
    dx = 3 * mt * mt * (p1[0] - p0[0]) + 6 * mt * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0])
    dy = 3 * mt * mt * (p1[1] - p0[1]) + 6 * mt * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1])
    return x, y, dx, dy

def cubic(p0, p1, p2, p3):
    return path(f"M{n(p0[0])} {n(p0[1])}C{n(p1[0])} {n(p1[1])} {n(p2[0])} {n(p2[1])} {n(p3[0])} {n(p3[1])}")

def cubic_with_head(p0, p1, p2, p3, t=0.55, s=2.3):
    x, y, dx, dy = cubic_point(p0, p1, p2, p3, t)
    return cubic(p0, p1, p2, p3) + head(x, y, dx, dy, s)

def poly(points, close=False):
    d = "M" + "L".join(f"{n(x)} {n(y)}" for x, y in points) + ("Z" if close else "")
    return path(d)

def smooth(points, close=True):
    """A Catmull-Rom spline through the points, as cubic Beziers."""
    pts = list(points)
    m = len(pts)
    d = f"M{n(pts[0][0])} {n(pts[0][1])}"
    rng = range(m) if close else range(m - 1)
    for i in rng:
        p0, p1, p2, p3 = pts[(i - 1) % m], pts[i], pts[(i + 1) % m], pts[(i + 2) % m]
        if not close:
            p0 = pts[max(i - 1, 0)]; p3 = pts[min(i + 2, m - 1)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f"C{n(c1[0])} {n(c1[1])} {n(c2[0])} {n(c2[1])} {n(p2[0])} {n(p2[1])}"
    return path(d + ("Z" if close else ""))

G = {}

# I  Sum over histories
G["paths"] = (path("M4 17.5C8 7 14 3.4 20 6.5") + path("M4 17.5L20 6.5") + path("M4 17.5C9.5 21.2 17 19 20 6.5")
              + dot(4, 17.5, 1.6) + dot(20, 6.5, 1.6))
G["gaussian"] = path("M2.5 18.6H21.5") + path("M3 17.7C8.3 17.5 8.6 5.4 12 5.4S15.7 17.5 21 17.7")
G["fermions"] = (path("M3.5 5.5C10 5.5 14 18.5 20.5 18.5") + path("M3.5 18.5C7.2 18.5 9.4 15.2 10.8 13.2M13.2 10.8C14.6 8.8 16.8 5.5 20.5 5.5")
                 + dot(3.5, 5.5, 1.35) + dot(3.5, 18.5, 1.35) + dot(20.5, 5.5, 1.35) + dot(20.5, 18.5, 1.35))
G["fields"] = (path("M2.5 10.5C4.6 5.2 7.9 5.2 10.4 10.5S16.2 15.8 18.6 10.5C19.7 8 20.6 7 21.5 6.7")
               + "".join(dot(x, 19.6, 0.95) for x in (4, 8, 12, 16, 20)))
_r, _a0, _a1 = 6.4, math.radians(10), math.radians(70)
_sx, _sy = 12 + _r * math.cos(_a0), 12 + _r * math.sin(_a0)
_ex, _ey = 12 + _r * math.cos(_a1), 12 + _r * math.sin(_a1)
G["euclid"] = (path("M2.5 12H21.5M12 2.5V21.5") + path(f"M{n(_sx)} {n(_sy)}A{_r} {_r} 0 0 1 {n(_ex)} {n(_ey)}")
               + head(_ex, _ey, -math.sin(_a1), math.cos(_a1), 2.2, 0.55))
G["instantons"] = (path("M3 4.5C4 19.4 9.7 19.8 12 11.6C14.3 19.8 20 19.4 21 4.5")
                   + path("M5.4 14.6H18.6", 'stroke-dasharray="1.7 1.9" stroke-linecap="butt"')
                   + dot(7.6, 14.6, 1.5))

# II  Diagrams
# the weave (tools/weave_data.py): a well with its evenly spaced levels; a phase that turns fast everywhere except where it stands still
G["oscillator"] = path("M3.4 4.2C4.6 22.6 19.4 22.6 20.6 4.2") + path("M7 15.2H17M5.2 10.4H18.8")
G["classical-limit"] = path("M2.2 12C2.6 8 3.4 8 3.8 12S5 16 5.4 12S6.8 7 7.6 12C8.8 19.4 15.2 19.4 16.4 12S18.2 7 18.6 12S19.8 16 20.2 12S21.4 8 21.8 12") + dot(12, 17.5, 1.45)
G["zerod"] = ring(7.6, 12, 4.4) + ring(16.4, 12, 4.4) + dot(12, 12, 1.6)
G["diagrams"] = path("M3 5L8.5 12L3 19M8.5 12H15.5M21 5L15.5 12L21 19") + dot(8.5, 12, 1.35) + dot(15.5, 12, 1.35)
G["effective-action"] = (path("M3.5 3.5L8.5 8.5M20.5 3.5L15.5 8.5M3.5 20.5L8.5 15.5M20.5 20.5L15.5 15.5") + ring(12, 12, 4.9)
                         + path("M8.9 13.5L13.5 8.9M10.5 15.1L15.1 10.5"))
G["loops"] = path("M2 12H22") + ring(12, 12, 6.2) + dot(5.8, 12, 1.3) + dot(18.2, 12, 1.3)

# III  Infinities
G["divergences"] = (path("M4 3.5V20H21") + path("M5.6 18.5C12 18.3 16 16.4 17.2 4")
                    + path("M18.6 3.5V20", 'stroke-dasharray="1.5 1.8"'))
G["power-counting"] = path("M8.6 4.5H5.4V19.5H8.6M15.4 4.5H18.6V19.5H15.4") + dot(12, 12, 1.7)
G["regularization"] = (path("M2.5 19.5H21.5") + path("M3 18.3C9 17.9 12.4 13 15.2 5.6") + path("M15.2 3V19.5")
                       + path("M17.4 8.2L20.6 5M17.4 12.7L21 9.1M17.4 17.2L21 13.6"))

# IV  Renormalization
G["renormalization-idea"] = path("M3 6.5C9 8.5 15 15.5 21 17.5M3 17.5C9 15.5 15 8.5 21 6.5M3 12H21") + dot(12, 12, 1.9)
G["counterterms"] = path("M2 12H7.6M16.4 12H22") + ring(12, 12, 4.4) + path("M8.9 8.9L15.1 15.1M15.1 8.9L8.9 15.1")
_p = ((5.6, 17.6), (10.5, 17), (15.4, 13.4), (19.2, 6.4))
_x, _y, _dx, _dy = cubic_point(*_p, 1)
G["running"] = path("M4 3.5V20H21") + cubic(*_p) + head(_x, _y, _dx, _dy, 2.5)
G["callan-symanzik"] = (path("M3 7.8C9 7.8 13 5 21 4M3 12.2C9 12.2 13 9.6 21 8.8M3 16.6C9 16.6 13 14.3 21 13.6M3 21C9 21 13 19 21 18.4")
                        + dot(6.6, 12.15, 1.45) + dot(17.4, 9.35, 1.45))
_a = math.radians(-52)
G["birkhoff"] = (ring(12, 12, 7.4) + path("M10.2 10.2L13.8 13.8M13.8 10.2L10.2 13.8")
                 + head(12 + 7.4 * math.cos(_a), 12 + 7.4 * math.sin(_a), math.sin(_a), -math.cos(_a), 2.5))

# V  The flow
_h = ""
for k in range(8):
    a = math.radians(22.5 + 45 * k)
    _h += f"M{n(12 + 5.7 * math.cos(a))} {n(12 + 5.7 * math.sin(a))}L{n(12 + 7.5 * math.cos(a))} {n(12 + 7.5 * math.sin(a))}"
G["wilson"] = ring(12, 12, 8.6) + ring(12, 12, 4.6) + path(_h)
_cells = [(0, 0), (1, 0), (0, 1), (2, 2), (1, 2)]
G["block-spins"] = (path("M4.5 4.5H19.5V19.5H4.5ZM4.5 9.5H19.5M4.5 14.5H19.5M9.5 4.5V19.5M14.5 4.5V19.5")
                    + "".join(f'<rect x="{n(5.7 + 5 * c)}" y="{n(5.7 + 5 * r)}" width="2.6" height="2.6" {F}/>' for c, r in _cells))
G["fixed-points"] = (dot(12, 12, 1.9) + path("M2.8 12H8.2M21.2 12H15.8M12 8.6V3.4M12 15.4V20.6")
                     + head(8.6, 12, 1, 0, 2.3) + head(15.4, 12, -1, 0, 2.3) + head(12, 3, 0, -1, 2.3) + head(12, 21, 0, 1, 2.3))
G["eft"] = path("M4 4L20 20M20 4L4 20") + dot(12, 12, 2.5)
G["asymptotic-freedom"] = path("M4 3.5V20H21") + path("M5.9 4.8C7 13.6 12 17.4 20.6 18.3")

# VI  Geometry & topology
G["connections"] = (path("M3 20.2C9 18.6 15 18.6 21 20.2") + path("M6 4.5V18.9M12 3.5V18.4M18 4.5V18.9")
                    + path("M6 14C9.5 13.4 14.5 9.4 18 7.6") + dot(6, 14, 1.25) + dot(12, 11.25, 1.25) + dot(18, 7.6, 1.25))
G["gauge-fixing"] = (path("M3 6C9 9 15 9 21 6M3 11.5C9 14.5 15 14.5 21 11.5M3 17C9 20 15 20 21 17") + path("M12 2.5V22")
                     + dot(12, 8.25, 1.3) + dot(12, 13.75, 1.3) + dot(12, 19.25, 1.3))
G["anomalies"] = path("M7.5 6V18L17 12Z") + path("M2.5 6H7.5M2.5 18H7.5M17 12H21.5")
_w = []
for i in range(40):
    t = 2 * math.pi * i / 40
    r = 5.5 + 2.7 * math.cos(t)
    _w.append((12 + r * math.cos(2 * t), 12 + r * math.sin(2 * t)))
G["topology"] = smooth(_w) + dot(12, 12, 1.4)
G["theory-space"] = (ring(4.6, 12, 1.9) + dot(19.4, 12, 2) + path("M6.5 12H17.2") + head(13.2, 12, 1, 0, 2.3)
                     + cubic_with_head((3.2, 4.4), (10, 4.8), (15.6, 7.8), (18.2, 10.4), 0.5)
                     + cubic_with_head((3.2, 19.6), (10, 19.2), (15.6, 16.2), (18.2, 13.6), 0.5))

# ---------------- Plate II: geometry and topology ----------------
def dashed_ring(x, y, r, dash="1.9 1.8"):
    return f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}" stroke-dasharray="{dash}"/>'

def arc(cx, cy, r, a0, a1, arrow=True, s=2.2):
    """A circular arc from angle a0 to a1 (degrees, screen sense: positive is clockwise), with an arrowhead at its end."""
    r0, r1 = math.radians(a0), math.radians(a1)
    x0, y0 = cx + r * math.cos(r0), cy + r * math.sin(r0)
    x1, y1 = cx + r * math.cos(r1), cy + r * math.sin(r1)
    big = 1 if abs(a1 - a0) > 180 else 0
    sweep = 1 if a1 > a0 else 0
    out = path(f"M{n(x0)} {n(y0)}A{n(r)} {n(r)} 0 {big} {sweep} {n(x1)} {n(y1)}")
    if arrow:
        sg = 1 if a1 > a0 else -1
        out += head(x1, y1, -sg * math.sin(r1), sg * math.cos(r1), s)
    return out

def arrow(x0, y0, x1, y1, s=2.3):
    return path(f"M{n(x0)} {n(y0)}L{n(x1)} {n(y1)}") + head(x1, y1, x1 - x0, y1 - y0, s)

# VII  Topology
G["topological-spaces"] = dashed_ring(8.8, 12, 6.2) + dashed_ring(15.2, 12, 6.2) + dot(12, 12, 1.5)
G["invariants"] = (path("M2.6 12C2.6 8.2 6.8 5.6 12 5.6S21.4 8.2 21.4 12S17.2 18.4 12 18.4S2.6 15.8 2.6 12Z")
                   + path("M7.6 11.2C9.2 13.4 14.8 13.4 16.4 11.2") + path("M9 12.3C10.4 10.7 13.6 10.7 15 12.3"))
_l = [(4.2, 16.5), (5.8, 9.5), (11, 5), (17.2, 5.6), (20.2, 10.6), (17.4, 16), (11.6, 16.8), (7.6, 14.4)]
G["homotopy"] = smooth(_l) + ring(13.2, 10.6, 1.9) + dot(4.2, 16.5, 1.5) + head(19.9, 9.6, 0.5, 1, 2.3)
G["homology"] = (path("M3.4 18.6H13.4L8.4 6.6ZM13.4 18.6L20.6 9.2L8.4 6.6")
                 + dot(3.4, 18.6, 1.35) + dot(13.4, 18.6, 1.35) + dot(8.4, 6.6, 1.35) + dot(20.6, 9.2, 1.35))

# VIII  Manifolds
G["manifolds"] = (path("M3.6 8.2C9 5 15 5 20.4 8.2M3.6 17.6C9 14.4 15 14.4 20.4 17.6M3.6 8.2C4.8 11.2 4.8 14.6 3.6 17.6M20.4 8.2C19.2 11.2 19.2 14.6 20.4 17.6")
                  + path("M9.2 6.3C10 9.4 10 12.6 9.2 15.7M14.8 6.3C14 9.4 14 12.6 14.8 15.7M4.4 12.9C9.2 9.8 14.8 9.8 19.6 12.9"))
_c = ((3, 19.4), (9.5, 19.4), (13.5, 15), (14.6, 4.4))
_x, _y, _dx, _dy = cubic_point(*_c, 0.52)
_L = math.hypot(_dx, _dy)
G["tangent-vectors"] = cubic(*_c) + dot(_x, _y, 1.5) + arrow(_x, _y, _x + 9.2 * _dx / _L, _y + 9.2 * _dy / _L, 2.4)
G["tensor-fields"] = (path("M2.8 18.6C8.8 15.4 15.2 15.4 21.2 18.6")
                      + arrow(5.4, 17.3, 3.6, 10.2) + arrow(9.8, 16.4, 9.8, 7.4) + arrow(14.2, 16.4, 16.6, 10.4) + arrow(18.6, 17.3, 21, 13.2))
G["flows"] = (path("M4.4 18.4H15.6") + arrow(15.6, 18.4, 19.6, 8.4) + path("M4.4 18.4L8.4 8.4") + arrow(8.4, 8.4, 17, 5.6)
              + path("M17.9 6.2L19 7.6", 'stroke-dasharray="0.1 1.4"') + dot(4.4, 18.4, 1.4))
G["forms"] = (path("M3.6 18.4H14.6L20.4 6.6H9.4Z") + head(14.6, 18.4, 1, 0, 2.3) + head(9.4, 6.6, 5.8, -11.8, 2.3)
              + path("M8.2 15.2L13.6 9.8M11.2 15.6L15.6 11.2"))
_b = [(4, 12.6), (6.4, 6.6), (12.6, 4.4), (18.6, 6.6), (20.2, 12.4), (17.2, 18.2), (10.6, 19.4), (5.4, 17)]
G["stokes"] = (smooth(_b) + head(18.9, 7.1, 1, 1.5, 2.2) + head(5.1, 16.6, -1, -1.6, 2.2)
               + path("M8.6 13.4L12 10M10.8 16L15.4 11.4M13.6 17.2L16.6 14.2"))
G["de-rham"] = ring(12, 12, 9) + ring(12, 12, 2.7) + dashed_ring(12, 12, 5.8, "1.7 1.7") + head(17.8, 12.3, 0, 1, 2.1)
G["riemannian"] = (ring(12, 12, 8.8)
                   + path("M12 5.2C9 8.4 7.4 12.6 7.6 16.6M12 5.2C15 8.4 16.6 12.6 16.4 16.6M7.6 16.6C10.4 18.3 13.6 18.3 16.4 16.6"))

# IX  Symmetry
G["lie-groups"] = ring(12, 13.6, 6.6) + path("M3.6 7H20.4") + head(20.4, 7, 1, 0, 2.3) + dot(12, 7, 1.6) + arc(12, 13.6, 3.6, -70, 40, True, 1.9)
G["group-actions"] = (dot(12, 12, 1.6) + ring(12, 12, 4.6) + ring(12, 12, 8.6)
                      + head(12 + 4.6 * math.cos(math.radians(-40)), 12 + 4.6 * math.sin(math.radians(-40)), math.sin(math.radians(40)), math.cos(math.radians(40)), 2)
                      + head(12 + 8.6 * math.cos(math.radians(150)), 12 + 8.6 * math.sin(math.radians(150)), -math.sin(math.radians(150)), math.cos(math.radians(150)), 2.2))
_hex = [(12 + 7.8 * math.cos(math.radians(60 * k)), 12 + 7.8 * math.sin(math.radians(60 * k))) for k in range(6)]
G["representations"] = "".join(dot(x, y, 1.45) for x, y in _hex) + dot(12, 12, 1.45) + ring(12, 12, 3.3)
G["covering-groups"] = ('<ellipse cx="12" cy="5.6" rx="7.6" ry="2.5"/><ellipse cx="12" cy="11" rx="7.6" ry="2.5"/><ellipse cx="12" cy="19" rx="7.6" ry="2.5"/>'
                        + path("M16.6 7.6V17", 'stroke-dasharray="1.5 1.7"') + dot(16.6, 7.6, 1.3) + dot(16.6, 13, 1.3) + dot(16.6, 21, 1.3))
G["root-systems"] = (ring(4.6, 12, 2.3) + ring(12, 12, 2.3) + ring(19.4, 12, 2.3) + path("M6.9 12H9.7M14.1 11H17.3M14.1 13H17.3")
                     + path("M15 9.6L16.9 12L15 14.4"))

# X  Bundles
G["fibre-bundles"] = (path("M2.8 20.4C8.8 18.8 15.2 18.8 21.2 20.4")
                      + path("M4.6 4.4V18.4M8.3 3.6V17.8M12 3.3V17.6M15.7 3.6V17.8M19.4 4.4V18.4"))
G["principal-bundles"] = (path("M2.8 20.4C8.8 18.8 15.2 18.8 21.2 20.4") + ring(5.6, 11, 3) + ring(12, 9.4, 3) + ring(18.4, 11, 3)
                          + path("M5.6 14V18.4M12 12.4V17.8M18.4 14V18.4", 'stroke-dasharray="1.3 1.5"')
                          + dot(5.6 + 3 * math.cos(math.radians(200)), 11 + 3 * math.sin(math.radians(200)), 1.25)
                          + dot(12 + 3 * math.cos(math.radians(290)), 9.4 + 3 * math.sin(math.radians(290)), 1.25)
                          + dot(18.4 + 3 * math.cos(math.radians(20)), 11 + 3 * math.sin(math.radians(20)), 1.25))
G["bundle-connections"] = path("M12 2.8V21.2") + path("M3.4 16.6L20.6 7.4") + dot(12, 12, 1.7) + path("M12 9.2L14.5 7.9L15.9 10.2")
G["parallel-transport"] = (ring(12, 11.2, 7.2) + dot(12, 18.4, 1.5) + arrow(12, 18.4, 12, 10.6, 2.2)
                           + path("M12 18.4L16.6 12.2", 'stroke-dasharray="1.6 1.5"') + head(16.6, 12.2, 4.6, -6.2, 2.2)
                           + head(12 + 7.2 * math.cos(math.radians(-125)), 11.2 + 7.2 * math.sin(math.radians(-125)), -math.sin(math.radians(-125)), math.cos(math.radians(-125)), 2.1))
G["curvature"] = (path("M4.6 4.6H19.4V19.4H4.6Z") + head(13.4, 19.4, 1, 0, 2.2) + head(19.4, 10.6, 0, -1, 2.2) + head(10.6, 4.6, -1, 0, 2.2) + head(4.6, 13.4, 0, 1, 2.2)
                  + ring(12, 12, 2.9) + dot(12, 12, 1.2))
G["covariant-derivative"] = path("M4 5.2H20L12 19.6Z") + path("M7.4 8.2H16.6L12 16.4Z")

# XI  Global invariants
_rays = ""
for k in range(6):
    a = math.radians(30 + 60 * k)
    _rays += arrow(12 + 3.4 * math.cos(a), 12 + 3.4 * math.sin(a), 12 + 9.6 * math.cos(a), 12 + 9.6 * math.sin(a), 1.9)
G["characteristic-classes"] = dot(12, 12, 1.7) + dashed_ring(12, 12, 6.3, "1.6 1.7") + _rays
G["index-theorem"] = (path("M2.4 15.6H21.6") + path("M5 13.4V17.8M8.2 13.4V17.8M15.8 13.4V17.8M19 13.4V17.8")
                      + dot(12, 15.6, 1.5) + dot(12, 11.2, 1.5) + dot(12, 6.8, 1.5))
G["spin-structures"] = (ring(12, 14.4, 6.4) + dot(12, 8, 1.5) + arrow(12, 8, 18.2, 8, 2.1) + arrow(12, 8, 12, 2.2, 2.1))

# state marks, 14-unit grid: shape first
_wob = []
for i in range(36):
    t = 2 * math.pi * i / 36
    r = 5.25 + 0.8 * math.sin(7 * t)
    _wob.append((7 + r * math.cos(t), 7 + r * math.sin(t)))
_wob_big = []
for i in range(56):
    t = 2 * math.pi * i / 56
    r = 15 + 1.35 * math.sin(9 * t)
    _wob_big.append((r * math.cos(t), r * math.sin(t)))
MARKS = {
    "new": '<circle cx="7" cy="7" r="5.3" fill="none" stroke="currentColor" stroke-width="1.15"/>',
    "seen": '<circle cx="7" cy="7" r="5.3" fill="none" stroke="currentColor" stroke-width="1.15"/><circle cx="7" cy="7" r="2.2" fill="currentColor"/>',
    "shaky": smooth(_wob).replace("<path ", '<path fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" '),
    "got": '<circle cx="7" cy="7" r="5.9" fill="currentColor"/>',
    "planned": '<circle cx="7" cy="7" r="5.3" fill="none" stroke="currentColor" stroke-width="1.15" stroke-dasharray="1.7 2"/>',
}
ICONS = {
    "find": '<circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M15 15L20.5 20.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    "surface": '<circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 3.8A8.2 8.2 0 0 1 12 20.2Z" fill="currentColor"/>',
    "brand": ('<circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" stroke-width="1.2"/>'
              '<g fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">'
              + path("M4.2 7.2C9 7.4 13.2 9 15.8 11.2") + path("M4.2 16.8C9 16.6 13.2 15 15.8 12.8") + path("M3.4 12H14.4")
              + head(10.2, 12, 1, 0, 2.1) + "</g>" + '<circle cx="17.4" cy="12" r="2.1" fill="currentColor"/>'),
}
WOBBLE = smooth(_wob_big).split('d="')[1].split('"')[0]

out = sys.argv[1]
js = ("/* Pictograms: generated by tools/glyphs.py. One per idea, 24-unit grid, drawn in currentColor. */\n"
      "(function () {\n  \"use strict\";\n  const TS = (window.TS = window.TS || {});\n"
      f"  TS.glyphs = {json.dumps(G, indent=2)};\n"
      f"  TS.marks = {json.dumps(MARKS, indent=2)};\n"
      f"  TS.icons = {json.dumps(ICONS, indent=2)};\n"
      f"  TS.wobble = {json.dumps(WOBBLE)};\n"
      "  const NS = \"http://www.w3.org/2000/svg\";\n"
      "  /* An idea's pictogram as an <svg>; `size` in CSS pixels, or omit it to size by CSS. */\n"
      "  TS.glyph = function (id, size, cls) {\n"
      "    const s = document.createElementNS(NS, \"svg\");\n"
      "    s.setAttribute(\"viewBox\", \"0 0 24 24\"); s.setAttribute(\"aria-hidden\", \"true\"); s.setAttribute(\"class\", \"glyph\" + (cls ? \" \" + cls : \"\"));\n"
      "    if (size) { s.setAttribute(\"width\", size); s.setAttribute(\"height\", size); }\n"
      "    s.innerHTML = '<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\">' + (TS.glyphs[id] || \"\") + \"</g>\";\n"
      "    return s;\n  };\n"
      "  TS.mark = function (state, label) {\n"
      "    const s = document.createElementNS(NS, \"svg\");\n"
      "    s.setAttribute(\"viewBox\", \"0 0 14 14\"); s.setAttribute(\"class\", \"mk mk-\" + state);\n"
      "    if (label) { s.setAttribute(\"role\", \"img\"); s.setAttribute(\"aria-label\", label); } else s.setAttribute(\"aria-hidden\", \"true\");\n"
      "    s.innerHTML = TS.marks[state] || TS.marks.new;\n"
      "    return s;\n  };\n"
      "  TS.icon = function (name) {\n"
      "    const s = document.createElementNS(NS, \"svg\");\n"
      "    s.setAttribute(\"viewBox\", \"0 0 24 24\"); s.setAttribute(\"aria-hidden\", \"true\");\n"
      "    s.innerHTML = TS.icons[name] || \"\";\n"
      "    return s;\n  };\n"
      "})();\n")
open(out, "w", encoding="utf-8").write(js)
print("wrote", out, len(js), "bytes;", len(G), "glyphs")

if len(sys.argv) > 2:
    names = list(G)
    def svg(body, size, vb="0 0 24 24"):
        return f'<svg viewBox="{vb}" width="{size}" height="{size}"><g fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">{body}</g></svg>'
    cells = "".join(f'<figure>{svg(G[k], 72)}{svg(G[k], 30)}{svg(G[k], 20)}<figcaption>{k}</figcaption></figure>' for k in names)
    marks = "".join(f'<span><svg viewBox="0 0 14 14" width="14" height="14">{m}</svg><svg viewBox="0 0 14 14" width="28" height="28">{m}</svg> {k}</span>' for k, m in MARKS.items())
    icons = "".join(f'<span><svg viewBox="0 0 24 24" width="26" height="26">{m}</svg><svg viewBox="0 0 24 24" width="64" height="64">{m}</svg> {k}</span>' for k, m in ICONS.items())
    html = f"""<!doctype html><meta charset="utf-8"><style>
body{{margin:0;font:13px sans-serif}} .s{{padding:18px;display:grid;grid-template-columns:repeat(7,1fr);gap:14px 8px}}
.a{{background:#fdfdfb;color:#0e0e10}} .b{{background:#1e2725;color:#ece9df}}
figure{{margin:0;display:flex;flex-wrap:wrap;gap:6px;align-items:end}} figcaption{{flex:1 1 100%;opacity:.7}}
.m{{padding:12px 18px;display:flex;gap:26px;align-items:center;flex-wrap:wrap}} .m span{{display:inline-flex;gap:8px;align-items:center}}
</style><div class="a"><div class="s">{cells}</div><div class="m">{marks}</div><div class="m">{icons}</div></div>
<div class="b"><div class="s">{cells}</div><div class="m">{marks}</div><div class="m">{icons}</div></div>"""
    open(sys.argv[2], "w", encoding="utf-8").write(html)
    print("sheet", sys.argv[2])
