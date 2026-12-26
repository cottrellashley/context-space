"""Study C. Go in.

One world fills the plate. The window above its summit holds the next world, drawn the same way and
smaller, which holds the next. Three steps return to the start, so the nesting can be walked forever.
"""
import json

from hand import Mountain, f, heads_on, name, net, svg_open, t

W, H = 360, 440
SIG = 0.45
WX, WY = 180.0, 14.0
WW, WH = W * SIG, H * SIG
GROUND = 424.0
T = [376.0, 347.0, 318.0, 289.0, 260.0]
KNOTS = [(10, 0), (150, 0), (190, 1), (215, 2), (238, 3), (256, 4), (282, 4), (291, 3), (311, 3), (321, 2), (337, 1), (347, 0), (350, 0)]
WORLDS = [
    {"k": "k-mat", "name": "Physical world", "gloss": "what is there", "mesh": "culture",
     "levels": ["Fields and particles", "Matter", "Molecules", "Life", "Brains"]},
    {"k": "k-mind", "name": "Mind", "gloss": "what is felt", "mesh": "proof",
     "levels": ["Sensation", "Feeling", "Memory", "Language", "Reason"]},
    {"k": "k-math", "name": "Mathematics", "gloss": "what must be so", "mesh": "the laws",
     "levels": ["Logic", "Sets", "Spaces", "Manifolds", "Bundles"]},
]
DEPTH = 10


def cell(i, depth):
    w = WORLDS[i % 3]
    mt = Mountain([(x, T[k]) for x, k in KNOTS], GROUND)
    o = ['<g class="%s">' % w["k"]]
    o.append('<path class="cwash" d="%s"/>' % mt.outline())
    sd, hd = [], []
    for j, lam in enumerate([0.14, 0.32, 0.5, 0.66, 0.8, 0.92]):
        d, pts = mt.stream(lam, 11, 349, 9)
        sd.append(d)
        if depth < 2:
            hd.append(heads_on(pts, (0.3 + 0.04 * (j % 3),), 3.0))
    o.append('<path class="cstream" d="%s%s"/>' % ("".join(sd), " ".join(hd)))
    o.append('<path class="ln" d="%sV%sH10Z"/>' % (mt.skyline(), f(GROUND)))
    # names: the base inside, the rest against the slope
    if depth < 5:
        o.append(t(18, 404, w["levels"][0], "cap kt"))
        for k in range(1, 5):
            ym = (T[k] + T[k - 1]) / 2
            o.append(t(mt.edge_at(ym) - 8, ym + 3.5, w["levels"][k], "cap kt", "end"))
        o.append(name(14, 32, w["name"], w["gloss"], None, 12, "kt"))
    # the mesh between this summit and the window above it
    th, ar, pt = net(256, 282, T[4], WX + 6, WX + WW - 6, WY + WH, threads=6, arcs=4)
    nxt = WORLDS[(i + 1) % 3]
    o.append('<path class="ln hair" d="%s"/><g class="%s"><path class="ln hair" d="%s"/></g>' % (th, nxt["k"], ar))
    if depth < 5:
        o.append(t(pt(0, 0.45)[0] - 8, T[4] - 0.45 * (T[4] - WY - WH) + 3, w["mesh"], "it", "end"))
    o.append("</g>")
    # the window, and the next world inside it
    o.append('<g class="%s"><rect class="window" x="%s" y="%s" width="%s" height="%s" rx="5"/></g>' % (nxt["k"], f(WX), f(WY), f(WW), f(WH)))
    if depth + 1 < DEPTH:
        o.append('<g transform="translate(%s %s) scale(%s)">%s</g>' % (f(WX), f(WY), SIG, cell(i + 1, depth + 1)))
    return "".join(o)


def figure():
    words = [
        "You are in <b>the physical world</b>. The window over its summit is mind.",
        "You are in <b>mind</b>. The window over its summit is mathematics.",
        "You are in <b>mathematics</b>. The window over its summit is the physical world.",
    ]
    cx, cy = WX / (1 - SIG), WY / (1 - SIG)
    svg = [svg_open(W, H, "A mountain with a window over its summit. Inside the window is a smaller mountain with its own window, and so on without end. The mountains are the physical world, mind and mathematics, in turn.", "pl goin")]
    svg.append('<rect class="paperbox" width="%d" height="%d"/>' % (W, H))
    root_frame = '<g class="k-mat"><rect class="window" x="0" y="0" width="%d" height="%d" rx="%s" style="stroke-width:%s"/></g>' % (W, H, f(5 / SIG), f(1.3 / SIG))
    svg.append("<g id=\"c-zoom\" data-s=\"%s\" data-cx=\"%s\" data-cy=\"%s\" data-words='%s'>%s</g>" % (
        SIG, round(cx, 4), round(cy, 4), json.dumps(words).replace("'", "&#39;"), root_frame + cell(0, 0)))
    svg.append("</svg>")
    after = ('<div class="row"><button class="act" id="c-go" type="button">Go in</button>'
             '<p class="where" id="c-where" aria-live="polite"></p></div>')
    return {"svg": "".join(svg), "after": after}
