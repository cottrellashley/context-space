"""Study H. Where the loop is cut.

Left whole, the loop has no ground: each world lies inside the next, without end. Cut it in one of
three places and it unrolls into three rings, with one world as the ground of the other two.
"""
from hand import f, name, svg_open, t

W, H = 360, 398
ORDER = ["math", "mat", "mind"]          # from the outside in: mathematics holds the physical world, which holds mind
NAMES = {"mat": "physical world", "mind": "mind", "math": "mathematics"}


def rings(cx, cy, first, radii):
    out = []
    i = ORDER.index(first)
    for n, r in enumerate(radii):
        out.append('<circle class="face f-%s" cx="%s" cy="%s" r="%s"/>' % (ORDER[(i + n) % 3], f(cx), f(cy), f(r)))
    return "".join(out)


def figure():
    o = [svg_open(W, H, "Four pictures of rings. In the first the rings never end: mathematics holds the physical world, which holds mind, which holds mathematics again, inward and outward for ever. In the other three the loop is cut once, leaving three rings: the physical world outermost, mind outermost, or mathematics outermost.")]
    cells = [(95.0, 84.0), (265.0, 84.0), (95.0, 262.0), (265.0, 262.0)]
    # the loop, whole
    cx, cy = cells[0]
    rad = [124.0]
    while rad[-1] > 2.4:
        rad.append(rad[-1] * 0.72)
    o.append('<defs><clipPath id="h-tile"><rect x="%s" y="%s" width="132" height="132" rx="3"/></clipPath></defs>' % (f(cx - 66), f(cy - 66)))
    o.append('<g clip-path="url(#h-tile)"><rect class="face f-mind" x="%s" y="%s" width="132" height="132"/>%s</g>' % (f(cx - 66), f(cy - 66), rings(cx, cy, "math", rad)))
    o.append('<rect class="ln tile" x="%s" y="%s" width="132" height="132" rx="3"/>' % (f(cx - 66), f(cy - 66)))
    o.append(name(cx, cy + 86, "No ground", "the loop, left whole", "middle", 11.5))
    # the three cuts
    for (cx, cy), first, cap, gloss in [(cells[1], "mat", "Matter first", "physicalism"), (cells[2], "mind", "Mind first", "idealism"),
                                        (cells[3], "math", "Mathematics first", "Platonism")]:
        o.append(rings(cx, cy, first, [64.0, 43.0, 21.0]))
        o.append(name(cx, cy + 86, cap, gloss, "middle", 11.5))
    # which ink is which
    x = 30.0
    for k in ("mat", "mind", "math"):
        o.append('<circle class="face f-%s" cx="%s" cy="%s" r="5.5"/>' % (k, f(x), f(H - 12)) + t(x + 10, H - 8.5, NAMES[k], "rm"))
        x += 34 + len(NAMES[k]) * 5.4
    o.append("</svg>")
    return {"svg": "".join(o)}
