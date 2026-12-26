"""Study O. One solid, three views.

Size, complexity and time make a solid body, and a draughtsman shows a solid with three flat views:
from the front (the chart), from the side (a staircase in time) and from above (terraces). The
fourth drawing is the solid itself. All four come from one table: where each level reaches in
size, and the date it begins.
"""
import math
import sys

from hand import SMALL, LARGE, f, name, power, svg_open, t

sys.path.insert(0, "/home/claude/tools")
import space_data as sd  # noqa: E402

W, H = 360, 330
LX0, LX1 = 72.0, 218.0          # the columns that share the axis of size
RX0, RX1 = 240.0, 350.0         # the column of the side view and the solid
PPD = (LX1 - LX0) / (LARGE - SMALL)
GROUND = 304.0
BASE, STEP = 26.0, 17.0
PY0, PY1 = 46.0, 150.0          # the view from above: the Big Bang at the top, today at the bottom, nearest the front view
TREADS = 5

NAMES = ["Fields", "Matter", "Molecules", "Life", "Brains"]
SPAN = [(SMALL, LARGE), (-15.0, 24.0), (-10.0, 18.0), (-7.0, 8.6), (-4.0, 2.7)]
# the date each level begins, as in study G; the Big Bang is tread 0 and today is tread 5
DATES = [0.0, 180.0, 3.8e5 * sd.YEAR, sd.NOW - 3.8e9 * sd.YEAR, sd.NOW - 6e8 * sd.YEAR, sd.NOW]
TOPS = [GROUND - BASE - STEP * k for k in range(5)]
FLOOR = [GROUND] + TOPS[:4]


def XS(s):
    return LX0 + (s - SMALL) * PPD


def XT(i):
    return RX0 + i * (RX1 - RX0) / TREADS


def YT(i):
    return PY0 + i * (PY1 - PY0) / TREADS


def horizon(i):
    """How large a thing can be by tread i: as far as light has had time to cross."""
    if i <= 0:
        return SMALL
    h = math.log10(3 * sd.C * DATES[i])
    return LARGE if h > LARGE - 0.4 else h


def reach(k):
    """The right-hand edge of level k seen from above: its own limit, or the horizon where that is nearer.

    Returns points (size, tread) from today back to the level's first date.
    """
    b = SPAN[k][1]
    pts = []
    for i in range(TREADS, k - 1, -1):
        h0 = horizon(i)
        pts.append((min(b, h0), float(i)))
        if i > k:
            h1 = horizon(i - 1)
            if (h0 - b) * (h1 - b) < 0:
                pts.append((b, i - (h0 - b) / (h0 - h1)))
    out = []
    for q in pts:
        if len(out) >= 2 and abs(out[-1][0] - out[-2][0]) < 1e-6 and abs(q[0] - out[-1][0]) < 1e-6:
            out[-1] = q
        else:
            out.append(q)
    return out


def poly(points, cls):
    return '<path class="%s" d="M%sZ"/>' % (cls, "L".join("%s %s" % (f(x), f(y)) for x, y in points))


