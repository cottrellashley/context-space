"""Study K. Before the names.

Above: what is there, with no outline, no levels and no names. Below: what we say is there. Between
them, the five things about the one describing that put the outline, the levels and the names in.
"""
from hand import SMALL, LARGE, Mountain, disc, f, power, svg_open, t

W, H = 360, 470
AX, XR = 24.0, 342.0
PPD = (XR - AX) / (LARGE - SMALL)
KNOTS = [(-35, 0), (-15, 0), (-10, 1), (-7, 2), (-4, 3), (-1.8, 4), (1.5, 4), (2.7, 3), (7.2, 3), (8.6, 2), (18, 1), (24, 0), (26.6, 0)]
LEVELS = ["Fields", "Matter", "Molecules", "Life", "Brains"]
FILTER = [("a body", "a metre long"), ("a life", "of decades"), ("eyes for", "one octave"), ("a language", "of nouns"), ("mathematics", "")]


def X(s):
    return AX + (s - SMALL) * PPD


def figure():
    o = [svg_open(W, H, "Two drawings of the same mountain, one above the other. The upper one is only flowing lines: no outline, no levels, no names. "
                        "The lower one has an outline, five named levels, axes and two plates, and no flowing lines. Between them is a row of five lenses: "
                        "a body a metre long, a life of decades, eyes for one octave of light, a language of nouns, and mathematics.")]
    # ---- what is there ----
    g1, t1 = 138.0, [112.0, 96.0, 80.0, 64.0, 48.0]
    m1 = Mountain([(X(s), t1[k]) for s, k in KNOTS], g1)
    d = ""
    for lam in (0.1, 0.24, 0.38, 0.52, 0.66, 0.8, 0.93, 1.0):
        d += m1.stream(lam, AX + 3, XR - 3)[0]
    d += "".join("M%s %sH%s" % (f(AX + 3), f(y), f(XR - 3)) for y in (g1, g1 + 7))
    o.append('<path class="stream strong" d="%s"/>' % d)
    o.append(t(AX, 24, "what is there", "it"))
    # ---- the one describing ----
    fy, n = 188.0, len(FILTER)
    xs = [AX + 30 + i * (XR - AX - 60) / (n - 1) for i in range(n)]
    o.append('<path class="dots" d="%s"/>' % "".join("M%s 150V%s M%s %sV272" % (f(x), f(fy - 9), f(x), f(fy + 34)) for x in xs))
    for x, (a, b) in zip(xs, FILTER):
        o.append('<path class="lens" d="M%s %sQ%s %s %s %sQ%s %s %s %sZ"/>' % (f(x - 17), f(fy), f(x), f(fy - 9), f(x + 17), f(fy), f(x), f(fy + 9), f(x - 17), f(fy)))
        o.append(t(x, fy + 21, a, "it2", "middle") + (t(x, fy + 32, b, "it2", "middle") if b else ""))
    # ---- what we say is there ----
    g3, t3 = 420.0, [382.0, 360.0, 338.0, 316.0, 294.0]
    m3 = Mountain([(X(s), t3[k]) for s, k in KNOTS], g3)
    o.append('<defs><clipPath id="k-mt"><path d="%s"/></clipPath></defs>' % m3.outline())
    o.append('<g clip-path="url(#k-mt)"><path class="ln hair" d="%s"/></g>' % "".join("M%s %sH%s" % (f(AX), f(y), f(XR)) for y in t3[:4]))
    o.append('<path class="ln" d="%sV%sH%sZ"/>' % (m3.skyline(), f(g3), f(AX)))
    mids = [(g3 + t3[0]) / 2] + [(t3[k] + t3[k - 1]) / 2 for k in range(1, 5)]
    o.append(t(AX + 8, mids[0] + 3.5, LEVELS[0], "cap"))
    for k in range(1, 5):
        o.append(t(m3.edge_at(mids[k] + 4) - 8, mids[k] + 3.5, LEVELS[k], "cap", "end"))
    o.append(disc(X(-14.6), mids[0], 7.5, "I") + disc(X(12), mids[0], 5.5, None, True) + disc(X(3.5), mids[3], 5.5, None, True))
    o.append('<path class="ln" d="M%s %sV%sH%s"/>' % (f(AX), f(t3[4] - 14), f(g3), f(XR + 8)))
    for s, lab, anchor in [(-35, power(-35, "m"), None), (0, "1 m", "middle"), (26, power(26, "m"), "end")]:
        x = X(s) if s != 26 else X(LARGE)
        o.append('<path class="ln" d="M%s %sv4"/>' % (f(x), f(g3)) + t(x, g3 + 15, lab, "rm", anchor))
    o.append(t(AX + 9, 284, "what we say is there", "it"))
    o.append("</svg>")
    return {"svg": "".join(o)}
