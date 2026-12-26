"""Context Space: the points, the worlds, the paths and the stretches of time. Data only; nothing here knows how it is drawn.

Every point of Context Space has one coordinate that never changes:

    turn    how far round the loop it is. The whole number is the world (0 the physical world, 1 mind, 2 mathematics,
            and 3 is 0 again). The fraction is the height in that world: 0 its ground, 0.75 its summit, and the last
            quarter the mesh that leads to the next world.
    across  how far across the world it is, from 0 to 1. In the physical world this is size.

A view is a rule that turns coordinates into places on the page. The views are in drawing.js.
"""
SMALL, LARGE = -35.0, 26.6      # the Planck length and the horizon, as powers of ten of a metre
HBAR = "\u0127"

WORLDS = [
    {"name": "Physical world", "gloss": "what is there", "the": "the physical world", "short": "matter", "ism": "Physicalism",
     "levels": ["Fields and particles", "Matter", "Molecules", "Life", "Brains"],
     "mesh": {"name": "culture", "gloss": "matter that means"}},
    {"name": "Mind", "gloss": "what is felt", "the": "mind", "short": "mind", "ism": "Idealism",
     "levels": ["Sensation", "Feeling", "Memory", "Language", "Reason"],
     "mesh": {"name": "proof", "gloss": "what mind shows must be so"}},
    {"name": "Mathematics", "gloss": "what must be so", "the": "mathematics", "short": "mathematics", "ism": "Platonism",
     "levels": ["Logic", "Sets", "Spaces", "Manifolds", "Bundles"],
     "mesh": {"name": "the laws", "gloss": "the part of mathematics matter obeys", "short": "the part matter obeys"}},
]


def P(pid, w, h, name, size=None, x=None, also=(), label=None, since=0.0, doors=(), num=None, lines=None):
    """A point: a region of Context Space with one fixed coordinate and as many names as it needs.
    `since` is when it first exists, on the rule of time below. `doors` are plates of the atlas it opens on. `lines` is how
    its name is broken where there is little room."""
    return {"id": pid, "w": w, "h": h, "x": round((size - SMALL) / (LARGE - SMALL) if size is not None else x, 4), "size": size,
            "name": name, "also": list(also), "label": label or name, "since": since, "doors": list(doors), "num": num, "lines": lines}


def M(v):
    """A height inside a mesh, from 0 at the summit below to 1 at the ground above."""
    return round(0.75 + 0.25 * v, 4)


def K(pid, name, on, lines, also=(), doors=(), note=None):
    """A corner of the cube of laws. `on` says which of the three constants are switched on there, and `lines` how its
    name is broken where there is little room."""
    p = P(pid, 2, M(0.5), name, x=0.5, also=also, doors=doors)
    p.update({"on": on, "lines": lines, "note": note})
    return p


FIELD_THEORY = ["integral", "particles", "renormalization", "flow", "gauge", "standard-model"]

