"""Study M. The higher, the less settled.

Every level is drawn at its own tempo: still under the base, restless at the top. The lines are
plain data (a base height for every point) so the page can let each level move at its own pace.
"""
import json

from hand import SMALL, LARGE, Mountain, f, name, svg_open

W, H = 360, 378
AX, XR = 24.0, 342.0
PPD = (XR - AX) / (LARGE - SMALL)
GROUND = 334.0
T = [286.0, 260.0, 234.0, 208.0, 182.0]
TOP = 96.0      # how high the unsettled part above the summit reaches
KNOTS = [(-35, 0), (-15, 0), (-10, 1), (-7, 2), (-4, 3), (-1.8, 4), (1.5, 4), (2.7, 3), (7.2, 3), (8.6, 2), (18, 1), (24, 0), (26.6, 0)]
LEVELS = ["Fields", "Matter", "Molecules", "Life", "Brains", "Culture"]
TEMPO = ["nothing new, as far as measured", "over billions of years", "over hundreds of millions", "over millions of years", "within a life", "something new within a year"]


def X(s):
    return AX + (s - SMALL) * PPD


def figure():
    mt = Mountain([(X(s), T[k]) for s, k in KNOTS], GROUND)
    o = [svg_open(W, H, "The mountain of the chart drawn in flowing lines. The lines are straight and still in the base and grow more and more restless toward the summit, "
                        "and above the summit they flicker like a flame. Beside each level is how often something new appears in it: never, as far as measured, in the laws; "
                        "over billions of years for the elements; over millions for species; within a life for what an animal learns; within a year for ideas.")]
    o.append('<path class="wash" d="%s"/>' % mt.outline())
    lines = []
    for lam in (0.12, 0.27, 0.42, 0.56, 0.69, 0.8, 0.9, 0.97):
        pts = mt.stream(lam, AX + 2, XR - 2, 3.2)[1]
        lines.append([[round(x, 1), round(y, 1)] for x, y in pts])
    # above the summit: threads that rise and fan out, the least settled of all
    b0, b1 = X(-1.8), X(1.5)
    plume = []
    for i in range(6):
        u = i / 5.0
        x0, x1 = b0 + (b1 - b0) * u, 150 + 130 * u
        plume.append([[round(x0 + (x1 - x0) * s / 28.0, 1), round(T[4] - (T[4] - TOP) * s / 28.0, 1)] for s in range(29)])
    o.append('<g class="tempo" data-ground="%s" data-top="%s" data-base="%s" data-lines=\'%s\' data-plume=\'%s\'><path class="stream strong" d=""/><path class="stream strong plume" d=""/></g>' % (
        f(GROUND), f(TOP), f(T[0]), json.dumps(lines, separators=(",", ":")), json.dumps(plume, separators=(",", ":"))))
    o.append('<path class="ln hair faint" d="%s"/>' % (mt.skyline() + "V%s" % f(GROUND)))
    o.append('<path class="ln" d="M%s %sH%s"/>' % (f(AX), f(GROUND), f(XR)))
    # each level is named on the open side of the mountain, with how often something new appears in it set under the name
    for k in range(1, 5):
        xr = mt.edge_at(T[k] + 24) - 7
        o.append(name(xr, T[k] + 10.5, LEVELS[k], TEMPO[k], "end", 10.5))
    o.append(name(144, (T[4] + TOP) / 2 - 8, LEVELS[5], TEMPO[5], "end", 10.5))
    o.append(name(AX, GROUND + 15, LEVELS[0], TEMPO[0], None, 10.5))
    o.append("</svg>")
    after = ('<div class="row"><button class="act" id="m-run" type="button" aria-pressed="false">Let it run</button>'
             '<p class="where">Each level moves at its own pace. The base does not move.</p></div>')
    return {"svg": "".join(o), "after": after}
