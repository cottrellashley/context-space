"""Study D. Every subject is a mixture.

A triangle with one world at each corner. Three families of lines, one per world, each strongest at
its own corner and gone by the far side. Along an edge two families cross, which is a mesh; in the
middle all three do. A subject sits where its mixture is.
"""
from hand import Keep, disc, esc, f, name, svg_open, t, tw

W, H = 360, 338
PM, PN, PT = (45.0, 284.0), (315.0, 284.0), (180.0, 284.0 - 233.83)


def at(m, n, tt):
    s = m + n + tt
    m, n, tt = m / s, n / s, tt / s
    return m * PM[0] + n * PN[0] + tt * PT[0], m * PM[1] + n * PN[1] + tt * PT[1]


def figure():
    o = [svg_open(W, H, "A triangle with the physical world, mind and mathematics at its corners. Lines of three colours cross it, each colour strongest at its own corner. Subjects are placed by how much of each world they hold: field theory on the edge between mathematics and the physical world, history on the edge between the physical world and mind, music in the middle.")]
    keep = Keep("d-keep", W, H)
    marks = []

    def place(m, n, tt, label, kind, side, numeral=None, dx=0):
        x, y = at(m, n, tt)
        r = {"plate": 9.5, "planned": 6.5, "dot": 2.2}[kind]
        keep.disc(x, y, r)
        if kind == "dot":
            marks.append('<circle class="dot" cx="%s" cy="%s" r="2.2"/>' % (f(x), f(y)))
        else:
            marks.append(disc(x, y, r, numeral, kind == "planned"))
        cls = "rm" if kind != "dot" else "it"
        kk = "rm" if kind != "dot" else "it"
        if side == "r":
            marks.append(t(x + r + 5 + dx, y + 3.4, esc(label), cls))
            keep.text(x + r + 5 + dx, y + 3.4, label, kk)
        elif side == "l":
            marks.append(t(x - r - 5 - dx, y + 3.4, esc(label), cls, "end"))
            keep.text(x - r - 5 - dx, y + 3.4, label, kk, "end")
        elif side == "b":
            marks.append(t(x, y + r + 12, esc(label), cls, "middle"))
            keep.text(x, y + r + 12, label, kk, "middle")
        else:
            marks.append(t(x, y - r - 5, esc(label), cls, "middle"))
            keep.text(x, y - r - 5, label, kk, "middle")

    place(0.04, 0.08, 0.88, "Geometry & topology", "plate", "r", "II")
    place(0.45, 0.03, 0.52, "Field theory", "plate", "l", "I")
    place(0.55, 0.03, 0.42, "quantum mechanics", "planned", "l")
    place(0.63, 0.04, 0.33, "general relativity", "planned", "l")
    place(0.86, 0.05, 0.09, "biology", "planned", "l", None, 4)
    place(0.62, 0.33, 0.05, "neuroscience", "planned", "b")
    place(0.33, 0.62, 0.05, "history", "planned", "b")
    place(0.38, 0.37, 0.25, "economics", "planned", "r")
    place(0.21, 0.40, 0.39, "music", "dot", "r")
    place(0.02, 0.45, 0.53, "logic", "dot", "r")
    place(0.06, 0.88, 0.06, "poetry", "dot", "r", None, 14)

    o.append("<defs>%s</defs>" % keep.svg())
    fam = []
    steps = [i / 12.0 for i in range(1, 12)]
    for cls, mk in (("k-mat", lambda v: (at(v, 1 - v, 0), at(v, 0, 1 - v))),
                    ("k-mind", lambda v: (at(1 - v, v, 0), at(0, v, 1 - v))),
                    ("k-math", lambda v: (at(1 - v, 0, v), at(0, 1 - v, v)))):
        lines = []
        for v in steps:
            (xa, ya), (xb, yb) = mk(v)
            lines.append('<path class="ln" d="M%s %sL%s %s" style="opacity:%s;stroke-width:%s"/>' % (
                f(xa), f(ya), f(xb), f(yb), round(0.06 + 0.94 * v ** 1.6, 2), round(0.55 + 0.75 * v, 2)))
        fam.append('<g class="%s">%s</g>' % (cls, "".join(lines)))
    o.append("<g%s>%s</g>" % (keep.ref(), "".join(fam)))
    o.append('<path class="ln hair edge" d="M%s %sL%s %sL%s %sZ"/>' % (f(PM[0]), f(PM[1]), f(PN[0]), f(PN[1]), f(PT[0]), f(PT[1])))
    o.append("".join(marks))
    o.append('<g class="k-math">%s</g>' % name(PT[0], PT[1] - 20, "Mathematics", None, "middle", 11.5, "kt"))
    o.append('<g class="k-mat">%s</g>' % name(PM[0] - 25, PM[1] + 44, "Physical world", None, None, 11.5, "kt"))
    o.append('<g class="k-mind">%s</g>' % name(PN[0] + 25, PN[1] + 44, "Mind", None, "end", 11.5, "kt"))
    o.append(t(70, 228, "The laws", "cap edgecap", "end") + t(180, 328, "Culture", "cap edgecap", "middle") + t(290, 228, "Proof", "cap edgecap"))
    o.append("</svg>")
    return {"svg": "".join(o)}
