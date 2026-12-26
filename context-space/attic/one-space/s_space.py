"""Study P. One space, two views.

The first build of the merge. Every point of Context Space has one fixed coordinate:

    turn    how far round the loop it is. The whole number is the world (0 the physical world, 1 mind,
            2 mathematics, and 3 is 0 again). The fraction is the height in that world: 0 its ground,
            0.75 its summit, and the last quarter the mesh that leads to the next world.
    across  how far across the world it is, from 0 to 1. In the physical world this is size.

A view is a rule that turns coordinates into places on the page. Two are drawn here:

    the chart    closes the loop and lays it flat: the physical world large, mind its sky, mathematics
                 inside mind, and the laws under the ground.
    the regress  leaves the loop open: each world is a window over the summit of the one before, so
                 whichever world you stand in is the ground of the other two.

This module works out the fixed geometry and hands it to the page as data. The page does the drawing,
because the points have to move.
"""
import json

from hand import SMALL, LARGE, Mountain, esc, f, heads_on, t

W = 360
FW, FH = 320.0, 451.0           # one world's frame
OX, OY = 20.0, 6.0              # where the frame of the world you stand in sits on the page
SIG = 0.45                      # each window is this much of the frame it sits in
TOPM, NET = 12.0, 64.0          # room above a window, and the height of the mesh under it
STRIP = 66.0                    # the mesh this world rests on, laid flat under the ground
CUBE = 164.0                    # under the physical world the laws are a cube, and need this much room
X0, XW = 8.0, 304.0
KNOTS = [(-35, 0), (-15, 0), (-10, 1), (-7, 2), (-4, 3), (-1.8, 4), (1.5, 4), (2.7, 3), (7.2, 3), (8.6, 2), (18, 1), (24, 0), (26.6, 0)]
H = OY + FH + CUBE + 40


def XN(size):
    return (size - SMALL) / (LARGE - SMALL)


def XL(size):
    return X0 + XN(size) * XW


YS = TOPM + FH * SIG + NET                       # the summit
BASE = (FH - YS) * 0.3
STEP = (FH - YS - BASE) / 4
TOPS = [FH - BASE - STEP * k for k in range(5)]  # the top of each level; TOPS[4] is the summit
WIN = (XL(-0.15) - FW * SIG / 2, TOPM, FW * SIG, FH * SIG)
FIX = (WIN[0] / (1 - SIG), WIN[1] / (1 - SIG))   # the point every window closes in on

WORLDS = [
    {"k": "k-mat", "name": "Physical world", "gloss": "what is there", "the": "the physical world", "short": "matter",
     "levels": ["Fields and particles", "Matter", "Molecules", "Life", "Brains"],
     "mesh": {"net": "culture", "cap": "Culture", "gloss": ["matter that", "means"]},
     "ism": "physicalism", "say": "Mind is the window over its summit, and mathematics lies inside mind."},
    {"k": "k-mind", "name": "Mind", "gloss": "what is felt", "the": "mind", "short": "mind",
     "levels": ["Sensation", "Feeling", "Memory", "Language", "Reason"],
     "mesh": {"net": "proof", "cap": "Proof", "gloss": ["what mind shows", "must be so"]},
     "ism": "idealism", "say": "Mathematics is the window over its summit, and the physical world lies inside mathematics."},
    {"k": "k-math", "name": "Mathematics", "gloss": "what must be so", "the": "mathematics", "short": "mathematics",
     "levels": ["Logic", "Sets", "Spaces", "Manifolds", "Bundles"],
     "mesh": {"net": "the laws", "cap": "Frameworks", "gloss": ["the mathematics", "matter obeys"]},
     "ism": "Platonism", "say": "The physical world is the window over its summit, and mind lies inside the physical world."},
]


def P(pid, w, h, name, size=None, x=None, also=(), label=None, lo=None, num=None):
    """A point: a region of Context Space with one fixed coordinate and as many names as it needs."""
    return {"id": pid, "w": w, "h": h, "x": round(XN(size) if size is not None else x, 4), "size": size,
            "name": name, "also": list(also), "label": label, "lo": lo, "num": num}