POINTS = [
    # the physical world: across is size
    P("particles", 0, 0.115, "fields and particles", size=-15, also=["elementary particles", "an electron"], label="an electron", since=0.7),
    P("atoms", 0, 0.225, "atoms", size=-10, also=["an atom", "atomic physics"], label="an atom", since=3.0),
    P("molecules", 0, 0.375, "molecules", size=-9, also=["a water molecule", "molecular chemistry"], label="a water molecule", since=3.8),
    P("cells", 0, 0.525, "cells", size=-5, also=["a cell", "cellular biology"], label="a cell", since=5.1),
    P("brains", 0, 0.675, "brains", size=-1, also=["a brain", "neural networks"], label="a brain", since=6.0),
    P("earth", 0, 0.21, "planets", size=7.1, also=["the Earth"], label="the Earth", since=5.0),
    P("galaxy", 0, 0.19, "galaxies", size=21, also=["a galaxy"], label="a galaxy", since=4.0),
    # culture: the mesh of matter and mind
    P("clock", 0, M(0.2), "instruments", size=0, also=["an atomic clock"], since=8.5),
    P("economics", 0, M(0.45), "economics", x=0.26, since=8.2),
    P("history", 0, M(0.62), "history", x=0.74, since=8.0),
    P("poetry", 0, M(0.86), "poetry", x=0.45, since=7.6),
    # mind: across has no agreed meaning yet
    P("cognition", 1, 0.25, "cognition", x=0.13, since=6.5),
    P("consciousness", 1, 0.42, "consciousness", x=0.13, since=6.8),
    P("psychology", 1, 0.60, "psychology", x=0.13, since=7.2),
    # proof: the mesh of mind and mathematics
    P("proof", 1, M(0.5), "proof", x=0.5, since=8.4),
    # mathematics
    P("geometry", 2, 0.56, "Geometry and topology", x=0.55, since=8.4, doors=["geometry"], num="VI", lines=["Geometry", "and topology"]),
    # the laws: the mesh of mathematics and matter. Here across is not enough: the laws have three directions of
    # their own (c, the Planck constant, G), and each corner of that cube is a framework.
    K("cm", "classical mechanics", "", ["classical", "mechanics"]),
    K("qm", "quantum mechanics", HBAR, ["quantum", "mechanics"]),
    K("sr", "special relativity", "c", ["special", "relativity"], also=["classical electrodynamics"]),
    K("fieldtheory", "field theory", "c " + HBAR, ["field", "theory"], also=["relativistic quantum mechanics", "quantum electrodynamics"], doors=FIELD_THEORY),
    K("ng", "Newton's gravity", "G", ["Newton's", "gravity"]),
    K("qmg", "quantum mechanics in gravity", HBAR + " G", ["quantum", "mechanics", "in gravity"]),
    K("gr", "general relativity", "c G", ["general", "relativity"]),
    K("qg", "quantum gravity", "c " + HBAR + " G", ["quantum", "gravity"], note="No such theory has been found yet."),
]

# The constants, in the order they are offered: what each one is for, and which corner of the cube it moves to.
CONSTANTS = [{"sym": "c", "for": "fast"}, {"sym": HBAR, "for": "small"}, {"sym": "G", "for": "heavy"}]

PATHS = [
    {"id": "electron", "name": "an electron", "goal": "particles",
     "chains": [["sr", "qm", "fieldtheory", "particles"]],
     "as": {"sr": "classical electrodynamics", "qm": "quantum mechanics",
            "fieldtheory": "relativistic quantum mechanics, then quantum electrodynamics", "particles": "an electron"},
     "short": {"fieldtheory": "quantum electrodynamics"},
     "links": [{"a": "fieldtheory", "b": "geometry", "say": "Field theory is written in the geometry of its plate."},
               {"a": "particles", "b": "atoms", "say": "Electrons are bound in atoms."}]},
    {"id": "clock", "name": "an atomic clock", "goal": "clock",
     "chains": [["qm", "atoms", "clock"], ["sr", "gr", "clock"]],
     "as": {"qm": "quantum mechanics", "atoms": "a caesium atom", "clock": "an atomic clock", "sr": "special relativity", "gr": "general relativity"},
     "links": [{"a": "gr", "b": "geometry", "say": "General relativity is written in the geometry of its plate."}]},
    {"id": "brain", "name": "a brain", "goal": "brains",
     "chains": [["particles", "atoms", "molecules", "cells", "brains", "cognition", "consciousness", "psychology"]],
     "as": {"particles": "elementary particles", "atoms": "atomic physics", "molecules": "molecular chemistry", "cells": "cellular biology",
            "brains": "neural networks", "cognition": "cognition", "consciousness": "consciousness", "psychology": "psychology"},
     "links": [{"a": "psychology", "b": "economics", "say": "Economics goes to people's inner drives."}]},
]

