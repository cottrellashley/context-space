"""Study J. The summit looks back.

The one who draws the chart stands on it, at the summit. A small window around our own size is met
directly. Every other place is reached along a line of sight that passes through an instrument, and
the smallest sizes through mathematics alone.
"""
import math

from hand import SMALL, LARGE, Mountain, f, name, power, svg_open, t

W, H = 360, 318
AX, XR = 24.0, 342.0
PPD = (XR - AX) / (LARGE - SMALL)
GROUND = 280.0
T = [232.0, 206.0, 180.0, 154.0, 128.0]
KNOTS = [(-35, 0), (-15, 0), (-10, 1), (-7, 2), (-4, 3), (-1.8, 4), (1.5, 4), (2.7, 3), (7.2, 3), (8.6, 2), (18, 1), (24, 0), (26.6, 0)]


def X(s):
    return AX + (s - SMALL) * PPD


def lens(x, y, ang):
    """A small lens set across a line of sight."""
    d = math.degrees(ang) + 90
    return '<ellipse class="lens" cx="%s" cy="%s" rx="5.4" ry="2" transform="rotate(%s %s %s)"/>' % (f(x), f(y), f(d), f(x), f(y))


def figure():
    mt = Mountain([(X(s), T[k]) for s, k in KNOTS], GROUND)
    o = [svg_open(W, H, "The chart, drawn faintly. A ring at the summit marks the one who draws it. A small lit window around the summit is what is met directly, "
                        "from a hair's width to a mountain. Lines of sight run from the summit to an atom through an electron microscope, to the inside of a proton "
                        "through a collider, and to a galaxy through a telescope. No line reaches the smallest sizes, which are known by mathematics alone.")]
    eye = (X(-0.2), T[4] + 11)
    o.append('<defs><clipPath id="j-mt"><path d="%s"/></clipPath></defs>' % mt.outline())
    o.append('<path class="wash" d="%s"/>' % mt.outline())
    # what is met without help: a hair's width (a tenth of a millimetre) to a mountain (ten kilometres)
    o.append('<g clip-path="url(#j-mt)"><rect class="lit" x="%s" y="%s" width="%s" height="%s"/></g>' % (f(X(-4)), f(T[4] - 4), f(X(4) - X(-4)), f(T[0] - T[4] + 4)))
    o.append('<path class="ln hair faint" d="%s"/>' % (mt.skyline() + "V%s" % f(GROUND)))
    o.append('<path class="ln" d="M%s %sV%sH%s"/>' % (f(AX), f(T[4] - 70), f(GROUND), f(XR + 8)))

    def sight(tx, ty, share):
        ang = math.atan2(ty - eye[1], tx - eye[0])
        o.append('<path class="ln hair" d="M%s %sL%s %s"/>' % (f(eye[0]), f(eye[1]), f(tx), f(ty)))
        o.append('<circle class="dot" cx="%s" cy="%s" r="2.2"/>' % (f(tx), f(ty)))
        o.append(lens(eye[0] + share * (tx - eye[0]), eye[1] + share * (ty - eye[1]), ang))

    atom, proton, galaxy, least = (X(-10), 224.0), (X(-18.5), 244.0), (X(21), 226.0), (X(-31), 268.0)
    sight(atom[0], atom[1], 0.52)
    sight(proton[0], proton[1], 0.6)
    sight(galaxy[0], galaxy[1], 0.5)
    o.append(t(atom[0] - 13, atom[1] + 15.5, "an atom", "rm") + t(atom[0] - 13, atom[1] + 26, "by electron microscope", "it"))
    o.append(t(proton[0] - 7, proton[1] + 3.5, "inside a proton", "rm", "end") + t(proton[0] - 7, proton[1] + 14, "by collider", "it", "end"))
    o.append(t(XR, galaxy[1] + 16.5, "a galaxy", "rm", "end") + t(XR, galaxy[1] + 27, "by telescope", "it", "end"))
    # no line of sight reaches the smallest sizes at all
    o.append('<circle class="disc empty" cx="%s" cy="%s" r="3.4"/>' % (f(least[0]), f(least[1])))
    o.append(t(least[0] + 8, least[1] + 3.5, "smaller still: by mathematics alone", "rm"))
    o.append('<circle class="here" cx="%s" cy="%s" r="5.2"/><circle class="dot" cx="%s" cy="%s" r="1.8"/>' % (f(eye[0]), f(eye[1]), f(eye[0]), f(eye[1])))
    o.append(name(eye[0], T[4] - 38, "Met directly", None, "middle"))
    o.append(t(eye[0], T[4] - 26, "a hair's width to a mountain", "it", "middle"))
    o.append('<path class="ln hair" d="M%s %sV%s"/>' % (f(eye[0]), f(T[4] - 20), f(T[4] - 6)))
    for s, lab, anchor in [(-35, power(-35, "m"), None), (0, "1 m", "middle"), (26, power(26, "m"), "end")]:
        x = X(s) if s != 26 else X(LARGE)
        o.append('<path class="ln" d="M%s %sv4"/>' % (f(x), f(GROUND)) + t(x, GROUND + 15, lab, "rm", anchor))
    o.append("</svg>")
    return {"svg": "".join(o)}
