"""Three ways to put a home page together from the studies, drawn as three small pages."""
import math

from hand import Mountain, f, net, svg_open, t

W, H = 360, 212
R3 = math.sqrt(3) / 2


def mini_mountain(x, y, w, h, cls="k-mat"):
    """A small mountain standing on the bottom edge of a box, its summit right of centre."""
    g = y + h
    tops = [g - h * v for v in (0.3, 0.48, 0.66, 0.84, 1.0)]
    xs = [0, 0.4, 0.52, 0.59, 0.65, 0.7, 0.77, 0.8, 0.88, 0.92, 0.97, 1.0]
    ks = [0, 0, 1, 2, 3, 4, 4, 3, 3, 2, 1, 0]
    mt = Mountain([(x + w * a, tops[k]) for a, k in zip(xs, ks)], g)
    return '<g class="%s"><path class="cwash" d="%s"/><path class="ln hair" d="%sV%sH%sZ"/></g>' % (cls, mt.outline(), mt.skyline(), f(g), f(x)), (x + w * 0.7, x + w * 0.77, tops[4])


def mini_chart(x, y, w, h):
    sky_h = h * 0.24
    m, (b0, b1, ys) = mini_mountain(x, y + h * 0.5, w, h * 0.5)
    th, ar, _ = net(b0, b1, ys, x + w * 0.38, x + w * 0.98, y + sky_h, threads=4, arcs=3)
    return ('<g class="k-mind"><rect class="region" x="%s" y="%s" width="%s" height="%s" rx="3"/></g>' % (f(x + w * 0.08), f(y), f(w * 0.92), f(sky_h)) +
            '<g class="k-math"><rect class="region" x="%s" y="%s" width="%s" height="%s" rx="1.5"/><path class="ln hair" d="M%s %sH%sV%s"/></g>' % (
                f(x + w * 0.13), f(y + sky_h * 0.3), f(w * 0.3), f(sky_h * 0.5), f(x + w * 0.13), f(y + sky_h * 0.55), f(x), f(y + h)) +
            '<path class="ln hair" d="%s"/><g class="k-mind"><path class="ln hair" d="%s"/></g>' % (th, ar) + m)


def mini_tribar(cx, cy, side):
    n, u = 11, side / 11.0
    x0, y0 = cx - side / 2, cy + side * R3 / 2 - u * 0.6

    def scr(p, q):
        return x0 + (p + q / 2.0) * u, y0 - q * R3 * u

    def rot(pq):
        return (n - pq[0] - pq[1], pq[0])

    a = [(1, 0), (n - 1, 0), (n - 1, 1), (n - 2, 1), (2, n - 3), (2, n - 4), (n - 3, 1), (1, 1)]
    b = [rot(v) for v in a]
    c = [rot(v) for v in b]
    out = ""
    for pts, cls in ((a, "f-mat"), (b, "f-mind"), (c, "f-math")):
        out += '<path class="face thin %s" d="M%sZ"/>' % (cls, "L".join("%s %s" % (f(px), f(py)) for px, py in (scr(*v) for v in pts)))
    return out


def mini_goin(x, y, w, h):
    out, cls = "", ["k-mat", "k-mind", "k-math"]
    bx, by, bw, bh = x, y, w, h
    for i in range(4):
        m, (b0, b1, ys) = mini_mountain(bx, by + bh * 0.56, bw, bh * 0.44, cls[i % 3])
        out += m
        nx, ny, nw, nh = bx + bw * 0.46, by + bh * 0.03, bw * 0.5, bh * 0.5
        out += '<g class="%s"><rect class="window thin" x="%s" y="%s" width="%s" height="%s" rx="2"/></g>' % (cls[(i + 1) % 3], f(nx), f(ny), f(nw), f(nh))
        if i == 0:
            th, ar, _ = net(b0, b1, ys, nx + 2, nx + nw - 2, ny + nh, threads=3, arcs=2)
            out += '<path class="ln hair" d="%s"/>' % th
        bx, by, bw, bh = nx, ny, nw, nh
    return out


def mini_mix(cx, cy, side):
    pm, pn, pt = (cx - side / 2, cy + side * R3 / 2), (cx + side / 2, cy + side * R3 / 2), (cx, cy - side * R3 / 2)

    def at(m, n, tt):
        return m * pm[0] + n * pn[0] + tt * pt[0], m * pm[1] + n * pn[1] + tt * pt[1]

    out = ""
    for cls, mk in (("k-mat", lambda v: (at(v, 1 - v, 0), at(v, 0, 1 - v))), ("k-mind", lambda v: (at(1 - v, v, 0), at(0, v, 1 - v))),
                    ("k-math", lambda v: (at(1 - v, 0, v), at(0, 1 - v, v)))):
        d = ""
        for v in (0.4, 0.6, 0.8):
            (xa, ya), (xb, yb) = mk(v)
            d += "M%s %sL%s %s" % (f(xa), f(ya), f(xb), f(yb))
        out += '<g class="%s"><path class="ln hair" d="%s"/></g>' % (cls, d)
    out += '<path class="ln hair" d="M%s %sL%s %sL%s %sZ"/>' % (f(pm[0]), f(pm[1]), f(pn[0]), f(pn[1]), f(pt[0]), f(pt[1]))
    return out


def figure():
    o = [svg_open(W, H, "Three small pages. The first holds one chart with a sky. The second holds the impossible triangle with the chart under it. The third holds the nested mountain you can go into, with the triangle of mixtures under it.")]
    pw, ph, gap = 104.0, 170.0, 24.0
    xs = [0.0, pw + gap, 2 * (pw + gap)]
    for x in xs:
        o.append('<rect class="sheet" x="%s" y="6" width="%s" height="%s" rx="5"/>' % (f(x + 0.5), f(pw - 1), f(ph)))
    # 1: the chart alone
    o.append('<path class="rule-hi" d="M%s 20H%s"/>' % (f(xs[0] + 10), f(xs[0] + pw - 10)))
    o.append(mini_chart(xs[0] + 9, 32, pw - 18, 128))
    # 2: the triangle, then the chart
    o.append(mini_tribar(xs[1] + pw / 2, 44, 62))
    o.append('<path class="rule-hi" d="M%s 88H%s"/>' % (f(xs[1] + 10), f(xs[1] + pw - 10)))
    o.append(mini_chart(xs[1] + 9, 96, pw - 18, 70))
    # 3: one world at a time, then the index
    o.append(mini_goin(xs[2] + 9, 14, pw - 18, 96))
    o.append(mini_mix(xs[2] + pw / 2, 142, 52))
    for x, lab in zip(xs, ("One chart", "Emblem, chart", "World by world")):
        o.append(t(x + pw / 2, ph + 24, lab, "cap small", "middle"))
    o.append("</svg>")
    return {"svg": "".join(o)}
