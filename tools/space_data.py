"""Context Space: the chart the atlas opens on (tools/make_data.py composes it with the same hand as the plates).

Two axes. A thing's size runs across (log10 of metres) and its level of organisation, its complexity, runs up.
Laid out that way the world is a mountain: simple things exist at every size, along the base, and the most
organised are crowded into a narrow range near our own. Each plate of the atlas is a place on the chart, and
mathematics lies underneath, because it holds at every size, level and date.

Time is the third direction. The chart is drawn for a stretch of time, and a stretch is worth choosing only when it
has a story of its own: so every stretch hangs from one end, the first so-long after the Big Bang or the last
so-long before today. A stretch from the middle of nowhere is not offered.

Every figure is rounded: this is a chart, not a table of constants.
"""
YEAR = 3.156e7
NOW = 13.8e9 * YEAR
C = 2.998e8

# ---- the sheet, in the same units as the plates (a point's disc is 15.5 across the radius, names are 14) ----
W, H = 1480, 682
X0, PPD = 64.0, 22.5          # where 10^-35 m falls, and the width of one power of ten
SMALL, LARGE = -35.0, 26.6    # the Planck length; how far light has had time to travel
TOP, BAND, BASE, UNDER = 56, 58, 204, 84
GROUND = TOP + 5 * BAND + BASE     # the foot of the mountain
FRAME = GROUND + UNDER             # the lower edge of the sheet, which carries the scale of sizes

def X(s): return X0 + (s - SMALL) * PPD

# ---- levels of organisation, from the ground up ----
# "from": nothing smaller is organised this far. "to": nothing larger is organised at least this far. "born": seconds after the Big Bang.
LEVELS = [
    {"id": "fields", "name": "Fields and particles", "blurb": "what everything is made of", "from": SMALL, "to": LARGE, "born": 0.0},
    {"id": "matter", "name": "Matter", "blurb": "what holds together", "from": -15, "to": 24, "born": 180.0},
    {"id": "molecules", "name": "Molecules", "blurb": "atoms in a definite shape", "from": -10, "to": 18, "born": 3.8e5 * YEAR},
    {"id": "life", "name": "Life", "blurb": "what copies itself", "from": -7, "to": 7.2, "born": NOW - 3.8e9 * YEAR},
    {"id": "minds", "name": "Minds", "blurb": "what senses and decides", "from": -4, "to": 7.2, "born": NOW - 6e8 * YEAR},
    {"id": "cultures", "name": "Cultures", "blurb": "what is handed down", "from": 0, "to": 7.2, "born": NOW - 3e5 * YEAR},
]

# ---- a few familiar things, to give the ground its bearings (name, size, level, first seen, side of the name) ----
MARKS = [
    ("an atom", -10, "matter", 3.8e5 * YEAR, "r"),
    ("a rock", -0.8, "matter", 1e9 * YEAR, "r"),
    ("the Earth", 7.1, "matter", NOW - 4.6e9 * YEAR, "t"),
    ("a star", 9.1, "matter", 2e8 * YEAR, "r"),
    ("a galaxy", 21, "matter", 1e9 * YEAR, "l"),
    ("a water molecule", -9.5, "molecules", 1e9 * YEAR, "r"),
    ("a cell", -5, "life", NOW - 3.8e9 * YEAR, "r"),
    ("a brain", -0.8, "minds", NOW - 6e8 * YEAR, "r"),
    ("a town", 3, "cultures", NOW - 1.2e4 * YEAR, "r"),
]