def M(v):   # a height inside a mesh, from 0 at the summit below to 1 at the ground above
    return round(0.75 + 0.25 * v, 4)


HBAR = "\u0127"


def K(pid, name, at, on, also=(), num=None, kind=None, note=None):
    """A corner of the cube of laws. `at` is where it stands under the ground of the physical world, measured from
    the left end of the ground line; `on` says which of the three constants are switched on there."""
    p = P(pid, 2, M(0.5), name, x=0.5, also=also, num=num)
    p.update({"cube": at, "on": on, "kind": kind, "note": note})
    return p


# the cube, drawn the way study F drew it, turned so that small things are on the left as they are on the scale
CUBE_SOLID = [("cm", "qm"), ("cm", "ng"), ("qm", "qmg"), ("ng", "qmg"), ("qm", "fieldtheory"), ("ng", "gr"), ("qmg", "qg"), ("fieldtheory", "qg"), ("gr", "qg")]
CUBE_HIDDEN = [("cm", "sr"), ("sr", "fieldtheory"), ("sr", "gr")]
CUBE_NAMES = [
    (96, 148.5, "Quantum", "rm", "end"), (96, 159, "mechanics", "rm", "end"), (225, 148.5, "Classical", "rm", None), (225, 159, "mechanics", "rm", None),
    (154, 14, "General relativity", "rm", "middle"), (163, 95, "Special", "rm", None), (163, 105.5, "relativity", "rm", None),
    (6, 129, "Field theory", "rm", None),
    (42, 14, "quantum gravity", "it", "middle"), (225, 65.5, "Newton's gravity", "it", None),
    (98, 74, "quantum", "it", "end"), (98, 84.5, "mechanics", "it", "end"), (98, 95, "in gravity", "it", "end"),
    (318, 18, "Frameworks", "cap soft", "end"), (318, 30, "the mathematics", "it", "end"), (318, 41, "matter obeys", "it", "end"),
]
CUBE_CONSTANTS = [(160, 156, HBAR, "small things", "middle"), (224, 108, "G", "heavy things", None), (80, 37, "c", "fast things", None)]


POINTS = [
    # the physical world: across is size
    P("particles", 0, 0.115, "fields and particles", size=-15, also=["elementary particles", "an electron"], label="an electron"),
    P("atoms", 0, 0.225, "atoms", size=-10, also=["an atom", "atomic physics"], label="an atom"),
    P("molecules", 0, 0.375, "molecules", size=-9, also=["a water molecule", "molecular chemistry"]),
    P("cells", 0, 0.525, "cells", size=-5, also=["a cell", "cellular biology"], label="a cell"),
    P("brains", 0, 0.675, "brains", size=-1, also=["a brain", "neural networks"], label="a brain"),
    P("earth", 0, 0.21, "planets", size=7.1, also=["the Earth"], label="the Earth", lo=[0, 15.5, "middle"]),
    P("galaxy", 0, 0.19, "galaxies", size=21, also=["a galaxy"], label="a galaxy", lo=[0, -9, "middle"]),
    # culture: the mesh of matter and mind
    P("clock", 0, M(0.2), "instruments", size=0, also=["an atomic clock"]),
    P("economics", 0, M(0.45), "economics", x=0.26),
    P("history", 0, M(0.62), "history", x=0.74),
    P("poetry", 0, M(0.86), "poetry", x=0.45),
    # mind: across has no agreed meaning yet
    P("cognition", 1, 0.25, "cognition", x=0.13),
    P("consciousness", 1, 0.42, "consciousness", x=0.13),
    P("psychology", 1, 0.60, "psychology", x=0.13),
    # proof: the mesh of mind and mathematics
    P("proof", 1, M(0.5), "proof", x=0.5),
    # mathematics
    P("geometry", 2, 0.56, "Geometry and topology", x=0.55, num="II", lo=[0, 19, "middle"]),
    # the laws: the mesh of mathematics and matter. Here across is not enough: the laws have three
    # directions of their own (c, the Planck constant, G), and each corner of that cube is a framework.
    K("cm", "classical mechanics", [216, 142], ""),
    K("qm", "quantum mechanics", [104, 142], HBAR),
    K("sr", "special relativity", [154, 106], "c", also=["classical electrodynamics"]),
    K("fieldtheory", "Field theory", [42, 106], "c " + HBAR, also=["relativistic quantum mechanics", "quantum electrodynamics"], num="I"),
    K("ng", "Newton's gravity", [216, 62], "G", kind="dot"),
    K("qmg", "quantum mechanics in gravity", [104, 62], HBAR + " G", kind="dot"),
    K("gr", "general relativity", [154, 26], "c G"),
    K("qg", "quantum gravity", [42, 26], "c " + HBAR + " G", num="?", kind="empty", note="No such theory has been found yet."),
]

