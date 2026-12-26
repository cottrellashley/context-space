"""The drawing hand: curves, the mountain, text and discs, shared by the drawing and the earlier studies.

Everything here returns SVG text. Colour comes from the page: a group carries one of the classes
k-mat, k-mind, k-math, which set `color`, and marks inside it use currentColor.
"""
import math

SMALL, LARGE = -35.0, 26.6


def f(v):
    s = "%.1f" % v
    if "." in s:
        s = s.rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


# ---- rough widths, for placing names and cutting lines away from them ----
PER = {"cap": 7.5, "it": 4.75, "rm": 5.2, "nm": 5.6, "tiny": 4.3}


def tw(s, kind):
    plain = s.replace("&amp;", "&")
    return len(plain) * PER[kind]


def t(x, y, s, cls, anchor=None, **kw):
    a = ' text-anchor="%s"' % anchor if anchor else ""
    extra = "".join(' %s="%s"' % (k.replace("_", "-"), v) for k, v in kw.items())
    return '<text x="%s" y="%s"%s class="%s"%s>%s</text>' % (f(x), f(y), a, cls, extra, s)


def name(x, y, cap, gloss=None, anchor=None, gap=12, cls=""):
    """A name in small capitals with an italic gloss under it, the way the atlas sets them."""
    out = t(x, y, esc(cap), ("cap " + cls).strip(), anchor)
    if gloss:
        out += t(x, y + gap, esc(gloss), ("it " + cls).strip(), anchor)
    return out


def power(n, unit=""):
    """10 to a power, with a real superscript."""
    sign = "\u2212" if n < 0 else ""
    u = (" " + unit) if unit else ""
    return '10<tspan dy="-4" class="sup">%s%d</tspan><tspan dy="4">%s</tspan>' % (sign, abs(n), u)


# ---- monotone cubic through knots (flat where the knots are flat) ----
def tangents(xs, ys):
    n = len(xs)
    h = [xs[i + 1] - xs[i] for i in range(n - 1)]
    d = [(ys[i + 1] - ys[i]) / h[i] for i in range(n - 1)]
    m = [0.0] * n
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, n - 1):
        if d[i - 1] * d[i] <= 0:
            m[i] = 0.0
        else:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    return m


def curve(xs, ys, move=True):
    m = tangents(xs, ys)
    d = "M%s %s" % (f(xs[0]), f(ys[0])) if move else ""
    for i in range(len(xs) - 1):
        h = xs[i + 1] - xs[i]
        d += "C%s %s %s %s %s %s" % (
            f(xs[i] + h / 3), f(ys[i] + m[i] * h / 3),
            f(xs[i + 1] - h / 3), f(ys[i + 1] - m[i + 1] * h / 3),
            f(xs[i + 1]), f(ys[i + 1]))
    return d


def evaluator(xs, ys):
    m = tangents(xs, ys)

    def at(x):
        if x <= xs[0]:
            return ys[0]
        if x >= xs[-1]:
            return ys[-1]
        i = 0
        while xs[i + 1] < x:
            i += 1
        h = xs[i + 1] - xs[i]
        u = (x - xs[i]) / h
        h00, h10 = 2 * u ** 3 - 3 * u ** 2 + 1, u ** 3 - 2 * u ** 2 + u
        h01, h11 = -2 * u ** 3 + 3 * u ** 2, u ** 3 - u ** 2
        return h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1]
    return at


class Mountain:
    """A mountain given by knots along its skyline, standing on a ground line."""

    def __init__(self, knots, ground):
        self.xs = [k[0] for k in knots]
        self.ys = [k[1] for k in knots]
        self.ground = ground
        self.top = evaluator(self.xs, self.ys)

    def skyline(self):
        return curve(self.xs, self.ys)

    def outline(self):
        return "%sV%sH%sZ" % (self.skyline(), f(self.ground), f(self.xs[0]))

    def stream(self, lam, x0=None, x1=None, step=7.0):
        """A line that keeps a fixed share of the height all the way across."""
        x0 = self.xs[0] if x0 is None else x0
        x1 = self.xs[-1] if x1 is None else x1
        n = max(2, int((x1 - x0) / step))
        px = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
        py = [self.ground - lam * (self.ground - self.top(x)) for x in px]
        return curve(px, py), list(zip(px, py))

    def edge_at(self, y, side="l"):
        """x where the skyline passes height y, searching from one side."""
        lo, hi = self.xs[0], self.xs[-1]
        n = 600
        rng = range(n + 1) if side == "l" else range(n, -1, -1)
        for i in rng:
            x = lo + (hi - lo) * i / n
            if self.top(x) <= y:
                return x
        return lo if side == "l" else hi


