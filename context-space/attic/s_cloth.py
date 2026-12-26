"""Study E. The mesh as cloth.

Whatever people make has a carrier and a meaning. The carriers are the warp, rising from matter. The
meanings are the weft, coming across from mind. A made thing is a crossing of one with the other.
"""
from hand import esc, f, name, svg_open, t

W, H = 360, 356
XS = [88.0, 158.0, 228.0, 298.0]
YS = [58.0, 122.0, 186.0, 250.0]
LEFT, FLOOR, TOP, RIGHT = 64.0, 290.0, 26.0, 340.0
CARRIERS = ["paper", "metal", "stone", "sound"]
MEANINGS = ["a story", "a worth", "a rule", "a memory"]
THINGS = [  # [carrier][meaning]
    ["a novel", "a banknote", "a law", "a diary"],
    [None, "a coin", "a crown", "a medal"],
    ["a statue", None, None, "a memorial"],
    ["a song", None, "an oath", "an anthem"],
]


def figure():
    o = [svg_open(W, H, "A piece of cloth. Four upright threads rise from matter: paper, metal, stone and sound. Four threads cross them from mind: a story, a worth, a rule and a memory. Each crossing is a made thing, such as a novel where paper crosses a story, a coin where metal crosses a worth, and a song where sound crosses a story.")]
    weft = "".join("M%s %sH%s" % (f(LEFT), f(y), f(RIGHT)) for y in YS)
    warp = "".join("M%s %sV%s" % (f(x), f(FLOOR), f(TOP)) for x in XS)
    over = "".join("M%s %sH%s" % (f(x - 10), f(y), f(x + 10)) for i, x in enumerate(XS) for j, y in enumerate(YS) if (i + j) % 2)
    band = '<g class="%s"><path class="case" d="%s"/><path class="ribbon" d="%s"/><path class="rin" d="%s"/></g>'
    o.append(band % ("k-mind", weft, weft, weft))
    o.append(band % ("k-mat", warp, warp, warp))
    o.append(band % ("k-mind", over, over, over))
    # the two beams the threads come from
    o.append('<g class="k-mat"><path class="ln frame" d="M%s %sH%s"/></g>' % (f(LEFT), f(FLOOR), f(RIGHT)))
    o.append('<g class="k-mind"><path class="ln frame" d="M%s %sV%s"/></g>' % (f(LEFT), f(TOP), f(FLOOR)))
    for i, x in enumerate(XS):
        o.append(t(x, FLOOR + 15, CARRIERS[i], "it2 k-mat kt", "middle"))
    o.append('<g class="k-mind">%s</g>' % "".join(t(LEFT - 7, y + 3.4, MEANINGS[j], "it2 kt", "end") for j, y in enumerate(YS)))
    for i, x in enumerate(XS):
        for j, y in enumerate(YS):
            if THINGS[i][j]:
                o.append(t(x + 7, y + 18, esc(THINGS[i][j]), "rm"))
    o.append('<g class="k-mat">%s</g>' % name((LEFT + RIGHT) / 2, FLOOR + 40, "Matter", "what a thing is made of", "middle", 11.5, "kt"))
    o.append('<g class="k-mind">%s</g>' % name(10, 16, "Mind", None, None, 11.5, "kt"))
    o.append('<g class="k-mind">%s</g>' % t(46, 16, "what a thing means", "it kt"))
    o.append("</svg>")
    return {"svg": "".join(o)}