PATHS = [
    {"id": "electron", "name": "an electron", "goal": "particles",
     "chains": [["sr", "qm", "fieldtheory", "particles"]],
     "as": {"sr": "classical electrodynamics", "qm": "quantum mechanics",
            "fieldtheory": "relativistic quantum mechanics, then quantum electrodynamics", "particles": "an electron"},
     "short": {},
     "links": [{"a": "fieldtheory", "b": "geometry", "say": "Field theory is written in the geometry of plate II."},
               {"a": "particles", "b": "atoms", "say": "Electrons are bound in atoms."}]},
    {"id": "clock", "name": "an atomic clock", "goal": "clock",
     "chains": [["qm", "atoms", "clock"], ["sr", "gr", "clock"]],
     "as": {"qm": "quantum mechanics", "atoms": "a caesium atom", "clock": "an atomic clock", "sr": "special relativity", "gr": "general relativity"},
     "short": {},
     "links": [{"a": "gr", "b": "geometry", "say": "General relativity is written in the geometry of plate II."}]},
    {"id": "brain", "name": "a brain", "goal": "brains",
     "chains": [["particles", "atoms", "molecules", "cells", "brains", "cognition", "consciousness", "psychology"]],
     "as": {"particles": "elementary particles", "atoms": "atomic physics", "molecules": "molecular chemistry", "cells": "cellular biology",
            "brains": "neural networks", "cognition": "cognition", "consciousness": "consciousness", "psychology": "psychology"},
     "short": {},
     "links": [{"a": "psychology", "b": "economics", "say": "Economics goes to people's inner drives."}]},
]


