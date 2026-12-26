"""Study I. The upright through a thing.

Pick a thing on the chart and draw the upright line through it. Under the ground the line passes
the frameworks that apply to the thing. Up the mountain it passes one account for every level the
thing is organised at, and for a brain it carries on into mind. The examples are the ones in the
architecture document: an electron, an atomic clock, a brain.
"""
from hand import SMALL, LARGE, Mountain, esc, f, name, svg_open, t

W, H = 360, 452
AX, XR = 24.0, 342.0
PPD = (XR - AX) / (LARGE - SMALL)
GROUND, FRAME = 338.0, 426.0
T = [290.0, 264.0, 238.0, 212.0, 186.0]
MIND = (38.0, 12.0, 308.0, 80.0)
KNOTS = [(-35, 0), (-15, 0), (-10, 1), (-7, 2), (-4, 3), (-1.8, 4), (1.5, 4), (2.7, 3), (7.2, 3), (8.6, 2), (18, 1), (24, 0), (26.6, 0)]
LEVELS = ["Fields", "Matter", "Molecules", "Life", "Brains"]
MID = [(GROUND + T[0]) / 2] + [(T[k] + T[k - 1]) / 2 for k in range(1, 5)]

THINGS = [
    {"id": "electron", "label": "an electron", "s": -15, "here": MID[0],
     "beads": [(356, "classical electrodynamics"), (374, "quantum mechanics"), (392, "relativistic quantum mechanics"), (410, "quantum electrodynamics")]},
    {"id": "clock", "label": "an atomic clock", "s": -1.6, "here": MID[1],
     "beads": [(360, "quantum mechanics"), (382, "special relativity"), (404, "general relativity")]},
    {"id": "brain", "label": "a brain", "s": -0.8, "here": MID[4],
     "beads": [(MID[0], "elementary particles"), (MID[1], "atomic physics"), (MID[2], "molecular chemistry"), (MID[3], "cellular biology"),
               (MID[4], "neural networks"), (70, "cognition"), (51, "consciousness"), (32, "psychology")]},
]


def X(s):
    return AX + (s - SMALL) * PPD


def figure():
    mt = Mountain([(X(s), T[k]) for s, k in KNOTS], GROUND)
    o = ['<svg class="pl" viewBox="0 0 %d %d" role="img" data-show="brain" aria-label="%s">' % (
        W, H, "The chart, drawn faintly, with an upright line through one chosen thing. For a brain the line runs from the base of the mountain to mind and passes "
        "elementary particles, atomic physics, molecular chemistry, cellular biology, neural networks, cognition, consciousness and psychology. "
        "For an atomic clock it runs under the ground through quantum mechanics, special relativity and general relativity. "
        "For an electron it runs under the ground through classical electrodynamics, quantum mechanics, relativistic quantum mechanics and quantum electrodynamics.")]
    # the backdrop: mind, the mountain, the frameworks under it
    o.append('<g class="k-mind"><rect class="region" x="%s" y="%s" width="%s" height="%s" rx="9"/>%s</g>' % (
        tuple(f(v) for v in MIND) + (name(MIND[0] + 12, MIND[1] + 17, "Mind", None, None, 11.5, "kt"),)))
    o.append('<path class="wash" d="%s"/><path class="ln hair faint" d="%s"/>' % (mt.outline(), mt.skyline() + "V%s" % f(GROUND)))
    for k in range(1, 5):
        o.append(t(mt.edge_at(MID[k] + 4) - 8, MID[k] + 3.5, LEVELS[k], "cap soft", "end"))
    o.append(t(AX + 8, MID[0] + 3.5, LEVELS[0], "cap soft"))
    rows = "".join("M%s %sH%s" % (f(AX + 96), f(y), f(XR)) for y in range(350, 420, 12))
    ups = "".join("M%s %sV%s" % (f(x), f(FRAME), f(GROUND)) for x in [AX + 101 + i * 13.3 for i in range(17)])
    o.append('<g class="under"><path class="stream" d="%s"/><g class="k-math"><path class="ln hair" d="%s"/></g></g>' % (rows, ups))
    o.append(t(AX + 8, 356, "Frameworks", "cap soft"))
    o.append('<path class="ln" d="M%s %sH%s"/>' % (f(AX), f(GROUND), f(XR)))
    o.append('<g class="k-math"><path class="ln frame" d="M%s %sV%sH%s"/></g>' % (f(AX), f(MIND[1] + MIND[3] + 8), f(FRAME), f(W - 8)))
    # one upright for each thing; the page shows the chosen one
    for th in THINGS:
        x = X(th["s"])
        ys = [y for y, _ in th["beads"]] + [th["here"]]
        g = ['<g data-thing="%s">' % th["id"]]
        g.append('<path class="ln upright" d="M%s %sV%s"/>' % (f(x), f(min(ys)), f(max(ys))))
        g.append('<circle class="here" cx="%s" cy="%s" r="5.2"/>' % (f(x), f(th["here"])))
        for y, label in th["beads"]:
            g.append('<circle class="dot" cx="%s" cy="%s" r="2.6"/>' % (f(x), f(y)))
            g.append(t(x + 9, y + 3.5, esc(label), "rm halo"))
        if all(abs(y - th["here"]) > 1 for y, _ in th["beads"]):
            g.append(t(x + 10, th["here"] + 3.5, esc(th["label"]), "it2 halo"))
        g.append("</g>")
        o.append("".join(g))
    o.append("</svg>")
    picks = "".join('<button class="act pick" type="button" data-pick="%s" aria-pressed="%s">%s</button>' % (
        th["id"], "true" if th["id"] == "brain" else "false", th["label"]) for th in THINGS)
    return {"before": '<div class="row picks" id="i-picks" role="group" aria-label="Choose a thing">%s</div>' % picks, "svg": "".join(o)}
