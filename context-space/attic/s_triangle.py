"""Study B. The impossible triangle.

The classic three-piece figure, drawn on a triangular lattice. Each piece is one world: it makes one
side of the triangle, then turns the corner and runs along the inside of the next side.
"""
import math

from hand import esc, f, name, svg_open, t

N = 11           # the outer triangle is N lattice units along a side; each strip is one unit deep
U = 23.0
X0, Y0 = 53.5, 234.0
R3 = math.sqrt(3) / 2


def scr(p, q):
    return X0 + (p + q / 2.0) * U, Y0 - q * R3 * U


def rot(pq):
    p, q = pq
    return (N - p - q, p)


def poly(pts, cls):
    return '<path class="%s" d="M%sZ"/>' % (cls, "L".join("%s %s" % (f(x), f(y)) for x, y in (scr(*pq) for pq in pts)))


def figure():
    W, H = 360, 298
    A = [(1, 0), (N - 1, 0), (N - 1, 1), (N - 2, 1), (2, N - 3), (2, N - 4), (N - 3, 1), (1, 1)]
    B = [rot(v) for v in A]
    C = [rot(v) for v in B]
    o = [svg_open(W, H, "An impossible triangle in three pieces. Each piece is one world. It makes one side of the triangle, then turns the corner and runs underneath the next side. A ladder runs along each side, and the last rung of one ladder meets the first rung of the next at every corner.")]
    o.append(poly(A, "face f-mat") + poly(B, "face f-mind") + poly(C, "face f-math"))

    # rungs along the outer arm of each piece
    def rungs(turns, cls):
        d = []
        for i in range(1, 5):
            p = 1 + i * (N - 2) / 5.0
            a, b = (p, 0), (p, 1)
            for _ in range(turns):
                a, b = rot(a), rot(b)
            (xa, ya), (xb, yb) = scr(*a), scr(*b)
            d.append("M%s %sL%s %s" % (f(xa), f(ya), f(xb), f(yb)))
        return '<g class="%s"><path class="ln hair" d="%s"/></g>' % (cls, "".join(d))

    o.append(rungs(0, "k-mat") + rungs(1, "k-mind") + rungs(2, "k-math"))

    # the first and last rung of each ladder, named
    bl, br, top = scr(1, 0), scr(N - 1, 0), scr(1, N - 1)
    o.append('<g class="k-mat">%s%s%s</g>' % (
        t(bl[0] + 2, Y0 + 15, "fields", "it kt"),
        t(br[0] - 2, Y0 + 15, "brains", "it kt", "end"),
        name(W / 2.0, Y0 + 36, "Physical world", "what is there", "middle", 11.5, "kt")))
    rb, rt = scr(N - 1, 1), scr(1, N - 1)
    o.append('<g class="k-mind">%s%s%s</g>' % (
        t(rb[0] + 9, rb[1] - 3, "sensation", "it kt"),
        t(rt[0] + 12, rt[1] + 9, "reason", "it kt"),
        name(258, Y0 - 114, "Mind", "what is felt", None, 11.5, "kt")))
    lt, lb = scr(0, N - 1), scr(0, 1)
    o.append('<g class="k-math">%s%s%s</g>' % (
        t(lt[0] - 12, lt[1] + 9, "logic", "it kt", "end"),
        t(lb[0] - 9, lb[1] - 3, "bundles", "it kt", "end"),
        name(102, Y0 - 114, "Mathematics", "what must be so", "end", 11.5, "kt")))
    o.append("</svg>")
    return {"svg": "".join(o)}