def head(x, y, ang, size=3.4):
    """A small open arrowhead at (x, y) pointing along ang (radians)."""
    a1, a2 = ang + math.radians(152), ang - math.radians(152)
    return "M%s %sL%s %sL%s %s" % (
        f(x + size * math.cos(a1)), f(y + size * math.sin(a1)), f(x), f(y),
        f(x + size * math.cos(a2)), f(y + size * math.sin(a2)))


def heads_on(points, at=(0.3, 0.7), size=3.2):
    out = []
    for share in at:
        i = max(1, min(len(points) - 2, int(share * (len(points) - 1))))
        (x0, y0), (x1, y1) = points[i - 1], points[i + 1]
        out.append(head(points[i][0], points[i][1], math.atan2(y1 - y0, x1 - x0), size))
    return " ".join(out)


class Keep:
    """Boxes that lines must stay out of. Becomes an SVG mask."""

    def __init__(self, ident, w, h):
        self.id, self.w, self.h, self.boxes = ident, w, h, []

    def box(self, x, y, w, h, pad=2.5):
        self.boxes.append((x - pad, y - pad, w + 2 * pad, h + 2 * pad))

    def text(self, x, y, s, kind, anchor=None, size=11.0):
        w = tw(s, kind)
        x0 = x - w if anchor == "end" else (x - w / 2 if anchor == "middle" else x)
        self.box(x0, y - size * 0.78, w, size * 1.05)

    def disc(self, x, y, r):
        self.box(x - r, y - r, 2 * r, 2 * r, 2)

    def svg(self):
        b = "".join('<rect x="%s" y="%s" width="%s" height="%s" rx="2" fill="#000"/>' % tuple(f(v) for v in q) for q in self.boxes)
        return '<mask id="%s" maskUnits="userSpaceOnUse" x="0" y="0" width="%s" height="%s"><rect width="%s" height="%s" fill="#fff"/>%s</mask>' % (
            self.id, f(self.w), f(self.h), f(self.w), f(self.h), b)

    def ref(self):
        return ' mask="url(#%s)"' % self.id


def disc(x, y, r=9.5, numeral=None, planned=False, cls=""):
    """A plate: a paper-filled disc with its numeral, dashed while it is still to come."""
    c = '<circle cx="%s" cy="%s" r="%s" class="disc%s %s"/>' % (f(x), f(y), f(r), " planned" if planned else "", cls)
    if numeral:
        c += t(x, y + 3.3, numeral, "num", "middle")
    return c


def net(b0, b1, yb, t0, t1, yt, threads=7, arcs=5, reach=0.86, deep=0.2, shallow=0.82):
    """The mesh between a summit and the edge of the world above it.

    Threads rise from the summit and stop short of the edge. Arcs hang from the edge and stop short
    of the summit. Returns (thread path, arc path, point function).
    """
    def pt(u, s):
        x0, x1 = b0 + (b1 - b0) * u, t0 + (t1 - t0) * u
        return x0 + s * (x1 - x0), yb - s * (yb - yt)

    th = []
    for i in range(threads):
        u = i / (threads - 1)
        (xa, ya), (xb, yb2) = pt(u, 0), pt(u, reach)
        th.append("M%s %sL%s %s" % (f(xa), f(ya), f(xb), f(yb2)))
    ar = []
    for k in range(arcs):
        s = deep + (shallow - deep) * k / (arcs - 1)
        xm, ym = pt(0.5, s)
        ar.append("M%s %sQ%s %s %s %s" % (f(t0), f(yt), f(2 * xm - (t0 + t1) / 2), f(2 * ym - yt), f(t1), f(yt)))
    return " ".join(th), " ".join(ar), pt


def svg_open(w, h, label, cls="pl"):
    return '<svg class="%s" viewBox="0 0 %s %s" role="img" aria-label="%s">' % (cls, f(w), f(h), esc(label).replace('"', "&quot;"))


def door(x, y, s=1.0):
    """A door: a place where the theories are set out and none is chosen."""
    a, b = 3.6 * s, 4.6 * s
    return '<path class="door" d="M%s %sV%sa%s %s 0 0 1 %s 0V%sZ"/><path class="ln" d="M%s %sH%s"/>' % (
        f(x - a), f(y + b), f(y - 1 * s), f(a), f(a), f(2 * a), f(y + b), f(x - a - 2.2 * s), f(y + b), f(x + a + 2.2 * s))
