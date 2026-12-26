"""Study A. The chart with a sky: the mountain, the mesh, mind with mathematics in it, and the frame.

Drawn twice from the same data: tall for a phone, wide for a desk. The stops of the rule of time come
from the live chart's own data, so the study tells the story the home page already tells.
"""
import json
import math
import sys

from hand import (SMALL, LARGE, Keep, Mountain, disc, door, esc, f, heads_on, name, net, power, t)

sys.path.insert(0, "/home/claude/tools")
import space_data as sd  # noqa: E402  (the live chart's stretches of time)

LEVELS = [
    ("fields", "Fields and particles", "what everything is made of"),
    ("matter", "Matter", "what holds together"),
    ("molecules", "Molecules", "atoms in a definite shape"),
    ("life", "Life", "what copies itself"),
    ("brains", "Brains", "what senses and decides"),
]
BORN = {"fields": 0.0, "matter": 180.0, "molecules": 3.8e5 * sd.YEAR, "life": sd.NOW - 3.8e9 * sd.YEAR, "brains": sd.NOW - 6e8 * sd.YEAR}
LIT = {  # what each stretch is about, in the new chart's terms
    "microsecond": ["fields"], "minutes": ["fields", "matter"], "atoms": ["fields", "matter", "molecules"],
    "galaxies": ["fields", "matter", "molecules"], "all": None,
    "earth": ["life", "brains", "mind", "math", "mesh"], "animals": ["brains", "mind", "math", "mesh"],
    "people": ["mesh"], "towns": ["mesh"],
}
KNOTS = [(-35, 0), (-15, 0), (-10, 1), (-7, 2), (-4, 3), (-1.8, 4), (1.5, 4), (2.7, 3), (7.2, 3), (8.6, 2), (18, 1), (24, 0), (26.6, 0)]
GROUND, FRAME = 452.0, 506.0
T = [378.0, 342.0, 306.0, 270.0, 236.0]

TALL = {
    "id": "a", "cls": "pl a-tall", "W": 360, "H": 550, "AX": 24.0, "XR": 342.0,
    "MIND": (38.0, 14.0, 308.0, 110.0), "MATH": (50.0, 50.0, 122.0, 62.0), "math_disc": (101, 44), "net": (118.0, 318.0, 7, 5),
    "complexity": (31, 180), "culture": (346, 197, "end"), "names": False,
    "marks": [(1, -10, 362, "an atom", "r", 2), (1, 7.1, 362, "the Earth", "t", 4), (1, 21, 371, "a galaxy", "l", 3), (3, -5, 289, "a cell", "r", 4)],
    "todo": [(2, -4.6, 327, "Molecular biology", "r"), (3, 3.2, 289, "Evolutionary biology", "r"), (4, -0.2, 253, "Neuroscience", "r")],
    "laws": [(-14.6, 484, "Field theory", False), (-10.5, 466, "Quantum mechanics", True), (-4, 484, "Statistical mechanics", True),
             (-0.6, 466, "Special relativity", True), (3.2, 484, "Electromagnetism", True), (6.5, 466, "Classical mechanics", True),
             (16, 475, "General relativity", True)],
    "laws_x": 116.0, "laws_step": 13.3, "laws_name": [("Frameworks", "cap", 469), ("the mathematics", "it", 481), ("matter obeys", "it", 492)],
    "mesh": [(0.8, 0.6, "History"), (0.68, 0.35, "Economics")],
    "ticks": [(-35, True, None), (-10, False, "middle"), (0, False, "middle"), (10, False, "middle"), (26, True, "end")],
    "scale": (-4, 31),
}
WIDE = {
    "id": "aw", "cls": "pl a-wide", "W": 1160, "H": 550, "AX": 60.0, "XR": 1100.0,
    "MIND": (96.0, 14.0, 800.0, 110.0), "MATH": (112.0, 50.0, 250.0, 62.0), "math_disc": (22, 44), "net": (506.0, 794.0, 9, 6),
    "complexity": (68, 152), "culture": (812, 172, None), "names": True,
    "marks": [(1, -10, 362, "an atom", "r", 2), (1, -0.8, 362, "a rock", "r", 3), (1, 7.1, 362, "the Earth", "t", 4), (1, 9.1, 362, "a star", "r", 3),
              (1, 21, 371, "a galaxy", "l", 3), (3, -5, 289, "a cell", "r", 4)],
    "todo": [(2, -7.3, 326, "Molecular biology", "r"), (3, 4.6, 289, "Evolutionary biology", "l"), (4, 0.3, 253, "Neuroscience", "out")],
    "laws": [(-14.6, 485, "Field theory", False), (-10.5, 467, "Quantum mechanics", True), (-4, 485, "Statistical mechanics", True),
             (-0.6, 467, "Special relativity", True), (4.1, 485, "Electromagnetism", True), (6.5, 467, "Classical mechanics", True),
             (16, 485, "General relativity", True)],
    "laws_x": 262.0, "laws_step": 16.88, "laws_name": [("Frameworks", "cap", 472), ("the mathematics matter obeys", "it", 484)],
    "mesh": [(0.82, 0.62, "History"), (0.7, 0.36, "Economics")],
    "ticks": [(s, s in (-35, 25), "middle" if s > -35 else None) for s in range(-35, 30, 5)],
    "scale": (-6, 33),
}