def figure():
    mt = Mountain([(XL(s), TOPS[k]) for s, k in KNOTS], FH)
    # the mountain every world is drawn with, in the frame's own measure
    sd, hd = [], []
    for j, lam in enumerate([0.14, 0.32, 0.5, 0.66, 0.8, 0.92]):
        d, pts = mt.stream(lam, X0 + 1, X0 + XW - 1, 9)
        sd.append(d)
        hd.append(heads_on(pts, (0.3 + 0.04 * (j % 3),), 3.0))
    mountain = ('<path class="cwash" d="%s"/><path class="cstream" d="%s%s"/><path class="ln" d="%sV%sH%sZ"/>'
                % (mt.outline(), "".join(sd), " ".join(hd), mt.skyline(), f(FH), f(X0)))
    mids = [(FH + TOPS[0]) / 2] + [(TOPS[k] + TOPS[k - 1]) / 2 for k in range(1, 5)]
    names = [[X0 + 8, FH - 13, "start"]] + [[round(mt.edge_at(mids[k]) - 7, 2), round(mids[k] + 3.5, 2), "end"] for k in range(1, 5)]

    # where each point of a world's own levels sits in the frame, kept inside the mountain
    for p in POINTS:
        if p["h"] < 0.75:
            k = min(4, int(p["h"] / 0.15))
            floor = FH if k == 0 else TOPS[k - 1]
            y = floor - (p["h"] - 0.15 * k) / 0.15 * (floor - TOPS[k])
            lo, hi = mt.edge_at(y, "l") + 6, mt.edge_at(y, "r") - 6
            p["lx"], p["ly"] = round(min(max(X0 + p["x"] * XW, lo), hi), 2), round(y, 2)

    geo = {
        "fw": FW, "fh": FH, "ox": OX, "oy": OY, "sig": SIG, "cx": round(FIX[0], 3), "cy": round(FIX[1], 3),
        "ys": round(YS, 2), "sum": [round(XL(-1.8), 2), round(XL(1.5), 2)], "x0": X0, "xw": XW, "strip": STRIP,
        "attach": [0.1, 0.9], "names": names,
        "chart": {"mind": [0, 12, 320, 148], "math": [10, 58, 138, 92], "attach": [0.22, 0.78],
                  "mindArea": [160, 150, 150, 114], "mathArea": [18, 144, 122, 52]},
        "ticks": [[round(XL(s), 2), s] for s in (-35, -10, 0, 10, 26)], "cube": CUBE,
    }
    at = {p["id"]: p["cube"] for p in POINTS if p.get("cube")}
    seg = lambda a, b: "M%s %sL%s %s" % (f(at[a][0]), f(at[a][1]), f(at[b][0]), f(at[b][1]))
    wire = ('<path class="ln" d="%s"/><path class="ln hair back" d="%s"/>'
            % ("".join(seg(a, b) for a, b in CUBE_SOLID), "".join(seg(a, b) for a, b in CUBE_HIDDEN)))
    names = "".join(t(x, y, esc(s), cls + " halo", anchor) for x, y, s, cls, anchor in CUBE_NAMES)
    names += '<g class="k-math">%s</g>' % "".join(
        t(x, y, '<tspan class="sym">%s</tspan>  %s' % (sym, esc(s)), "it kt halo", anchor) for x, y, sym, s, anchor in CUBE_CONSTANTS)
    data = {"geo": geo, "worlds": WORLDS, "points": POINTS, "paths": PATHS, "mt": mountain, "cubeWire": wire, "cubeNames": names, "start": "brain"}

    svg = ('<svg class="pl space" id="p-svg" viewBox="0 0 %d %s" role="img" aria-label="%s">'
           '<defs><clipPath id="p-clip"><rect x="%s" y="0" width="%s" height="%s"/></clipPath>'
           '<clipPath id="p-above"><rect x="0" y="0" width="%d" height="%s"/></clipPath></defs></svg>') % (
        W, f(H), esc("Context Space drawn from one set of points. In the chart, the physical world is a mountain with mind as its sky, mathematics inside mind, "
                     "and under the ground the laws, drawn as a cube that stands on the axis of size: its corners are classical mechanics, quantum mechanics, "
                     "special relativity, field theory, Newton's gravity, general relativity, quantum mechanics in gravity and quantum gravity. "
                     "In the regress, each world is a window over the summit of the one before. "
                     "The chosen path is a line through the same points in either view."),
        f(OX - 1.5), f(FW + 3), f(OY + FH + CUBE + 1.5), W, f(OY + FH + 0.7))

    def picks(ident, label, word, items, chosen):
        return '<div class="row picks tight" id="%s" role="group" aria-label="%s"><span class="rowname">%s</span>%s</div>' % (
            ident, label, word, "".join('<button class="act pick" type="button" data-%s aria-pressed="%s">%s</button>' % (
                key, "true" if key == chosen else "false", text) for key, text in items))

    before = (picks("p-views", "Choose a view", "View", [('view="chart"', "the chart"), ('view="regress"', "the regress")], 'view="chart"')
              + picks("p-paths", "Choose a path", "Path", [('path="%s"' % p["id"], p["name"].split(" ", 1)[1]) for p in PATHS], 'path="brain"'))
    after = (picks("p-grounds", "Choose the ground", "Ground", [('ground="%d"' % i, w["short"]) for i, w in enumerate(WORLDS)], 'ground="0"')
             + '<p class="where" id="p-where" aria-live="polite"></p><div class="read" id="p-read"></div>'
             + '<script type="application/json" id="p-data">%s</script>' % json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"))
    return {"before": before, "svg": svg, "after": after}