# ---- the stretches of time that can be chosen, in the order of the control: first the growing "first ...", then all, then the "last ..." ----
# "tick": how the free end is written on the ruler. "active": the levels whose story this stretch tells.
RANGES = [
    {"id": "microsecond", "name": "The first microsecond", "side": "first", "from": 0.0, "to": 1e-6, "tick": "1 \u03bcs", "active": ["fields"],
     "story": "Everything is fields. Quarks, gluons, electrons and light fill space as one hot plasma, and nothing is bound to anything else. Light has had time to cross less than a kilometre."},
    {"id": "minutes", "name": "The first three minutes", "side": "first", "from": 0.0, "to": 180.0, "tick": "3 min", "active": ["fields", "matter"],
     "story": "At a hundred-thousandth of a second quarks bind into protons and neutrons. By three minutes the lightest nuclei have formed, and matter begins. The horizon is as far off as the Sun is from the Earth."},
    {"id": "atoms", "name": "The first 380,000 years", "side": "first", "from": 0.0, "to": 3.8e5 * YEAR, "tick": "380,000 yr", "active": ["fields", "matter", "molecules"],
     "story": "A plasma of nuclei, electrons and light, too hot for an atom to hold together. At the end it has cooled enough: nuclei capture electrons, the first atoms form, and light travels freely for the first time."},
    {"id": "galaxies", "name": "The first billion years", "side": "first", "from": 0.0, "to": 1e9 * YEAR, "tick": "1 billion yr", "active": ["fields", "matter", "molecules"],
     "story": "Gas gathers under its own gravity. The first stars light up after about two hundred million years and begin to make the heavier elements, and galaxies assemble with dust, rock and water in them."},
    {"id": "all", "name": "All 13.8 billion years", "side": "all", "from": 0.0, "to": NOW, "tick": "", "active": ["fields", "matter", "molecules", "life", "minds", "cultures"],
     "story": "The whole of it. Simple things exist at every size, along the base. The most complex are crowded into a narrow range of sizes near our own, and they came late."},
    {"id": "earth", "name": "The last 4.6 billion years", "side": "last", "from": NOW - 4.6e9 * YEAR, "to": NOW, "tick": "4.6 billion yr", "active": ["life", "minds", "cultures"],
     "story": "The Sun and the Earth form. Within a billion years there are cells, and everything above the level of molecules is built in this stretch: as far as anyone knows, on one planet."},
    {"id": "animals", "name": "The last 600 million years", "side": "last", "from": NOW - 6e8 * YEAR, "to": NOW, "tick": "600 million yr", "active": ["minds", "cultures"],
     "story": "Animals with nervous systems. From here on some things sense their surroundings and decide what to do: minds begin, and much later one species starts to hand down what it has learned."},
    {"id": "people", "name": "The last 300,000 years", "side": "last", "from": NOW - 3e5 * YEAR, "to": NOW, "tick": "300,000 yr", "active": ["cultures"],
     "story": "Our own species. People keep fire, make tools and speak, and what one generation works out the next one starts from: knowledge that is handed down, not inherited."},
    {"id": "towns", "name": "The last 10,000 years", "side": "last", "from": NOW - 1e4 * YEAR, "to": NOW, "tick": "10,000 yr", "active": ["cultures"],
     "story": "Farming, towns, writing, and the whole of recorded history. The newest part of the chart and the narrowest: nothing in it is larger than the Earth."},
]

# ---- the plates, as places on the chart ----
# "at": where the disc is drawn (x, y on the sheet); its size is read off the scale below it. "level": the level it stands on.
# "under": mathematics, which has no place on the mountain.
# Within the base, height is the order of building: a plate stands above the plates it leans on, so every arrow runs upward or outward.
A_ROW, M_ROW, B_ROW = GROUND - 176, GROUND - 104, GROUND - 32
PLATES = {
    "integral": {"at": (640, B_ROW), "side": "r", "lines": ["The path", "integral"], "level": "fields",
                 "where": "Quantum mechanics, from the size of an atom downward: wherever an amplitude is a sum over histories."},
    "particles": {"at": (484, B_ROW), "side": "l", "lines": ["Particles and", "scattering"], "level": "fields",
                  "where": "Particles as they are met in collisions, from the size of a proton, 10^-15 metres, inward."},
    "renormalization": {"at": (590, M_ROW), "side": "r", "lines": ["Renormalization"], "level": "fields",
                        "where": "Where the corrections from short distances first matter, from 10^-12 metres inward."},
    "flow": {"at": (716, A_ROW), "side": "r", "lines": ["The flow"], "level": "fields",
             "where": "The passage from one scale to the next. It was first understood in matter near a critical point, at about a thousandth of a millimetre."},
    "gauge": {"at": (512, A_ROW), "side": "r", "lines": ["Gauge fields"], "level": "fields",
              "where": "The fields that carry the forces, from the size of a proton, 10^-15 metres, down to the reach of the weak force at 10^-18."},
    "standard-model": {"at": (436, A_ROW), "side": "l", "lines": ["The Standard", "Model"], "level": "fields",
                       "where": "The fields nature uses, at the smallest sizes yet reached: 10^-18 metres and a little below."},
    "geometry": {"at": (566, GROUND + 48), "side": "r", "lines": ["Geometry", "& topology"], "under": True, "level": None,
                 "where": "Mathematics. It has no size, level or date of its own, and the other plates are written in it."},
}
# mathematics, under the ground: where its name is set
UNDER_NAME = {"name": "Mathematics", "blurb": "true at every size, level and date", "x": X0 + 18}