def scale_of(cfg):
    ppd = (cfg["XR"] - cfg["AX"]) / (LARGE - SMALL)
    return lambda s: cfg["AX"] + (s - SMALL) * ppd


def stops():
    out = []
    for r in sd.RANGES:
        whole = r["side"] != "first"
        exists = [k for k, _, _ in LEVELS if whole or BORN[k] <= r["to"]]
        if whole:
            exists += ["mind", "math", "mesh"]
        out.append({"id": r["id"], "name": r["name"], "story": r["story"], "exists": exists, "lit": LIT[r["id"]],
                    "s": round(min(LARGE, math.log10(3 * sd.C * r["to"])), 3)})
    return out


def draw(cfg):
    W, H, AX, P = cfg["W"], cfg["H"], cfg["AX"], cfg["id"]
    X = scale_of(cfg)
    wide = cfg["names"]
    mt = Mountain([(X(s), T[k]) for s, k in KNOTS], GROUND)
    keep = Keep(P + "-keep", W, H)
    hx = [round(X(st["s"]), 1) for st in stops()]
    o = ['<svg class="%s" viewBox="0 0 %d %d" role="img" data-hx="%s" data-right="%s" aria-label="%s">' % (
        cfg["cls"], W, H, json.dumps(hx), f(cfg["XR"]),
        "The chart with a sky. The physical world is a mountain on axes of size and complexity. Mind is the sky above its summit and holds mathematics. "
        "A mesh ties the summit to mind, and the frame of the chart grows out of mathematics.")]
    MIND, MATH = cfg["MIND"], cfg["MATH"]
    my = MATH[1] + MATH[3] / 2
    b0, b1 = X(-1.8), X(1.5)
    n0, n1, nth, nar = cfg["net"]
    th, ar, pt = net(b0, b1, T[4], n0, n1, MIND[1] + MIND[3], threads=nth, arcs=nar)

    defs = ["<defs>"]
    bands = [(T[0], GROUND)] + [(T[k], T[k - 1]) for k in range(1, 5)]
    for k, (y0, y1) in enumerate(bands):
        defs.append('<clipPath id="%s-band%d"><rect x="0" y="%s" width="%d" height="%s"/></clipPath>' % (P, k, f(y0), W, f(y1 - y0)))

    # ---- names on the left of the slope, as the live chart sets them ----
    names = {}
    for k in range(1, 5):
        ym = (bands[k][0] + bands[k][1]) / 2
        names[k] = name(mt.edge_at(ym + (12 if wide else 5)) - 8, ym - 1.5, LEVELS[k][1], LEVELS[k][2], "end", 11.5)
    names[0] = name(AX + 8, 408, LEVELS[0][1], LEVELS[0][2], None, 11.5)
    keep.text(AX + 8, 408, LEVELS[0][1], "cap")
    keep.text(AX + 8, 419.5, LEVELS[0][2], "it")

    # ---- a few familiar things, each from the stretch in which it first exists ----
    marks = {k: [] for k in range(5)}
    for k, s, y, label, side, frm in cfg["marks"]:
        x = X(s)
        if side == "r":
            lab = t(x + 5, y + 3.3, esc(label), "it")
            keep.text(x + 5, y + 3.3, label, "it")
        elif side == "l":
            lab = t(x - 5, y + 3.3, esc(label), "it", "end")
            keep.text(x - 5, y + 3.3, label, "it", "end")
        else:
            lab = t(x, y - 6, esc(label), "it", "middle")
            keep.text(x, y - 6, label, "it", "middle")
        keep.box(x - 2, y - 2, 4, 4, 1.5)
        marks[k].append('<g data-from="%d"><circle cx="%s" cy="%s" r="1.9" class="dot"/>%s</g>' % (frm, f(x), f(y), lab))

    # ---- plates still to come, standing on the mountain ----
    todo = {k: [] for k in range(5)}
    for k, s, y, label, side in cfg["todo"]:
        x = X(s)
        keep.disc(x, y, 6.5)
        g = disc(x, y, 6.5, None, True)
        if wide:
            if side == "r":
                g += t(x + 11, y + 3.4, esc(label), "rm")
                keep.text(x + 11, y + 3.4, label, "rm")
            elif side == "l":
                g += t(x - 11, y + 3.4, esc(label), "rm", "end")
                keep.text(x - 11, y + 3.4, label, "rm", "end")
            else:
                g += t(X(1.5) + 16, y + 3.4, esc(label), "rm")
        todo[k].append(g)

    # ---- streams: the mountain's own lines ----
    stream_d, head_d = [], []
    for i, lam in enumerate([0.13, 0.3, 0.47, 0.62, 0.76, 0.88, 0.96]):
        d, pts = mt.stream(lam, X(SMALL) + 1, X(LARGE) - 1, 12.0 if wide else 7.0)
        stream_d.append(d)
        head_d.append(heads_on(pts, (0.22 + 0.05 * (i % 3), 0.74 - 0.04 * (i % 2))))
    streams = '<path class="stream" d="%s"/><path class="stream" d="%s"/>' % ("".join(stream_d), " ".join(head_d))
    defs.append(keep.svg())
    defs.append("</defs>")
    o.append("".join(defs))

    # ---- the frame: one line, out of mathematics, down the side and along the foot ----
    o.append('<g class="k-math"><path class="ln frame" d="M%s %sH%sV%sH%s"/><path class="ln frame" d="%s"/></g>' % (
        f(MATH[0]), f(my), f(AX), f(FRAME), f(W - 9), heads_on([(W - 20, FRAME), (W - 9, FRAME), (W, FRAME)], (0.5,), 4.2)))
    o.append(name(cfg["complexity"][0], cfg["complexity"][1], "Complexity", "how organised a thing is", None, 11.5))

    # ---- the frameworks, under the ground: threads of the frame run up through the mountain's own lines ----
    lw = ['<g data-k="laws">']
    ux0, ux1 = cfg["laws_x"], X(LARGE)
    rows = "".join("M%s %sH%s" % (f(ux0), f(y), f(ux1)) for y in (461, 470, 479, 488, 497))
    ups, x = "", ux0 + 5
    while x < ux1 - 2:
        ups += "M%s %sV%s" % (f(x), f(FRAME), f(GROUND))
        x += cfg["laws_step"]
    lk = Keep(P + "-keep2", W, H)
    for s, y, label, planned in cfg["laws"]:
        r = 6.5 if planned else 9.5
        lk.disc(X(s), y, r)
        if wide:
            lk.text(X(s) + r + 5, y + 3.4, label, "rm")
    lw.append("<defs>%s</defs>" % lk.svg())
    lw.append('<g%s><path class="stream" d="%s"/><g class="k-math"><path class="ln hair" d="%s"/></g></g>' % (lk.ref(), rows, ups))
    for label, kind, y in cfg["laws_name"]:
        lw.append(t(AX + 8, y, label, kind))
    for s, y, label, planned in cfg["laws"]:
        r = 6.5 if planned else 9.5
        lw.append(disc(X(s), y, r, None if planned else "I", planned))
        if wide:
            lw.append(t(X(s) + r + 5, y + 3.4, esc(label), "rm"))
    lw.append("</g>")
    o.append("".join(lw))

    # ---- the mountain, level by level, so the rule of time can build it ----
    o.append('<path class="ln" d="M%s %sH%s"/>' % (f(AX), f(GROUND), f(X(LARGE))))
    for k in range(5):
        g = ['<g class="lv" data-k="%s">' % LEVELS[k][0]]
        g.append('<g clip-path="url(#%s-band%d)"><path class="wash" d="%s"/><g%s>%s</g><path class="ln" d="%s"/></g>' % (
            P, k, mt.outline(), keep.ref(), streams, mt.skyline() + "V%s" % f(GROUND)))
        if k < 4:
            g.append('<path class="ln lid" data-lid="%s" d="M%s %sH%s"/>' % (LEVELS[k + 1][0], f(mt.edge_at(T[k] + 0.5)), f(T[k]), f(mt.edge_at(T[k] + 0.5, "r"))))
        g.append(names[k])
        g.extend(marks[k])
        g.extend(todo[k])
        g.append("</g>")
        o.append("".join(g))

    # ---- mind, with mathematics inside it ----
    o.append('<g class="ghost"><rect class="ghostline" x="%s" y="%s" width="%s" height="%s" rx="9"/><rect class="ghostline" x="%s" y="%s" width="%s" height="%s" rx="3"/></g>' % (
        tuple(f(v) for v in MIND) + tuple(f(v) for v in MATH)))
    o.append('<g data-k="mind" class="k-mind"><rect class="region" x="%s" y="%s" width="%s" height="%s" rx="9"/>%s</g>' % (
        tuple(f(v) for v in MIND) + (name(MIND[0] + 12, MIND[1] + 17, "Mind", "what is felt and thought", None, 11.5, "kt"),)))
    nx, ny = (MATH[2] - cfg["math_disc"][0]) if wide else cfg["math_disc"][0], cfg["math_disc"][1]
    cols = int(round(MATH[2] / 10.2))
    grid = "".join("M%s %sH%s" % (f(MATH[0]), f(MATH[1] + i * 10.33), f(MATH[0] + MATH[2])) for i in range(1, 6))
    grid += "".join("M%s %sV%s" % (f(MATH[0] + i * MATH[2] / cols), f(MATH[1]), f(MATH[1] + MATH[3])) for i in range(1, cols))
    gk = Keep(P + "-keep4", W, H)
    gk.text(MATH[0] + 9, MATH[1] + 17, "Mathematics", "cap")
    gk.text(MATH[0] + 9, MATH[1] + 28, "what has to be so", "it")
    gk.disc(MATH[0] + nx, MATH[1] + ny, 9.5)
    plate = disc(MATH[0] + nx, MATH[1] + ny, 9.5, "II")
    if wide:
        lab = "Geometry & topology"
        gk.text(MATH[0] + nx - 15, MATH[1] + ny + 3.4, lab, "rm", "end")
        plate += t(MATH[0] + nx - 15, MATH[1] + ny + 3.4, esc(lab), "rm", "end")
    o.append('<g data-k="math" class="k-math"><defs>%s</defs><rect class="region" x="%s" y="%s" width="%s" height="%s" rx="3"/><path class="ln grid" d="%s"%s/>%s%s</g>' % (
        (gk.svg(),) + tuple(f(v) for v in MATH) + (grid, gk.ref(), name(MATH[0] + 9, MATH[1] + 17, "Mathematics", "what has to be so", None, 11, "kt"), plate)))

    # ---- the mesh between the summit and mind ----
    mk = Keep(P + "-keep3", W, H)
    plates = []
    for u, s, label in cfg["mesh"]:
        x, y = pt(u, s)
        mk.disc(x, y, 6.5)
        plates.append(disc(x, y, 6.5, None, True))
        if wide:
            mk.text(x + 11, y + 3.4, label, "rm")
            plates.append(t(x + 11, y + 3.4, esc(label), "rm"))
    cx, cy, canchor = cfg["culture"]
    o.append('<g data-k="mesh"><defs>%s</defs><g%s><path class="ln hair" d="%s"/><g class="k-mind"><path class="ln hair" d="%s"/></g></g>%s%s</g>' % (
        mk.svg(), mk.ref(), th, ar, "".join(plates), name(cx, cy, "Culture", "matter that means", canchor, 11.5)))

    # ---- the three doors, one at each joint ----
    o.append('<g data-k="mind">%s%s</g>%s' % (door(b0 - 15, T[4] - 10), door(MATH[0] + MATH[2], my + 14), door((MATH[0] + AX) / 2 + 1, my - 4.6)))

    # ---- what light has not reached yet ----
    o.append('<g class="veil"><rect class="veilbox" x="%s" y="126" width="0" height="%s"/><g class="veil-edge"><path class="ln horizon" d="M0 150V%s"/>%s</g></g>' % (
        f(cfg["XR"]), f(GROUND - 126 - 0.6), f(GROUND), t(-5, 176, "as far as light has reached", "it", "end")))

    # ---- the scale of sizes ----
    sc = []
    for s, unit, anchor in cfg["ticks"]:
        x = X(s) if s != 26 else X(LARGE)
        lab = "1 m" if s == 0 else power(s, "m" if unit else "")
        sc.append('<path class="ln" d="M%s %sv4"/>' % (f(x), f(FRAME)) + t(x, FRAME + 15, lab, "rm", anchor))
    ss, sy = cfg["scale"]
    sc.append(t(X(ss), FRAME + sy, "Scale", "cap", "end") + t(X(ss) + 6, FRAME + sy, "the size of a thing, in metres" if wide else "the size of a thing", "it"))
    if wide:
        sc.append(t(AX, FRAME + 30, "the Planck length", "it") + t(X(LARGE), FRAME + 30, "the edge of what can be seen", "it", "end"))
    o.append("".join(sc))
    o.append("</svg>")
    return "".join(o)


