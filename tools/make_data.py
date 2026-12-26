"""Write src/data.json: the original course data, the reading order of each part, and the map.

The map is composed twice, wide (the course flows left to right) and tall (top to bottom, for a phone).
For each composition this script computes, from hand-placed points:
  * the arrows (one smooth curve per prerequisite, trimmed at the discs, arrowhead mid-line),
  * where each label can sit without touching an arrow, a disc or another label,
  * the fine streamlines of the flow the arrows make together.
The page only draws what is computed here.

usage: python3 tools/make_data.py content/course.json src/data.json [debug.svg]
"""
import json, math, os, random, re, sys
from fontTools.ttLib import TTFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import geometry_data as G
import weave_data as W
import atlas_data as A

orig, out = sys.argv[1], sys.argv[2]
d = json.load(open(orig, encoding="utf-8"))
LESSONS_DIR = os.path.join(os.path.dirname(os.path.abspath(out)), "lessons")

ORDER = {
    "hist": ["paths", "gaussian", "fermions", "fields", "euclid", "instantons"],
    "pert": ["zerod", "diagrams", "effective-action", "loops"],
    "inf": ["divergences", "power-counting", "regularization"],
    "ren": ["renormalization-idea", "counterterms", "running", "callan-symanzik", "birkhoff"],
    "flow": ["wilson", "block-spins", "fixed-points", "eft", "asymptotic-freedom"],
    "geo": ["connections", "gauge-fixing", "anomalies", "topology", "theory-space"],
}
ORDER.update(W.ORDER)
ORDER.update(A.ORDER)
for nid, part in A.MOVES.items():
    next(n for n in d["nodes"] if n["id"] == nid)["region"] = part
PLATE_OF = {part: pl["id"] for pl in A.PLATES for part in pl["parts"]}
for r in d["regions"]:
    r["order"] = ORDER[r["id"]]
    r["plate"] = PLATE_OF[r["id"]]
    if r["id"] in A.PART_NAMES: r["name"], r["blurb"] = A.PART_NAMES[r["id"]]

# ---------------- the second plate: geometry and topology (tools/geometry_data.py) ----------------
for r in G.REGIONS:
    d["regions"].append(dict(r, plate=PLATE_OF[r["id"]]))
_lec = {str(l["num"]): l for l in d["books"]["schuller"]["lectures"]}
_chap = {str(c["num"]): c for c in d["books"]["nakahara"]["chapters"]}
_items = {it["key"]: it for it in d["library"]["items"]}
written = []
for g in G.NODES:
    node = {"id": g["id"], "title": g["title"], "region": g["region"], "short": g["short"], "needs": g["needs"],
            "keywords": g["keywords"], "feeds": g["feeds"], "plan": g["plan"],
            "books": [{"book": "nakahara", "n": n, "why": why} for n, why in g["nk"]] + [{"book": "schuller", "n": n, "why": why} for n, why in g["sc"]]}
    lesson = os.path.join(LESSONS_DIR, g["id"] + ".html")
    if os.path.exists(lesson):
        node["sims"] = re.findall(r'data-sim="([^"]+)"', open(lesson, encoding="utf-8").read())
        written.append(g["id"])
    d["nodes"].append(node)
    for n, _ in g["nk"]:
        if g["id"] not in _chap[n]["nodes"]: _chap[n]["nodes"].append(g["id"])
    rd = []
    for n, _ in g["sc"]:
        if g["id"] not in _lec[n]["nodes"]: _lec[n]["nodes"].append(g["id"])
        notes = _lec[n].get("notes")
        if notes:
            rd.append({"key": notes["key"], "where": f"Ch. {n} {_lec[n]['title']}", "page": notes["page"], "why": f"The written notes of Lecture {n}."})
    for key, sec, why in G.READINGS.get(g["id"], []):
        ent = next(t for t in _items[key]["toc"] if str(t["num"]) == sec)
        rd.append({"key": key, "where": f"§{sec} {ent['title']}", "page": ent["page"], "why": why})
    if rd: d["library"]["readings"][g["id"]] = rd
d["routes"] += [dict(r) for r in G.ROUTES]
print(f"geometry plate: {len(G.NODES)} ideas, {len(written)} written:", ", ".join(written) or "none yet")
# ---------------- the weave: ideas added from the Library's chapters (tools/weave_data.py) ----------------
EDGES_BEFORE = [(p, n["id"]) for n in d["nodes"] for p in n.get("needs", [])]
_ids = [n["id"] for n in d["nodes"]]
for wv in W.NODES:
    node = {"id": wv["id"], "title": wv["title"], "region": wv["region"], "short": wv["short"], "needs": list(wv["needs"]),
            "keywords": wv["keywords"], "books": [dict(b) for b in wv["books"]], "woven": True}
    lesson = os.path.join(LESSONS_DIR, wv["id"] + ".html")
    if os.path.exists(lesson):
        node["sims"] = re.findall(r'data-sim="([^"]+)"', open(lesson, encoding="utf-8").read())
    d["nodes"].append(node)   # at the end: the plates are composed in the order of this list, and the old ideas keep their places
    for b in wv["books"]:
        if b["book"] == "nakahara" and wv["id"] not in _chap[str(b["n"])]["nodes"]: _chap[str(b["n"])]["nodes"].append(wv["id"])
    d["library"]["readings"][wv["id"]] = [{"key": k, "where": where, "page": page, "why": why} for k, where, page, why in wv["readings"]]
for nid, extra in W.READINGS.items():
    have = {(r["key"], r["where"]) for r in d["library"]["readings"].setdefault(nid, [])}
    d["library"]["readings"][nid] += [{"key": k, "where": where, "page": page, "why": why} for k, where, page, why in extra if (k, where) not in have]