def figure():
    o = [svg_open(W, H, "Four small drawings of one stepped solid. From the front it is the chart: five levels, each narrower than the one below. "
                        "From the side it is a staircase that climbs from the Big Bang to today, one step for the date each level begins. "
                        "From above it is a set of nested terraces, with the corner that light has not yet reached cut away. "
                        "The fourth drawing shows the solid itself. The top level, brains, is lit in all four.")]
    o.append('<defs><clipPath id="o-within"><path d="M%sZ"/></clipPath></defs>' % "L".join(
        "%s %s" % (f(x), f(y)) for x, y in [(XS(SMALL), YT(TREADS))] + [(XS(horizon(i)), YT(i)) for i in range(TREADS, -1, -1)]))

    # ---- from above: size across, time up ----
    o.append(name(LX0, 18, "From above", "size and time"))
    within = [(XS(SMALL), YT(TREADS))] + [(XS(horizon(i)), YT(i)) for i in range(TREADS, -1, -1)]
    o.append(poly(within, "wash"))
    o.append('<g clip-path="url(#o-within)">')
    for k in range(1, 5):
        a, b = SPAN[k]
        o.append('<rect class="%s" x="%s" y="%s" width="%s" height="%s"/>' % (
            "lit" if k == 4 else "wash", f(XS(a)), f(YT(k)), f(XS(b) - XS(a)), f(YT(TREADS) - YT(k))))
    o.append("</g>")
    for k in range(1, 5):
        pts = [(XS(SPAN[k][0]), YT(TREADS))] + [(XS(s), YT(i)) for s, i in reach(k)] + [(XS(SPAN[k][0]), YT(k))]
        o.append(poly(pts, "ln hair"))
    o.append(poly(within, "ln"))
    o.append(t(LX1, YT(0) + 5, "beyond the horizon", "it", "end"))
    o.append(t(LX0 - 6, YT(TREADS), "today", "it", "end"))
    o.append(t(LX0 - 6, YT(0) + 7, "the Big", "it", "end") + t(LX0 - 6, YT(0) + 17.5, "Bang", "it", "end"))

    # ---- the solid itself, drawn with its front face square to the eye ----
    o.append(name(RX0, 18, "The solid", "all three"))
    ox, oy, ps = RX0 - 4, 152.0, 1.3
    hb = [0.0, 14.0, 24.0, 34.0, 44.0]
    ht = hb[1:] + [54.0]

    def P(s, back, hgt):
        return ox + (s - SMALL) * ps + back * 7.0, oy - hgt - back * 6.4

    for k in range(5):
        a = SPAN[k][0]
        edge = [(s, TREADS - i) for s, i in reach(k)]              # (size, treads back from today)
        lit = " lit" if k == 4 else ""
        for (s0, b0), (s1, b1) in zip(edge, edge[1:]):
            if (s1 - s0) * ps + (b1 - b0) * 7.0 <= 0.5:    # this face is turned away from the eye
                continue
            o.append(poly([P(s0, b0, hb[k]), P(s1, b1, hb[k]), P(s1, b1, ht[k]), P(s0, b0, ht[k])], "slab deep" + lit))
        o.append(poly([P(a, 0, ht[k])] + [P(s, bk, ht[k]) for s, bk in edge] + [P(a, edge[-1][1], ht[k])], "slab" + lit))
        o.append(poly([P(a, 0, hb[k]), P(SPAN[k][1], 0, hb[k]), P(SPAN[k][1], 0, ht[k]), P(a, 0, ht[k])], "slab near" + lit))

    # ---- from the front: size across, complexity up ----
    o.append(name(LX0, 180, "From the front", "size and complexity"))
    left = [(XS(SPAN[k][0]), FLOOR[k], TOPS[k]) for k in range(5)]
    right = [(XS(SPAN[k][1]), FLOOR[k], TOPS[k]) for k in range(4, -1, -1)]
    pts = []
    for x, y0, y1 in left:
        pts += [(x, y0), (x, y1)]
    for x, y0, y1 in right:
        pts += [(x, y1), (x, y0)]
    o.append(poly(pts, "wash"))
    o.append('<rect class="lit" x="%s" y="%s" width="%s" height="%s"/>' % (f(XS(SPAN[4][0])), f(TOPS[4]), f(XS(SPAN[4][1]) - XS(SPAN[4][0])), f(STEP)))
    for k in range(4):
        o.append('<path class="ln hair faint" d="M%s %sH%s"/>' % (f(XS(SPAN[k + 1][0])), f(TOPS[k]), f(XS(SPAN[k + 1][1]))))
    o.append(poly(pts, "ln"))
    for k in range(5):
        o.append(t(LX0 - 6, (FLOOR[k] + TOPS[k]) / 2 + 3.5, NAMES[k], "cap small", "end"))
    for s, lab, anchor in [(SMALL, power(-35, "m"), None), (0, "1 m", "middle"), (LARGE, power(26, "m"), "end")]:
        o.append('<path class="ln" d="M%s %sv4"/>' % (f(XS(s)), f(GROUND)) + t(XS(s), GROUND + 15, lab, "rm", anchor))

    # ---- from the side: time across, complexity up ----
    o.append(name(RX0, 180, "From the side", "time and complexity"))
    pts = [(XT(0), GROUND)]
    for k in range(5):
        pts += [(XT(k), TOPS[k]), (XT(k + 1) if k < 4 else XT(TREADS), TOPS[k])]
    pts += [(XT(TREADS), GROUND)]
    o.append(poly(pts, "wash"))
    o.append('<rect class="lit" x="%s" y="%s" width="%s" height="%s"/>' % (f(XT(4)), f(TOPS[4]), f(XT(TREADS) - XT(4)), f(STEP)))
    for k in range(4):
        o.append('<path class="ln hair faint" d="M%s %sH%s"/>' % (f(XT(k + 1)), f(TOPS[k]), f(XT(TREADS))))
    o.append(poly(pts, "ln"))
    # the same heights in both views: each level's top runs across to the step where it begins
    for k in range(5):
        o.append('<path class="dots" d="M%s %sH%s"/>' % (f(XS(SPAN[k][1]) + 3), f(TOPS[k]), f(XT(k) - 3)))
    o.append(t(RX0, GROUND + 15, "the Big Bang", "it") + t(RX1, GROUND + 15, "today", "it", "end"))
    o.append("</svg>")
    return {"svg": "".join(o)}
