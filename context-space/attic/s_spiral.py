"""Study L. A spiral, not a ring.

One reading of the loop. The world that holds mind is the world itself. The world that lies inside
mathematics is the world as described. Then the loop does not close: it winds inward through
descriptions of descriptions, and only its first turn is not a description.
"""
import math

from hand import f, svg_open, t

W, H = 360, 266
CX, CY, R0, K = 116.0, 138.0, 114.0, 0.46
START = math.radians(-150)
KEY = [
    ("the world itself", "on no map", None),
    ("mind", None, "mind"),
    ("mathematics", None, "math"),
    ("the world, described", "this chart", "mat"),
    ("mind, described", "psychology", "mind"),
    ("mathematics, described", "logic", "math"),
]


def r_at(theta):
    return R0 * K ** (theta / (2 * math.pi))


def pt(theta, inner=False):
    r = r_at(theta) * (K if inner else 1.0)
    a = START + theta
    return CX + r * math.cos(a), CY + r * math.sin(a)


def segment(i, n=16):
    a0, a1 = i * 2 * math.pi / 3, (i + 1) * 2 * math.pi / 3
    outer = [pt(a0 + (a1 - a0) * j / n) for j in range(n + 1)]
    inner = [pt(a0 + (a1 - a0) * j / n, True) for j in range(n, -1, -1)]
    return outer, inner


def path(points, close=False):
    return "M" + "L".join("%s %s" % (f(x), f(y)) for x, y in points) + ("Z" if close else "")


def figure():
    o = [svg_open(W, H, "A spiral band that winds inward in numbered turns. The first, outermost turn is left empty: the world itself, on no map. "
                        "Then come mind, mathematics, the world as described, mind as described and mathematics as described, each inside a small part of the one before, without end.")]
    tints = ["mat", "mind", "math"]
    for i in range(1, 13):
        outer, inner = segment(i)
        o.append('<path class="face thin f-%s" d="%s"/>' % (tints[i % 3], path(outer + inner, True)))
    # the first turn: the world itself, which no line can enclose
    outer, inner = segment(0)
    o.append('<path class="dots strong" d="%s"/>' % path(outer))
    o.append('<path class="ln hair" d="%s"/>' % path([outer[-1], inner[0]]))
    for i in range(6):
        mid = (i + 0.5) * 2 * math.pi / 3
        (xa, ya), (xb, yb) = pt(mid), pt(mid, True)
        o.append(t((xa + xb) / 2, (ya + yb) / 2 + 3.4, str(i + 1), "num", "middle"))
    # the key: the turns in order
    kx, ky = 222.0, 44.0
    for i, (label, gloss, tint) in enumerate(KEY):
        y = ky + i * 32
        cls = ("face thin f-%s" % tint) if tint else "disc empty"
        o.append('<circle class="%s" cx="%s" cy="%s" r="7.5"/>' % (cls, f(kx), f(y)) + t(kx, y + 3.4, str(i + 1), "num", "middle"))
        o.append(t(kx + 13, y + (0 if gloss else 3.5), label, "rm"))
        if gloss:
            o.append(t(kx + 13, y + 11.5, gloss, "it"))
    o.append(t(kx + 13, ky + 6 * 32 + 1, "and so on, inward", "it"))
    o.append("</svg>")
    return {"svg": "".join(o)}
