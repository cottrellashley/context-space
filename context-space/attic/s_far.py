"""Study N. Far is long ago.

Seen from the summit, distance and age are one direction: every thing in the sky is seen where its
light set out. The shells are drawn around the one who looks, spaced by powers of ten, out to the
first light, which is as far back as anything can be seen.
"""
import math

from hand import f, svg_open, t

W, H = 360, 426
CX, EY = 180.0, 392.0
R0, K = 44.0, 16.0
YEAR = 3.156e7
# (name, how long ago its light set out, in words, in seconds)
SHELLS = [
    ("the Moon", "a second ago", 1.28),
    ("the Sun", "eight minutes ago", 499.0),
    ("the nearest star", "four years ago", 4.24 * YEAR),
    ("the Galaxy's centre", "26,000 years ago", 2.6e4 * YEAR),
    ("the Andromeda galaxy", "2.5 million years ago", 2.5e6 * YEAR),
    ("the first light", "13.8 billion years ago", 1.38e10 * YEAR),
]


def radius(secs):
    return R0 + K * math.log10(secs)


def arc(r, lift=4.0):
    """The dome of radius r around the one who looks, from just above one horizon to just above the other."""
    a = math.radians(lift)
    x0, y0 = CX - r * math.cos(a), EY - r * math.sin(a)
    x1, y1 = CX + r * math.cos(a), EY - r * math.sin(a)
    return "M%s %sA%s %s 0 0 1 %s %s" % (f(x0), f(y0), f(r), f(r), f(x1), f(y1))


def figure():
    o = [svg_open(W, H, "The one who looks stands at the summit, at the bottom of the drawing, under six domes. Each dome is a thing in the sky, drawn where its light set out: "
                        "the Moon a second ago, the Sun eight minutes ago, the nearest star four years ago, the centre of the Galaxy 26,000 years ago, "
                        "the Andromeda galaxy 2.5 million years ago, and the first light 13.8 billion years ago. Beyond the first light nothing is seen.")]
    # the summit under the feet, running off the bottom of the drawing
    hill = "M%s %sC%s %s %s %s %s %sH%sC%s %s %s %s %s %s" % (
        f(CX - 52), f(H), f(CX - 34), f(H), f(CX - 27), f(EY + 8), f(CX - 13), f(EY + 8), f(CX + 13),
        f(CX + 27), f(EY + 8), f(CX + 34), f(H), f(CX + 52), f(H))
    o.append('<path class="wash" d="%sZ"/><path class="ln hair faint" d="%s"/>' % (hill, hill))
    last = len(SHELLS) - 1
    for i, (thing, ago, secs) in enumerate(SHELLS):
        r = radius(secs)
        o.append('<path class="ln %s" d="%s"/>' % ("frame" if i == last else "hair", arc(r)))
        top = EY - r
        o.append(t(CX, top + 13.5, thing, "rm", "middle") + t(CX, top + 24.5, ago, "it", "middle"))
    # behind the first light the sky cannot be seen through
    rl = radius(SHELLS[last][2])
    for k, d in enumerate((6.5, 12.5, 18.5)):
        o.append('<path class="dots strong" d="%s" opacity="%s"/>' % (arc(rl + d), f(0.9 - 0.28 * k)))
    o.append(t(CX, EY - rl - 26, "behind it, the sky cannot be seen through", "it", "middle"))
    o.append('<circle class="here" cx="%s" cy="%s" r="5.2"/><circle class="dot" cx="%s" cy="%s" r="1.8"/>' % (f(CX), f(EY), f(CX), f(EY)))
    o.append(t(CX + 11, EY + 3.5, "today", "it"))
    o.append(t(8, H - 7, "spaced by powers of ten", "it"))
    o.append("</svg>")
    return {"svg": "".join(o)}