# A few of the forms adrift in mathematics, outside the part that matter obeys. Each says what it is when it is touched, and offers
# the page of the atlas that treats it, once that page has been written.
FORMS = [
    {"id": "hopf", "name": "The Hopf fibration", "say": "Over each point of a sphere stands a circle, any two of them linked.", "page": "principal-bundles"},
    {"id": "strip", "name": "A M\u00f6bius strip", "say": "Over each point of a circle stands a line. Once round, it has turned over.", "page": "fibre-bundles"},
    {"id": "roots", "name": "The roots of E8", "say": "All 240 of them, in eight dimensions, seen from where they fall into eight rings of thirty.", "page": "root-systems"},
    {"id": "solid", "name": "An icosahedron", "say": "Twelve corners less thirty edges plus twenty faces make two, as they do however a sphere is cut up.", "page": "invariants"},
    {"id": "trefoil", "name": "A trefoil", "say": "The simplest knot that cannot be undone.", "page": None},
    {"id": "tesseract", "name": "A hypercube", "say": "The cube of four dimensions, turning through the fourth.", "page": None},
]

# The rule of time. Its stops are the ends of the nine stretches on the home chart: the early ones are counted from the
# Big Bang and the late ones back from today, because a stretch from the middle of nowhere has no story of its own.
# "log" is the power of ten of the count, so that the rule can be read between two stops; the unit is seconds or years.
# "top" is how high the mountain has grown, in levels of organisation.
STOPS = [
    {"at": "The Big Bang", "from": "start", "s": 1e-12, "top": 0.45, "say": "Everything is fields."},
    {"at": "A microsecond", "from": "start", "s": 1e-6, "top": 0.8, "say": "Everything is fields: one hot plasma, and nothing is bound to anything else."},
    {"at": "Three minutes", "from": "start", "s": 180.0, "top": 1.15, "say": "The lightest nuclei have formed, and matter begins."},
    {"at": "380,000 years", "from": "start", "s": 3.8e5 * 3.156e7, "top": 2.0, "say": "The first atoms form, and light travels freely for the first time."},
    {"at": "A billion years", "from": "start", "s": 1e9 * 3.156e7, "top": 2.75, "say": "The first stars make the heavier elements, and galaxies assemble with dust, rock and water in them."},
    {"at": "4.6 billion years ago", "from": "end", "s": 4.6e9, "top": 3.05, "say": "The Sun and the Earth form. Within a billion years there are cells."},
    {"at": "600 million years ago", "from": "end", "s": 6e8, "top": 4.1, "say": "Animals with nervous systems: some things sense their surroundings, and minds begin."},
    {"at": "300,000 years ago", "from": "end", "s": 3e5, "top": 4.8, "say": "Our own species, and knowledge that is handed down, not inherited."},
    {"at": "10,000 years ago", "from": "end", "s": 1e4, "top": 5.0, "say": "Farming, towns, writing, and the whole of recorded history."},
    {"at": "Today", "from": "end", "s": 30.0, "top": 5.0, "say": ""},
]


def data(plates, titles):
    """What the page carries. `plates` is the atlas's own list, for the names and numbers of the doors, and `titles` the names of
    the pages that have been written."""
    roman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]
    named = {p["id"]: {"num": roman[i], "name": p["name"]} for i, p in enumerate(plates)}
    used = sorted({d for p in POINTS for d in p["doors"]}, key=lambda d: list(named).index(d))
    of = {n: named[p["id"]]["num"] for p in plates for n in p.get("nodes") or ()}
    forms = [{k: f[k] for k in ("id", "name", "say")} | ({"door": {"to": f["page"], "num": of[f["page"]], "name": titles[f["page"]]}} if f["page"] in titles else {}) for f in FORMS]
    return {"forms": forms, "small": SMALL, "large": LARGE, "worlds": WORLDS, "points": POINTS, "constants": CONSTANTS, "paths": PATHS,
            "stops": STOPS, "plates": {d: named[d] for d in used}, "start": "brain"}