def control(stop_list):
    """The rule of time: the same nine stretches the live chart offers."""
    return (
        '<div class="when" id="a-when">'
        '<p class="when-k"><span class="caps">Time</span> <output id="a-when-name" for="a-when-range">%s</output></p>'
        '<input id="a-when-range" type="range" min="0" max="%d" step="1" value="4" aria-label="Stretch of time">'
        '<p class="when-ends"><span>the Big Bang</span><span>today</span></p>'
        '</div>' % (esc(stop_list[4]["name"]), len(stop_list) - 1))


def figure():
    st = stops()
    key = (
        '<ul class="key">'
        '<li><span class="chip"></span>Written. <b class="caps">I</b> Field theory, among the frameworks. <b class="caps">II</b> Geometry &amp; topology, in mathematics.</li>'
        '<li class="key-todo"><span class="chip planned"></span>To come. Frameworks: quantum mechanics, statistical mechanics, special relativity, electromagnetism, '
        'classical mechanics, general relativity. On the mountain: molecular biology, evolutionary biology, neuroscience. In the mesh: economics, history.</li>'
        '<li><svg class="pl keydoor" viewBox="-7 -6 14 12" aria-hidden="true">' + door(0, 0) + '</svg>Doors, one at each joint: mind and world, mind and mathematics, mathematics and world. '
        'Each sets out the theories and takes no side.</li>'
        '</ul>')
    data = '<script type="application/json" id="a-stops">%s</script>' % json.dumps(st, ensure_ascii=False).replace("</", "<\\/")
    return {"before": control(st), "svg": draw(TALL) + draw(WIDE), "after": '<p class="story" id="a-story"></p>' + key + data}