for nid, needs in W.NEEDS.items():
    next(n for n in d["nodes"] if n["id"] == nid)["needs"] = list(needs)
for rid, ins in W.ROUTE_INSERT.items():
    route = next(r for r in d["routes"] if r["id"] == rid)
    for new, before in ins:
        if new not in route["nodes"]: route["nodes"].insert(route["nodes"].index(before), new)
for it in d["library"]["items"]:
    if it["key"] in W.SHORT: it["short"] = W.SHORT[it["key"]]
_known = {it["key"] for it in d["library"]["items"]}
for nid, rs in d["library"]["readings"].items():
    for r in rs:
        if r["key"] not in _known: raise SystemExit(f"reading for {nid} names an unknown source {r['key']}")
# local copies are shown as ~/…; keep the page's data free of the home folder's name too
import re as _re
for it in d.get("library", {}).get("items", []):
    if isinstance(it.get("local"), str):
        it["local"] = _re.sub(r"^/(?:home|Users)/[^/]+", "~", it["local"])
NEEDS = {n["id"]: [p for p in n.get("needs", [])] for n in d["nodes"]}
EDGES = [(p, nid) for nid, ps in NEEDS.items() for p in ps]

LINES = {g["id"]: g["lines"] for g in G.NODES}
LINES.update({
    "paths": ["Sum over", "histories"], "gaussian": ["Gaussian integrals", "& Wick"], "fermions": ["Grassmann", "variables"],
    "fields": ["Free fields"], "euclid": ["Imaginary time"], "instantons": ["Tunnelling &", "instantons"],
    "zerod": ["QFT in zero", "dimensions"], "diagrams": ["Feynman", "diagrams"], "effective-action": ["The effective", "action"],
    "loops": ["Loops and \u0127"], "divergences": ["Where infinities", "come from"], "power-counting": ["Power counting"],
    "regularization": ["Regularization"], "renormalization-idea": ["The idea of", "renormalization"], "counterterms": ["Counterterms"],
    "running": ["Running", "couplings"], "callan-symanzik": ["Callan\u2013Symanzik", "equation"], "birkhoff": ["The Connes\u2013Kreimer", "picture"],
    "wilson": ["Wilson\u2019s idea"], "block-spins": ["Block spins"], "fixed-points": ["Fixed points &", "universality"],
    "eft": ["Effective", "field theory"], "asymptotic-freedom": ["Asymptotic", "freedom"],
    "connections": ["Gauge fields are", "connections"], "gauge-fixing": ["Integrating over", "gauge orbits"], "anomalies": ["Anomalies"],
    "topology": ["Winding and", "\u03b8-vacua"], "theory-space": ["The geometry of", "theory space"],
})
LINES_BEFORE = dict(LINES)
LINES.update({wv["id"]: wv["lines"] for wv in W.NODES})
LINES.update(W.LINES)
ONE_LINE = {k: [" ".join(v)] for k, v in LINES.items()}

