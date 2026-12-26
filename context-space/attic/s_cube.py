"""Study F. The laws have a shape of their own.

The cube of physical theories. Three constants, one to an axis: c for fast things, the reduced Planck
constant for small ones, G for heavy ones. Each corner is a framework, and running an edge backward is
a limit. This is how the framework plates connect to each other, whatever they reach on the mountain.
"""
from hand import disc, esc, f, svg_open, t

W, H = 360, 304
O = (64.0, 254.0)
EX, EY, EZ = (150.0, 0.0), (0.0, -150.0), (96.0, -58.0)
HBAR = "\u0127"


def v(a, b, c):
    return (O[0] + a * EX[0] + b * EY[0] + c * EZ[0], O[1] + a * EX[1] + b * EY[1] + c * EZ[1])


def seg(p, q):
    return "M%s %sL%s %s" % (f(p[0]), f(p[1]), f(q[0]), f(q[1]))


def figure():
    o = [svg_open(W, H, "A cube. Its three edges from the front lower left corner are the Planck constant for small things, G for heavy things and c for fast things. The corners are classical mechanics, quantum mechanics, Newton's gravity, special relativity, field theory, general relativity, quantum mechanics in gravity, and one corner that is still empty: quantum gravity.")]
    V = {k: v(*k) for k in [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]}
    solid = [((0, 0, 0), (1, 0, 0)), ((0, 0, 0), (0, 1, 0)), ((1, 0, 0), (1, 1, 0)), ((0, 1, 0), (1, 1, 0)),
             ((1, 0, 0), (1, 0, 1)), ((0, 1, 0), (0, 1, 1)), ((1, 1, 0), (1, 1, 1)), ((1, 0, 1), (1, 1, 1)), ((0, 1, 1), (1, 1, 1))]
    hidden = [((0, 0, 0), (0, 0, 1)), ((0, 0, 1), (1, 0, 1)), ((0, 0, 1), (0, 1, 1))]
    o.append('<path class="ln" d="%s"/>' % "".join(seg(V[a], V[b]) for a, b in solid))
    o.append('<path class="ln hair back" d="%s"/>' % "".join(seg(V[a], V[b]) for a, b in hidden))

    # the three constants, each on its own edge from the corner where none is switched on
    o.append('<g class="k-math">%s%s%s</g>' % (
        t(V[(0, 0, 0)][0] + 62, V[(0, 0, 0)][1] - 7, "<tspan class=\"sym\">%s</tspan>  small things" % HBAR, "it kt"),
        t(V[(0, 0, 0)][0] + 7, V[(0, 0, 0)][1] - 86, "<tspan class=\"sym\">G</tspan>  heavy things", "it kt"),
        t(V[(1, 0, 0)][0] + 56, V[(1, 0, 0)][1] - 12, "<tspan class=\"sym\">c</tspan>  fast things", "it kt")))

    def corner(k, label, kind, pos, numeral=None, cls="rm"):
        x, y = V[k]
        if kind == "plate":
            o.append(disc(x, y, 9.5, numeral))
            r = 9.5
        elif kind == "planned":
            o.append(disc(x, y, 6.5, None, True))
            r = 6.5
        elif kind == "empty":
            o.append('<circle class="disc empty" cx="%s" cy="%s" r="8"/>' % (f(x), f(y)) + t(x, y + 3.4, "?", "num", "middle"))
            r = 8
        else:
            o.append('<circle class="dot" cx="%s" cy="%s" r="2.2"/>' % (f(x), f(y)))
            r = 2.2
        dx, dy, anchor = pos
        o.append(t(x + dx, y + dy, esc(label), cls, anchor))

    corner((0, 0, 0), "Classical mechanics", "planned", (-28, 22, None))
    corner((1, 0, 0), "Quantum mechanics", "planned", (0, 22, "middle"))
    corner((0, 1, 0), "Newton's gravity", "dot", (8, 15, None), cls="it")
    corner((1, 1, 0), "quantum", "dot", (9, 17, None), cls="it")
    o.append(t(V[(1, 1, 0)][0] + 9, V[(1, 1, 0)][1] + 28, "mechanics", "it") + t(V[(1, 1, 0)][0] + 9, V[(1, 1, 0)][1] + 39, "in gravity", "it"))
    corner((0, 0, 1), "Special relativity", "planned", (-11, 4, "end"))
    corner((1, 0, 1), "Field theory", "plate", (0, 24, "middle"), "I")
    corner((0, 1, 1), "General relativity", "planned", (0, -12, "middle"))
    corner((1, 1, 1), "quantum gravity", "empty", (0, -14, "middle"), cls="it")
    o.append("</svg>")
    return {"svg": "".join(o)}