# ---------------- text metrics (the small cut of Latin Modern, as on the page) ----------------
_f = TTFont(os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts", "lmroman8-regular.otf"))
_cm, _hm = _f.getBestCmap(), _f["hmtx"]
def text_w(s, px):
    return sum((_hm[_cm[ord(c)]][0] if ord(c) in _cm else 520) for c in s) * px / 1000.0

DEBUG = sys.argv[3].split(",") if len(sys.argv) > 3 else []
R, FS, LH = 15.5, 14, 16
LEAN = 0.04   # how far an arrow leans toward its target as it leaves a disc (0: leaves square)

# ---------------- curves ----------------
def bez(a, c1, c2, b, t):
    m = 1 - t
    return (m**3 * a[0] + 3 * m * m * t * c1[0] + 3 * m * t * t * c2[0] + t**3 * b[0],
            m**3 * a[1] + 3 * m * m * t * c1[1] + 3 * m * t * t * c2[1] + t**3 * b[1])
def bez_d(a, c1, c2, b, t):
    m = 1 - t
    return (3 * m * m * (c1[0] - a[0]) + 6 * m * t * (c2[0] - c1[0]) + 3 * t * t * (b[0] - c2[0]),
            3 * m * m * (c1[1] - a[1]) + 6 * m * t * (c2[1] - c1[1]) + 3 * t * t * (b[1] - c2[1]))

def edge_curve(A, B, flow, bend=None):
    dx, dy = B[0] - A[0], B[1] - A[1]
    if bend:
        return A, (A[0] + bend[0], A[1] + bend[1]), (B[0] + bend[2], B[1] + bend[3]), B
    if flow == "x":   # leave to the right, arrive from the left, leaning a little toward the target
        k = max(34.0, 0.56 * abs(dx))
        return A, (A[0] + k, A[1] + LEAN * dy), (B[0] - k, B[1] - LEAN * dy), B
    k = max(30.0, 0.5 * abs(dy))
    return A, (A[0] + LEAN * dx, A[1] + k), (B[0] - LEAN * dx, B[1] - k), B

def edge_geometry(A, B, flow, bend=None):
    a, c1, c2, b = edge_curve(A, B, flow, bend)
    t0, t1 = 0.0, 1.0
    while t0 < 0.6 and math.dist(bez(a, c1, c2, b, t0), A) < R + 2: t0 += 0.005
    while t1 > 0.4 and math.dist(bez(a, c1, c2, b, t1), B) < R + 3.5: t1 -= 0.005
    pts = [bez(a, c1, c2, b, t0 + (t1 - t0) * i / 32) for i in range(33)]
    tm = t0 + (t1 - t0) * 0.55
    m = bez(a, c1, c2, b, tm); dm = bez_d(a, c1, c2, b, tm)
    L = math.hypot(*dm) or 1; ux, uy = dm[0] / L, dm[1] / L
    hx, hy = m[0] + ux * 4.5, m[1] + uy * 4.5
    head = (f"M{hx:.1f} {hy:.1f}L{hx - ux * 9 - uy * 3.6:.1f} {hy - uy * 9 + ux * 3.6:.1f}"
            f"L{hx - ux * 6.6:.1f} {hy - uy * 6.6:.1f}L{hx - ux * 9 + uy * 3.6:.1f} {hy - uy * 9 - ux * 3.6:.1f}Z")
    dpath = "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in pts)
    return {"pts": pts, "d": dpath, "h": head, "curve": (a, c1, c2, b)}

# ---------------- labels ----------------
ANCHORS = ["b", "t", "r", "l", "se", "sw", "ne", "nw"]
PREF = {"b": 0.0, "t": 0.6, "r": 0.4, "l": 1.2, "se": 1.6, "sw": 1.8, "ne": 2.0, "nw": 2.2}
def label_box(x, y, lines, anchor, dx=0, dy=0):
    """Return (x0, y0, x1, y1), text-anchor, x of the anchor, baseline of the first line."""
    w = max(text_w(s, FS) for s in lines); h = LH * len(lines)
    asc = 10.5   # cap height above the baseline, roughly
    if anchor == "b":   ax, tx, top = "middle", x, y + R + 6
    elif anchor == "t": ax, tx, top = "middle", x, y - R - 6 - h + 3
    elif anchor == "r": ax, tx, top = "start", x + R + 8, y - h / 2 + 1
    elif anchor == "l": ax, tx, top = "end", x - R - 8, y - h / 2 + 1
    elif anchor == "se": ax, tx, top = "start", x + 12, y + 13
    elif anchor == "sw": ax, tx, top = "end", x - 12, y + 13
    elif anchor == "ne": ax, tx, top = "start", x + 12, y - 13 - h + 3
    else:               ax, tx, top = "end", x - 12, y - 13 - h + 3
    tx += dx; top += dy
    x0 = tx - w / 2 if ax == "middle" else tx if ax == "start" else tx - w
    return (x0, top, x0 + w, top + h - 3), ax, tx, top + asc + 1.5

def seg_hits_box(p, q, box, pad):
    x0, y0, x1, y1 = box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad
    # sample along the segment: segments are short
    n = max(2, int(math.dist(p, q) / 3))
    for i in range(n + 1):
        x = p[0] + (q[0] - p[0]) * i / n; y = p[1] + (q[1] - p[1]) * i / n
        if x0 <= x <= x1 and y0 <= y <= y1: return True
    return False

def candidates():
    out = []
    for a in ANCHORS:
        if a in ("b", "t"): nudges = [(0, 0), (-14, 0), (14, 0), (-26, 0), (26, 0), (0, 5 if a == "b" else -5)]
        elif a in ("r", "l"): nudges = [(0, 0), (0, -9), (0, 9), (0, -17), (0, 17)]
        else: nudges = [(0, 0), (0, 6 if a[0] == "s" else -6)]
        for nd in nudges: out.append((a, nd[0], nd[1]))
    return out
CANDS = candidates()

def place_labels(L, edges_geo, prefer, lines_of, seed=7):
    nodes, W, H = L["nodes"], L["w"], L["h"]
    rng = random.Random(seed)
    fixed = L.get("labs", {})
    choice = {nid: (fixed.get(nid, prefer), 0, 0) if not isinstance(fixed.get(nid), tuple) else fixed[nid] for nid in nodes}
    def cost(nid, cand, others):
        anchor, ndx, ndy = cand
        x, y = nodes[nid]
        box, *_ = label_box(x, y, lines_of(nid), anchor, ndx, ndy)
        c = PREF[anchor] + (0 if anchor == prefer else 0.35) + 0.03 * (abs(ndx) + abs(ndy))
        if box[0] < 8 or box[2] > W - 8 or box[1] < 8 or box[3] > H - 6: c += 400
        for g in edges_geo.values():
            pts = g["pts"]
            hits = sum(1 for i in range(len(pts) - 1) if seg_hits_box(pts[i], pts[i + 1], box, 3.0))
            c += 60 * hits
        for oid, (ox, oy) in nodes.items():
            if oid == nid: continue
            cx = min(max(ox, box[0]), box[2]); cy = min(max(oy, box[1]), box[3])
            dd = math.hypot(ox - cx, oy - cy)
            if dd < R + 4: c += 300
            elif dd < R + 10: c += 6
        for oid, ob in others.items():
            if oid == nid: continue
            ix = min(box[2], ob[2]) - max(box[0], ob[0]) + 8; iy = min(box[3], ob[3]) - max(box[1], ob[1]) + 4
            if ix > 0 and iy > 0: c += 200 + ix * iy * 0.1
        for (px, py, pw, ph) in L.get("keepout", []):
            ix = min(box[2], px + pw) - max(box[0], px); iy = min(box[3], py + ph) - max(box[1], py)
            if ix > 0 and iy > 0: c += 250
        return c
    boxes = {nid: label_box(*nodes[nid], lines_of(nid), *choice[nid])[0] for nid in nodes}
    for _ in range(10):
        ids = list(nodes); rng.shuffle(ids)
        for nid in ids:
            if nid in fixed: continue
            best = min(CANDS, key=lambda cd: cost(nid, cd, boxes))
            choice[nid] = best
            boxes[nid] = label_box(*nodes[nid], lines_of(nid), *best)[0]
    worst = {nid: round(cost(nid, choice[nid], boxes), 1) for nid in nodes}
    for nid in DEBUG:
        if nid in nodes:
            print("   ", nid, sorted(((round(cost(nid, cd, boxes)), cd) for cd in CANDS))[:8])
    return choice, worst

# ---------------- the flow the arrows make ----------------
def streamlines(L, edges_geo, sep=27.0, step=3.0, inside=None, sigma=95.0, base_w=0.22, shortest=70):
    """Evenly spaced streamlines of the field that the arrows induce (each arrow pulls the field along
    itself, more strongly near it), in the manner of Jobard and Lefer."""
    W, H, flow = L["w"], L["h"], L["flow"]
    samples = []
    for g in edges_geo.values():
        pts = g["pts"]
        for i in range(0, len(pts) - 1, 2):
            p, q = pts[i], pts[min(i + 2, len(pts) - 1)]
            ln = math.dist(p, q) or 1
            samples.append((0.5 * (p[0] + q[0]), 0.5 * (p[1] + q[1]), (q[0] - p[0]) / ln, (q[1] - p[1]) / ln))
    base = (1.0, 0.0) if flow == "x" else (0.0, 1.0)
    S2 = 2 * sigma ** 2
    def field(x, y):
        vx, vy = base[0] * base_w, base[1] * base_w
        for sx, sy, ux, uy in samples:
            w = math.exp(-((x - sx) ** 2 + (y - sy) ** 2) / S2)
            vx += w * ux; vy += w * uy
        n = math.hypot(vx, vy) or 1
        return vx / n, vy / n
    cell = sep
    grid = {}
    def near(x, y, dmin):
        cx, cy = int(x // cell), int(y // cell)
        for gx in range(cx - 1, cx + 2):
            for gy in range(cy - 1, cy + 2):
                for (px, py) in grid.get((gx, gy), ()):
                    if (px - x) ** 2 + (py - y) ** 2 < dmin * dmin: return True
        return False
    def add(pts):
        for (x, y) in pts: grid.setdefault((int(x // cell), int(y // cell)), []).append((x, y))
    if inside is None:
        def inside(x, y): return 6 <= x <= W - 6 and 6 <= y <= H - 6
    def trace(x0, y0):
        out = []
        for sgn in (1, -1):
            x, y, pts = x0, y0, []
            for _ in range(900):
                vx, vy = field(x, y)
                mx, my = x + sgn * vx * step * 0.5, y + sgn * vy * step * 0.5
                wx, wy = field(mx, my)
                x, y = x + sgn * wx * step, y + sgn * wy * step
                if not inside(x, y) or near(x, y, sep * 0.55): break
                pts.append((x, y))
            out.append(pts)
        return list(reversed(out[1])) + [(x0, y0)] + out[0]
    lines, queue = [], []
    seeds = [(W * 0.5, H * 0.5)] + [(sep * (i + 0.5), sep * (j + 0.5)) for i in range(int(W / sep)) for j in range(int(H / sep))]
    random.Random(3).shuffle(seeds[1:])
    for sx, sy in seeds:
        if near(sx, sy, sep): continue
        ln = trace(sx, sy)
        if len(ln) * step < shortest: continue
        add(ln); lines.append(ln)
    # keep the lines clear of the discs and thin them to a light polyline
    res = []
    nodes = L["nodes"]
    for ln in lines:
        seg = []
        for (x, y) in ln:
            if any((x - nx) ** 2 + (y - ny) ** 2 < (R + 7) ** 2 for nx, ny in nodes.values()):
                if len(seg) > 8: res.append(seg)
                seg = []
            else: seg.append((x, y))
        if len(seg) > 8: res.append(seg)
    outp = []
    for seg in res:
        thin = seg[::3] + ([seg[-1]] if (len(seg) - 1) % 3 else [])
        dstr = "M" + "L".join(f"{x:.0f} {y:.0f}" for x, y in thin)
        hd = None
        if len(seg) * step > 150:
            i = int(len(seg) * 0.6); (x, y), (px, py) = seg[i], seg[i - 2]
            ln = math.hypot(x - px, y - py) or 1; ux, uy = (x - px) / ln, (y - py) / ln
            hd = f"M{x + ux * 3:.1f} {y + uy * 3:.1f}L{x - ux * 4 - uy * 2.4:.1f} {y - uy * 4 + ux * 2.4:.1f}L{x - ux * 4 + uy * 2.4:.1f} {y - uy * 4 - ux * 2.4:.1f}Z"
        outp.append({"d": dstr, "h": hd})
    return outp

# ---------------- the two compositions ----------------
CX = [70, 176, 280, 380, 478, 576, 676, 780, 890, 1004, 1118, 1236, 1352]
def col(c): return CX[c]
SPINE = 312
WIDE = {
    "w": 1476, "h": 770, "flow": "x",
    "nodes": {
        "paths": (col(0), SPINE + 6), "gaussian": (col(1), SPINE - 8), "euclid": (col(1), 462),
        "fermions": (col(2), 170), "zerod": (col(2), SPINE + 4), "fields": (col(2), 432), "instantons": (col(2), 572),
        "diagrams": (col(3), SPINE - 10), "connections": (col(3), 516),
        "effective-action": (col(4), SPINE + 2), "topology": (col(4), 694),
        "loops": (col(5), SPINE + 10), "gauge-fixing": (col(5), 574),
        "divergences": (col(6), SPINE - 2),
        "power-counting": (col(7), 196), "regularization": (col(7), SPINE + 8),
        "renormalization-idea": (col(8), SPINE - 6),
        "wilson": (col(9), 176), "counterterms": (col(9), SPINE + 6), "anomalies": (col(9), 632),
        "block-spins": (col(10), 122), "running": (col(10), SPINE + 16),
        "fixed-points": (col(11), 190), "asymptotic-freedom": (col(11), SPINE + 30), "callan-symanzik": (col(11), 486), "birkhoff": (col(11), 650),
        "eft": (col(12), 182), "theory-space": (col(12), 408),
    },
    "labs": {}, "nudge": {},
    "parts": {"hist": (36, 58, "start"), "pert": (342, 190, "start"), "inf": (600, 120, "start"), "ren": (968, 256, "start"), "flow": (916, 52, "start"), "geo": (572, 724, "start")},
    "bends": {},
}

WIDE["nodes"].update({wv["id"]: wv["at"] for wv in W.NODES})
WIDE["bends"].update(W.BENDS)
WIDE["added"] = [wv["id"] for wv in W.NODES]

def compose(L, prefer, lines_of, debug=None):
    nodes = L["nodes"]
    geo = {f"{a}>{b}": edge_geometry(nodes[a], nodes[b], L["flow"], L["bends"].get(f"{a}>{b}")) for a, b in EDGES if a in nodes and b in nodes}
    missing = [n["id"] for n in d["nodes"] if n["region"] in L["parts"] and n["id"] not in nodes]
    if missing: raise SystemExit(f"no place on the plate for: {missing}")
    # part names keep clear of labels and arrows
    L["keepout"] = []
    for pid, (px, py, anc) in L["parts"].items():
        reg = next(r for r in d["regions"] if r["id"] == pid)
        w = max(text_w(reg["name"], 15) * 1.22 + 26, text_w(reg.get("blurb", ""), 13.5))
        L["keepout"].append((px if anc == "start" else px - w, py - 14, w, 38))
    for (px, py, pw, ph), pid in zip(L["keepout"], L["parts"]):
        for k, g in geo.items():
            pts = g["pts"]
            if any(seg_hits_box(pts[i], pts[i + 1], (px, py, px + pw, py + ph), 2) for i in range(len(pts) - 1)):
                print(f"  arrow {k} runs through the name of part {pid}")
    for k, g in geo.items():
        a_, b_ = k.split(">")
        for nid, (nx, ny) in nodes.items():
            if nid in (a_, b_): continue
            dmin = min(math.dist(pt, (nx, ny)) for pt in g["pts"])
            if dmin < R + 9: print(f"  arrow {k} passes {dmin:.0f}px from the centre of {nid}")
    added = [nid for nid in nodes if nid in L.get("added", ())]
    if added:
        # The plate was composed before these ideas existed. Place the old labels exactly as they were placed then,
        # keep every one that the new arrows and discs leave alone, and only then find room for the rest.
        Lb = dict(L, nodes={k: v for k, v in nodes.items() if k not in added}, labs={}, bends={})
        geo_b = {f"{a}>{b}": edge_geometry(nodes[a], nodes[b], L["flow"]) for a, b in EDGES_BEFORE if a in Lb["nodes"] and b in Lb["nodes"]}
        before, worst_b = place_labels(Lb, geo_b, prefer, lambda nid: LINES_BEFORE[nid])
        keep = {nid: c for nid, c in before.items() if lines_of(nid) == LINES_BEFORE[nid]}
        _, worst_k = place_labels(dict(L, labs=dict(keep)), geo, prefer, lines_of)
        keep = {nid: c for nid, c in keep.items() if worst_k[nid] < worst_b[nid] + 5}
        L = dict(L, labs=dict(L.get("labs", {}), **keep))
        print(f"  {len(keep)} labels stay where they were; placed again:", sorted(set(nodes) - set(keep)))
    choice, worst = place_labels(L, geo, prefer, lines_of)
    bad = {k: v for k, v in worst.items() if v >= 50}
    if bad: print("  labels still in trouble:", bad)
    outn = {}
    for nid, (x, y) in nodes.items():
        box, ax, tx, base = label_box(x, y, lines_of(nid), *choice[nid])
        outn[nid] = {"x": x, "y": y, "lines": lines_of(nid), "ax": ax, "lx": round(tx - x, 1), "ly": round(base - y, 1)}
    streams = streamlines(L, geo)
    plate = {"w": L["w"], "h": L["h"], "flow": L["flow"], "nodes": outn,
             "parts": {pid: {"x": x, "y": y, "anchor": anc} for pid, (x, y, anc) in L["parts"].items()},
             "edges": [{"from": k.split(">")[0], "to": k.split(">")[1], "d": g["d"], "h": g["h"]} for k, g in geo.items()],
             "streams": streams}
    print(f"  {L['flow']}-flow plate {L['w']}x{L['h']}: {len(streams)} streamlines, anchors:", {a: sum(1 for v in choice.values() if v[0] == a) for a in ANCHORS if any(v[0] == a for v in choice.values())})
    return plate

GEO = {
    "w": 1476, "h": 770, "flow": "x",
    "nodes": {
        "topological-spaces": (col(0), 336),
        "invariants": (col(1), 190), "manifolds": (col(1), 356),
        "homotopy": (col(2), 92), "homology": (col(2), 212), "tangent-vectors": (col(2), 356),
        "tensor-fields": (col(3), 318), "flows": (col(3), 474),
        "riemannian": (col(4), 132), "forms": (col(4), 252), "lie-groups": (col(4), 544),
        "stokes": (col(5), 190), "fibre-bundles": (col(5), 392), "group-actions": (col(5), 470), "representations": (col(5), 658),
        "de-rham": (col(6), 150), "principal-bundles": (col(6), 424), "covering-groups": (col(6), 562),
        "bundle-connections": (col(7), 380), "root-systems": (col(7), 670),
        "parallel-transport": (col(8), 380),
        "curvature": (col(9), 380),
        "covariant-derivative": (col(10), 380), "spin-structures": (col(10), 592),
        "characteristic-classes": (col(11), 190),
        "index-theorem": (col(12), 190),
    },
    "labs": {}, "nudge": {},
    "parts": {"top": (36, 64, "start"), "man": (60, 456, "start"), "sym": (300, 700, "start"), "bun": (770, 292, "start"), "inv": (1150, 96, "start")},
    "bends": {},
}

def crop(big, ids, dx, dy, w, h, parts):
    """One territory of the old first plate as a plate of its own: every disc, name and arrow where it was, on a sheet cut to fit."""
    nodes = {i: dict(big["nodes"][i], x=big["nodes"][i]["x"] - dx, y=big["nodes"][i]["y"] - dy) for i in ids}
    pos = {i: (v["x"], v["y"]) for i, v in nodes.items()}
    geo = {f"{a}>{b}": edge_geometry(pos[a], pos[b], "x", WIDE["bends"].get(f"{a}>{b}")) for a, b in EDGES if a in pos and b in pos}
    for i, v in nodes.items():
        half = max(text_w(ln, FS) for ln in v["lines"]) / 2
        x0 = v["x"] + v["lx"] - (half if v["ax"] == "middle" else 2 * half if v["ax"] == "end" else 0)
        x1 = x0 + 2 * half
        y1 = v["y"] + v["ly"] + (len(v["lines"]) - 1) * LH
        if x0 < 8 or x1 > w - 8 or y1 > h - 10 or v["y"] + v["ly"] - FS < 8: print(f"  the name of {i} runs off the sheet ({x0:.0f}..{x1:.0f}, to {y1:.0f})")
    streams = streamlines({"w": w, "h": h, "flow": "x", "nodes": pos}, geo)
    print(f"  cut {w}x{h}: {len(nodes)} ideas, {len(geo)} arrows, {len(streams)} streamlines")
    return {"w": w, "h": h, "flow": "x", "nodes": nodes, "parts": {pid: {"x": x, "y": y, "anchor": anc} for pid, (x, y, anc) in parts.items()},
            "edges": [{"from": k.split(">")[0], "to": k.split(">")[1], "d": g["d"], "h": g["h"]} for k, g in geo.items()], "streams": streams}

# two small plates, set afresh: they hold few ideas yet, and their old places were strung along the edges of the large sheet
FLOW = {"w": 610, "h": 452, "flow": "x", "labs": {}, "nudge": {}, "bends": {},
        "nodes": {"wilson": (112, 196), "block-spins": (232, 138), "fixed-points": (356, 206), "eft": (486, 152), "theory-space": (486, 338)},
        "parts": {"flow": (36, 58, "start")}}
GAUGE = {"w": 566, "h": 430, "flow": "x", "labs": {}, "nudge": {}, "bends": {},
         "nodes": {"connections": (104, 214), "gauge-fixing": (262, 158), "topology": (262, 318), "anomalies": (428, 214)},
         "parts": {"geo": (36, 58, "start")}}

print("the old first plate, whole")
BIG = compose(WIDE, "b", lambda nid: LINES[nid])
_in = lambda *parts: [n["id"] for n in d["nodes"] if n["region"] in parts]
DRAWN = {}
print("plate integral"); DRAWN["integral"] = crop(BIG, _in("hist", "pert"), 0, 0, 664, 664, {"hist": (36, 58, "start"), "pert": (342, 190, "start")})
print("plate renormalization"); DRAWN["renormalization"] = crop(BIG, _in("inf", "ren"), 556, 72, 800, 664, {"inf": (44, 48, "start"), "ren": (412, 184, "start")})
print("plate flow"); DRAWN["flow"] = compose(FLOW, "b", lambda nid: LINES[nid])
print("plate gauge"); DRAWN["gauge"] = compose(GAUGE, "b", lambda nid: LINES[nid])
print("plate geometry"); DRAWN["geometry"] = compose(GEO, "b", lambda nid: LINES[nid])
PLATES = []
for meta in A.PLATES:
    pl = {k: v for k, v in meta.items() if k != "parts"}
    pl["to_come"] = A.TO_COME.get(meta["id"], [])
    pl["leans"] = [a for a, b in A.LEANS if b == meta["id"]]
    if meta["id"] in DRAWN: pl.update(DRAWN[meta["id"]])
    else: pl["planned"] = True
    PLATES.append(pl)
for pl in PLATES:
    for t in pl["to_come"]:
        for key, where in t["from"]:
            if key not in _items and key not in ("nakahara", "schuller"): raise SystemExit(f"{pl['id']}: {t['title']} names an unknown source {key}")
d["plates"] = PLATES
d["old_plates"] = A.OLD_IDS
d.pop("plate", None)

# ---------------- the key map: Context Space (tools/space_data.py), drawn by the same hand ----------------
import bisect
import space_data as SP
def pchip(xs, ys):
    """Monotone cubic through the knots (Fritsch and Carlson): no overshoot, flat where the knots are flat."""
    n = len(xs); hh = [xs[i + 1] - xs[i] for i in range(n - 1)]; dd = [(ys[i + 1] - ys[i]) / hh[i] for i in range(n - 1)]
    m = [dd[0]] + [0.0] * (n - 2) + [dd[-1]]
    for i in range(1, n - 1):
        if dd[i - 1] * dd[i] > 0:
            w1, w2 = 2 * hh[i] + hh[i - 1], hh[i] + 2 * hh[i - 1]
            m[i] = (w1 + w2) / (w1 / dd[i - 1] + w2 / dd[i])
    def f(x):
        i = max(0, min(n - 2, bisect.bisect_right(xs, x) - 1)); t = (x - xs[i]) / hh[i]
        return ((2 * t**3 - 3 * t**2 + 1) * ys[i] + (t**3 - 2 * t**2 + t) * hh[i] * m[i]
                + (-2 * t**3 + 3 * t**2) * ys[i + 1] + (t**3 - t**2) * hh[i] * m[i + 1])
    return f

def compose_space():
    X, G0, TOPY = SP.X, SP.GROUND, SP.TOP
    up = len(SP.LEVELS) - 1
    # the levels, as bands from the summit down to the base
    bands = []
    for i, lv in enumerate(SP.LEVELS):
        top = TOPY + (up - i) * SP.BAND if i else TOPY + up * SP.BAND
        bot = top + (SP.BAND if i else SP.BASE)
        bands.append(dict(lv, top=top, bottom=bot, mid=(top + bot) / 2))
    L0, base_top = bands[0], bands[0]["top"]
    # the left slope: at the middle height of a level it stands at the smallest size that level reaches
    lx = [X(SP.SMALL), X(-24), X(-18.3)] + [X(b["from"]) for b in bands[1:]] + [X(bands[-1]["from"]) + 45, X(bands[-1]["from"]) + 100]
    ly = [base_top, base_top, base_top] + [b["mid"] for b in bands[1:]] + [TOPY, TOPY]
    slope = pchip(lx, ly)
    # the right side: a cliff at the size of the Earth, then shoulders out to the horizon
    ry = [TOPY, bands[4]["mid"], bands[3]["mid"], bands[2]["mid"], bands[1]["mid"], base_top + 34, G0]
    rx = [X(7.2), X(7.2), X(7.2), X(bands[2]["to"]), X(bands[1]["to"]), X(SP.LARGE), X(SP.LARGE)]
    shoulder = pchip(ry, rx)
    xa, xb, rad = lx[-2], X(7.2), 11.0
    left = [(x, slope(x)) for x in [lx[0] + 2 * k for k in range(int((xa - lx[0]) / 2) + 1)]]
    arc = [(xb - rad + rad * math.sin(a), TOPY + rad - rad * math.cos(a)) for a in [math.pi / 2 * k / 6 for k in range(7)]]
    right = [(shoulder(y), y) for y in [TOPY + rad + 2 * k for k in range(1, int((G0 - TOPY - rad) / 2))]] + [(X(SP.LARGE), G0)]
    outline = [(X(SP.SMALL), G0)] + left + arc + right
    def in_poly(x, y):
        c = False
        for i in range(len(outline)):
            (x1, y1), (x2, y2) = outline[i], outline[(i + 1) % len(outline)]
            if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1): c = not c
        return c
    caps_w = lambda s_: text_w(s_.upper(), 15) * 1.16
    base_name = (SP.X0 + 10, base_top + 20, SP.X0 + 26 + max(caps_w(L0["name"]), text_w(L0["blurb"], 13.5)), base_top + 64)
    under_name = (SP.UNDER_NAME["x"] - 8, G0 + 14, SP.UNDER_NAME["x"] + caps_w(SP.UNDER_NAME["name"]) + 22 + text_w(SP.UNDER_NAME["blurb"], 13.5), G0 + 40)
    clear = lambda x, y, b: not (b[0] <= x <= b[2] and b[1] <= y <= b[3])
    def on_mountain(x, y, m=4.5): return clear(x, y, base_name) and all(in_poly(x + dx, y + dy) for dx, dy in ((m, 0), (-m, 0), (0, m), (0, -m)))
    def under(x, y): return clear(x, y, under_name) and X(SP.SMALL) + 5 <= x <= X(SP.LARGE) - 5 and G0 + 6 <= y <= SP.FRAME - 6
    bid = {b["id"]: b for b in bands}
    meta = {p["id"]: p for p in PLATES}
    # the plates, as points; an arrow from each to the plates that lean on it, bowed a little as a hand would draw it
    pts = {pid: (float(q["at"][0]), float(q["at"][1])) for pid, q in SP.PLATES.items()}
    if set(pts) != set(meta): raise SystemExit(f"the chart and the atlas disagree about the plates: {sorted(set(pts) ^ set(meta))}")
    geo = {}
    for a, b in A.LEANS:
        P0, P1 = pts[a], pts[b]
        dx, dy = P1[0] - P0[0], P1[1] - P0[1]; ln = math.hypot(dx, dy) or 1
        ux, uy, k, bow = dx / ln, dy / ln, 0.3 * ln, 0.11 * (1 if dx * dy < 0 else -1)
        c1 = (k * (ux - bow * uy), k * (uy + bow * ux)); c2 = (-k * (ux + bow * uy), -k * (uy - bow * ux))
        geo[f"{a}>{b}"] = edge_geometry(P0, P1, "x", (c1[0], c1[1], c2[0], c2[1]))
    for k, g in geo.items():
        a_, b_ = k.split(">")
        for pid, c in pts.items():
            if pid in (a_, b_): continue
            dmin = min(math.dist(pt, c) for pt in g["pts"])
            if dmin < R + 9: print(f"  chart: arrow {k} passes {dmin:.0f}px from {pid}")
    plates = []
    for pid, q in SP.PLATES.items():
        x, y = pts[pid]
        box, ax, tx, base = label_box(x, y, q["lines"], q["side"], {"r": 6, "l": -6}.get(q["side"], 0))
        plates.append({"id": pid, "lines": q["lines"], "x": x, "y": y, "ax": ax, "lx": round(tx - x, 1), "ly": round(base - y, 1),
                       "under": bool(q.get("under")), "level": q.get("level"), "where": q["where"], "box": [round(v, 1) for v in box]})
    for i, p in enumerate(plates):
        for q in plates[i + 1:]:
            (a0, b0, a1, b1), (c0, d0, c1, d1) = p["box"], q["box"]
            if min(a1, c1) - max(a0, c0) > -4 and min(b1, d1) - max(b0, d0) > -2: print(f"  chart: the names of {p['id']} and {q['id']} touch")
        for q in plates:
            if q is p: continue
            a0, b0, a1, b1 = p["box"]
            if a0 - R - 3 < q["x"] < a1 + R + 3 and b0 - R - 3 < q["y"] < b1 + R + 3: print(f"  chart: the name of {p['id']} runs into the disc of {q['id']}")
        for k, g in geo.items():
            a0, b0, a1, b1 = p["box"]
            if any(seg_hits_box(g["pts"][j], g["pts"][j + 1], (a0, b0, a1, b1), 2) for j in range(len(g["pts"]) - 1)): print(f"  chart: arrow {k} runs through the name of {p['id']}")
    # the way things are built: up the slope from the simple toward the organised, and outward along each level
    climb = [(x + 46, slope(x) + 14) for x in [X(-18.3) + 8 * k for k in range(int((lx[-2] - X(-18.3)) / 8) + 1)]]
    ghosts = {"climb": {"pts": climb}}
    for b in bands[1:]:
        y = b["mid"]
        x0, x1 = X(b["from"]) + 60, shoulder(y) - 14
        ghosts["along-" + b["id"]] = {"pts": [(x0 + (x1 - x0) * k / 30, y) for k in range(31)]}
    for j, y in enumerate((base_top + 52, base_top + 126)):
        ghosts[f"base-{j}"] = {"pts": [(X(SP.SMALL) + 10 + (X(SP.LARGE) - X(SP.SMALL) - 24) * k / 60, y) for k in range(61)]}
    for k, g in geo.items():
        if "geometry" not in k: ghosts["lean-" + k] = g
    Lm = {"w": SP.W, "h": SP.H, "flow": "x", "nodes": {k: v for k, v in pts.items()}}
    streams = streamlines(Lm, ghosts, sep=23.0, step=3.0, inside=on_mountain, sigma=54.0, base_w=0.3, shortest=46)
    deep = streamlines(Lm, {"rise": geo["geometry>gauge"]}, sep=19.0, step=3.0, inside=under, sigma=30.0, base_w=0.6, shortest=46)
    # a few familiar things
    marks = []
    side = {"r": ("start", 8, 4.5), "l": ("end", -8, 4.5), "t": ("middle", 0, -9), "b": ("middle", 0, 18)}
    for name, at, lvl, born, sd in SP.MARKS:
        ax, dx, dy = side[sd]
        marks.append({"name": name, "x": round(X(at), 1), "y": round(bid[lvl]["mid"], 1), "ax": ax, "lx": dx, "ly": dy, "born": born, "level": lvl})
    # each stretch of time: how far light has travelled by its end, which levels exist by then, and which of them it is the story of
    ranges = []
    for rg in SP.RANGES:
        hz = min(SP.LARGE, math.log10(3 * SP.C * rg["to"]))
        live = [b for b in bands if b["born"] <= rg["to"]]
        act = [b for b in bands if b["id"] in rg["active"]]
        if any(b not in live for b in act): raise SystemExit(f"{rg['id']}: a level is told of before it exists")
        quiet = [b for b in live if b not in act]
        ranges.append({"id": rg["id"], "name": rg["name"], "side": rg["side"], "tick": rg["tick"], "story": rg["story"], "to": rg["to"],
                       "x": round(X(hz), 1), "top": min(b["top"] for b in live), "levels": [b["id"] for b in live], "active": rg["active"],
                       "veil": [min(b["top"] for b in quiet), max(b["bottom"] for b in quiet)] if quiet else None})
    dstr = lambda pp: "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in pp)
    levels = []
    for i, b in enumerate(bands):
        if i:
            x, anchor, ny = round(X(b["from"]) - 16, 1), "end", round(b["mid"] - 2, 1)
            grat = [SP.X0 + 9, round(x - max(caps_w(b["name"]), text_w(b["blurb"], 13.5)) - 12, 1)]
        else:
            x, anchor, ny, grat = round(SP.X0 + 18, 1), "start", b["top"] + 36, None
        levels.append({"id": b["id"], "name": b["name"], "blurb": b["blurb"], "y": round(b["mid"], 1), "top": b["top"], "bottom": b["bottom"],
                       "x": x, "anchor": anchor, "ny": ny, "grat": grat, "born": b["born"]})
    out = {
        "w": SP.W, "h": SP.H, "top": TOPY, "ground": G0, "frame": SP.FRAME, "x0": round(X(SP.SMALL), 1), "x1": round(X(SP.LARGE), 1),
        "outline": dstr(outline), "levels": levels,
        "under": {"name": SP.UNDER_NAME["name"], "blurb": SP.UNDER_NAME["blurb"], "x": SP.UNDER_NAME["x"], "y": G0 + 31,
                  "bx": round(SP.UNDER_NAME["x"] + caps_w(SP.UNDER_NAME["name"]) + 14, 1)},
        "marks": marks,
        "plates": [{k: v for k, v in p.items() if k != "box"} for p in plates],
        "edges": [{"from": k.split(">")[0], "to": k.split(">")[1], "d": g["d"], "h": g["h"]} for k, g in geo.items()],
        "streams": streams, "deep": deep,
        "ticks": [{"x": round(X(s_), 1), "exp": s_} for s_ in range(-35, 27, 5)],
        "ranges": ranges, "start": next(i for i, rg in enumerate(SP.RANGES) if rg["side"] == "all"),
    }
    print(f"chart {SP.W}x{SP.H}: {len(streams)} streamlines on the mountain, {len(deep)} under it, {len(ranges)} stretches of time")
    return out
d["space"] = compose_space()
json.dump(d, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("wrote", out)
