"""Checks the page of Context Space in a built folder.

usage: python3 tests/check_context_space.py <built folder> [outdir]
Serves the folder locally and works the picture the way a reader does: the opening, the three views, the rule of time, going in and
coming back, the switches of the cube, the paths, the marks and their doors, the keyboard, both surfaces and every width. It holds
the model still, since every point must keep the coordinate it was given, and it holds the picture to what it is for: each world
lies wholly inside the one before it, in every view and all the way between them. Prints PASS or FAIL for each check.
"""
import functools
import http.server
import json
import math
import pathlib
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

root = pathlib.Path(sys.argv[1]).resolve()
out = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else pathlib.Path(__file__).resolve().parent.parent / "test-output" / "context-space"
out.mkdir(parents=True, exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
base = "http://127.0.0.1:%d/index.html" % srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails = []


def check(name, ok, extra=""):
    print(("PASS  " if ok else "FAIL  ") + name + ("" if ok else "   " + str(extra)[:400]))
    if not ok:
        fails.append(name)


# The model, as it was agreed: turn, then across (size in the physical world, or the constants that are switched on).
COORDINATES = {
    "particles": (0.115, -15), "atoms": (0.225, -10), "molecules": (0.375, -9), "cells": (0.525, -5), "brains": (0.675, -1), "earth": (0.21, 7.1),
    "galaxy": (0.19, 21), "clock": (0.8, 0), "economics": (0.8625, 0.26), "history": (0.905, 0.74), "poetry": (0.965, 0.45),
    "cognition": (1.25, 0.13), "consciousness": (1.42, 0.13), "psychology": (1.6, 0.13), "proof": (1.875, 0.5), "geometry": (2.56, 0.55),
    "cm": (2.875, ""), "qm": (2.875, "\u0127"), "sr": (2.875, "c"), "fieldtheory": (2.875, "c \u0127"), "ng": (2.875, "G"), "qmg": (2.875, "\u0127 G"),
    "gr": (2.875, "c G"), "qg": (2.875, "c \u0127 G"),
}
PATHS = {"electron": {"sr", "qm", "fieldtheory", "particles"}, "clock": {"qm", "atoms", "clock", "sr", "gr"},
         "brain": {"particles", "atoms", "molecules", "cells", "brains", "cognition", "consciousness", "psychology"}}
CORNERS = {(): "classical mechanics", (0,): "special relativity", (1,): "quantum mechanics", (2,): "Newton's gravity", (0, 1): "field theory",
           (0, 2): "general relativity", (1, 2): "quantum mechanics in gravity", (0, 1, 2): "quantum gravity"}

# names that show: their boxes on the page, and the ends of the measure of size among them
BOXES = """(root) => { const out = []; const see = (e) => { for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const c = getComputedStyle(n); if (c.visibility === 'hidden' || +c.opacity < 0.12 || c.display === 'none') return false; } return true; };
  root.querySelectorAll('.pt .lab, .end > span').forEach((e) => { if (!e.textContent || e.classList.contains('old') || !see(e)) return; const r = e.getBoundingClientRect(); if (r.width) out.push({ t: e.textContent, x: r.left, y: r.top, r: r.right, b: r.bottom }); }); return out; }"""
COVERED = """(root) => { const see = (e) => { let a = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const c = getComputedStyle(n); if (c.visibility === 'hidden' || c.display === 'none') return 0; a *= +c.opacity; } return a; };
  const marks = [...root.querySelectorAll('.pt')].filter((b) => see(b.querySelector('.dot')) > 0.35).map((b) => { const r = b.querySelector('.dot').getBoundingClientRect(); return { b, x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; }), out = [];
  for (const m of marks) { const l = m.b.querySelector('.lab'); if (!l.textContent || see(l) < 0.35) continue; const r = l.getBoundingClientRect();
    for (const o of marks) if (o !== m && o.x > r.left + 1 && o.x < r.right - 1 && o.y > r.top + 2 && o.y < r.bottom - 2) out.push(l.textContent + ' covers the mark of ' + o.b.getAttribute('aria-label').split(',')[0]); }
  return out; }"""
# the words set round the rims are part of the drawing, so the picture is asked where they are
WORLDS = ["Physical world, what is there", "Mind, what is felt", "Mathematics, what must be so"]
FEET = ["The laws, the part of mathematics matter obeys", "Culture, matter that means", "Proof, what mind shows must be so"]
SP = "document.querySelector('.studies').space"
RT = "document.querySelector('.studies').shadowRoot"


class Page:
    def __init__(self, browser, w, h, scheme="light", motion="no-preference", opening=False):
        self.w, self.h = w, h
        self.ctx = browser.new_context(viewport={"width": w, "height": h}, color_scheme=scheme, is_mobile=w < 600, has_touch=w < 600, reduced_motion=motion, device_scale_factor=2 if w < 600 else 1)
        self.p = self.ctx.new_page()
        self.logs = []
        self.p.on("console", lambda m: m.type in ("error", "warning") and "willReadFrequently" not in m.text and self.logs.append(m.text[:300]))
        self.p.on("pageerror", lambda e: self.logs.append("pageerror " + str(e)[:400]))
        self.p.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base.rsplit("/", 1)[0]) or r.request.url.startswith("data:") else r.abort())
        self.p.goto(base + "#studies")
        self.p.wait_for_function("() => { const h = document.querySelector('.studies'); return !!(h && h.space); }", timeout=9000)
        if not opening:
            self.p.evaluate("() => %s.settle()" % SP)
            self.p.wait_for_timeout(120)

    def ev(self, js):
        return self.p.evaluate("() => { const sp = %s, root = %s; return (%s); }" % (SP, RT, js))

    def click(self, css):
        self.p.evaluate("(q) => %s.querySelector(q).click()" % RT, css)

    def rest(self, ms=1500):
        """Let the movement finish by itself, as a reader would see it."""
        self.p.wait_for_timeout(120)
        self.p.wait_for_function("() => { const s = %s; return ['T', 'm', 'd', 'q', 'c', 'h', 'G'].every((k) => Math.abs(s.S[k] - s.goal[k]) < 1e-3); }" % SP, timeout=6000)
        self.p.wait_for_timeout(ms // 10)

    def say(self):
        return self.ev("root.querySelector('.say').textContent")

    def where(self, i):
        return self.ev("sp.where(%s)" % json.dumps(i))

    def all(self):
        return self.ev("Object.fromEntries(%s.map((i) => [i, sp.where(i)]))" % json.dumps(sorted(COORDINATES)))

    def globes(self):
        """The three worlds from the one the reader stands on: a globe each, with the shore in it. Places are of the page."""
        G = self.ev("[sp.globes(), Math.round(sp.goal.T)]")
        top = self.ev("root.querySelector('.stage').getBoundingClientRect().top")
        return [dict(g, y=g["y"] + top, shore=g["shore"] + top) for g in G[0] if G[1] <= g["j"] <= G[1] + 3]

    def drag(self, x0, y0, x1, y1, steps=14, hold=16, pause=140):
        m = self.p.mouse
        m.move(x0, y0); m.down()
        for i in range(1, steps + 1):
            m.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); self.p.wait_for_timeout(hold)
        self.p.wait_for_timeout(pause); m.up()


def near(a, b, tol=0.6):
    return a and b and abs(a["x"] - b["x"]) < tol and abs(a["y"] - b["y"]) < tol


def inside(a, b, slack=0.5):
    """Whether the globe a lies wholly inside the globe b."""
    return ((a["x"] - b["x"]) ** 2 + (a["y"] - b["y"]) ** 2) ** 0.5 + a["R"] <= b["R"] + slack


def over_legends(boxes, legends, top):
    """Names that lie over the words engraved round a rim."""
    bad = []
    for g in legends:
        step = 5 / g["R"]
        n = int(2 * g["half"] / step) + 1
        spots = []
        for i in range(n + 1):
            a = g["mid"] - g["half"] + i * step
            if a > g["mid"] + g["half"]:
                break
            r = g["R"] + g["z"] * (0.3 if g["mid"] < 0 else -0.3)
            spots.append((g["x"] + r * math.cos(a), g["y"] + top + r * math.sin(a)))
        for b in boxes:
            hits = sum(1 for x, y in spots if b["x"] + 2 < x < b["r"] - 2 and b["y"] + 3 < y < b["b"] - 3)
            if hits > 1:
                bad.append("%s / the legend %s" % (b["t"], g["text"]))
    return bad


def clashes(boxes):
    bad = []
    for i, a in enumerate(boxes):
        for b in boxes[i + 1:]:
            w, h = min(a["r"], b["r"]) - max(a["x"], b["x"]), min(a["b"], b["b"]) - max(a["y"], b["y"])
            if w > 2 and h > 3:
                bad.append("%s / %s (%d x %d)" % (a["t"], b["t"], w, h))
    return bad


with sync_playwright() as pw:
    br = pw.chromium.launch()

    # ---- the model has not moved
    P = Page(br, 390, 738)
    model = P.ev("JSON.parse(root.querySelector('#s-data').textContent)")
    got = {p["id"]: (round(p["w"] + p["h"], 4), p["on"] if p.get("on") is not None else p["size"] if p["size"] is not None else p["x"]) for p in model["points"]}
    check("every point keeps its coordinate", got == COORDINATES, {k: (got.get(k), v) for k, v in COORDINATES.items() if got.get(k) != v})
    check("the three paths run through the points they ran through before", {q["id"]: set(i for c in q["chains"] for i in c) for q in model["paths"]} == PATHS)

    # ---- the page
    check("the page is named, though the picture carries no headline", P.ev("root.querySelector('h1').textContent") == "Context Space")
    check("the bar marks where the reader is", P.p.evaluate("() => document.querySelector('.nav a[data-nav=studies]').getAttribute('aria-current')") == "page")
    check("the picture fills the screen under the bar and nothing has to be scrolled", P.p.evaluate("() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth"),
          P.p.evaluate("() => [document.documentElement.scrollHeight, innerHeight, document.documentElement.scrollWidth, innerWidth]"))
    check("both canvases are drawn at the resolution of the screen", P.ev("[...root.querySelectorAll('canvas')].map((c) => c.width)") == [780, 780])

    # ---- each world lies wholly inside the one before it, and says so on its rim
    legends = lambda: [g["text"] for g in P.ev("sp.legends()")]
    matter, mind, maths, again = P.globes()
    check("in the chart mathematics lies wholly inside mind, and mind wholly inside the physical world", inside(maths, mind) and inside(mind, matter), (maths, mind, matter))
    check("and the physical world inside mathematics, which is the page round it", matter["x"] - matter["R"] > 0 and matter["x"] + matter["R"] < P.w and matter["y"] - matter["R"] > 53, matter)
    check("each of them is a small part of the one it is in", mind["R"] < 0.6 * matter["R"] and maths["R"] < 0.45 * mind["R"], (matter["R"], mind["R"], maths["R"]))
    said = legends()
    check("mathematics is named outside the globe, and matter, mind and mathematics inside it", WORLDS[2] in said and WORLDS[0] in said and any(t.startswith("Mind") for t in said) and "Mathematics" in said, said)
    check("the water it stands in is named as the part of mathematics matter obeys", FEET[0] in said and matter["shore"] < matter["y"] + matter["R"] * 0.6, said)
    order = []
    for m in range(0, 11):
        for d in ((0, 0.25, 0.55, 0.8, 1) if m == 0 else (0,)):
            G = P.ev("(() => { sp.set({ path: 'brain', view: 'chart', goal: { T: 0 }, now: { m: %f, d: %f } }); return sp.globes().filter((g) => g.j >= 0 && g.j < 4); })()" % (m / 10, d))
            order += ["m %.1f d %.2f: %d in %d" % (m / 10, d, i + 1, i) for i in range(3) if not inside(G[i + 1], G[i])]
    check("they stay inside one another all the way from the chart to the regress and to the laws", not order, order[:6])
    order = []
    for t in range(0, 31):
        G = P.ev("(() => { sp.set({ path: 'brain', view: 'regress', goal: { T: 0 }, now: { T: %f } }); return sp.globes(); })()" % (t / 10))
        order += ["T %.1f: %d in %d" % (t / 10, b["j"], a["j"]) for a, b in zip(G, G[1:]) if not (inside(b, a) and b["R"] < 0.5 * a["R"])]
    check("and all the way round the loop", not order, order[:6])
    P.ev("(sp.set({ path: 'brain', view: 'chart', goal: { T: 0 } }), 1)"); P.p.wait_for_timeout(200)

    # ---- the three views move the points and bring them back
    chart = P.all()
    check("the chart opens on the path to a brain", P.ev("sp.view") == "chart" and P.ev("sp.path") == "brain" and "Size runs across" in P.say(), P.say())
    P.p.screenshot(path=str(out / "chart-390.png"))
    P.click("[data-view=regress]"); P.rest()
    regress = P.all()
    climb = ("particles", "atoms", "molecules", "cells", "brains")
    at = lambda i: {"x": regress[i]["x"], "y": regress[i]["y"] + 53, "R": 0}
    matter, mind, maths, again = P.globes()
    check("in the regress the things of matter keep their order up the mountain", all(regress[a]["y"] > regress[b]["y"] for a, b in zip(climb, climb[1:])), [regress[i]["y"] for i in climb])
    check("and lie in the physical world, round the globe of mind", all(inside(at(i), matter) and not inside(at(i), mind) for i in climb + ("earth", "galaxy")), regress)
    check("the things of mind lie in mind, round the globe of mathematics", all(inside(at(i), mind) and not inside(at(i), maths) for i in ("cognition", "consciousness", "psychology")), regress)
    check("the thing of mathematics lies in mathematics, round the physical world again", inside(at("geometry"), maths) and not inside(at("geometry"), again), regress["geometry"])
    check("the ground is matter and it is called physicalism", "physicalism" in P.say(), P.say())
    P.p.screenshot(path=str(out / "regress-390.png"))
    P.click("[data-view=chart]"); P.rest()
    back = P.all()
    check("back in the chart every point is where it began", all(near(chart[i], back[i]) for i in COORDINATES), [i for i in COORDINATES if not near(chart[i], back[i])])

    # ---- standing on each world, and once round the loop
    check("the way to go in is explained until it has been used", "Pull it open" not in P.say())
    P.click("[data-view=regress]"); P.rest()
    check("where there is something to pull open", "Pull it open to go in" in P.say(), P.say())
    P.click("[data-ground='1']"); P.rest()
    check("the ground of mind is idealism", "idealism" in P.say() and P.ev("root.querySelector('[data-ground=\"1\"]').getAttribute('aria-pressed')") == "true", P.say())
    check("standing on mind, its things are large", P.where("psychology")["k"] > 0.99)
    said = legends()
    check("then the physical world is what lies outside, and the water is culture", all(t in said for t in (WORLDS[0], WORLDS[1], FEET[1])), said)
    P.p.screenshot(path=str(out / "regress-mind-390.png"))
    P.click("[data-ground='2']"); P.rest()
    check("the ground of mathematics is Platonism", "Platonism" in P.say(), P.say())
    said = legends()
    check("then mind lies outside, and the water is proof", all(t in said for t in (WORLDS[1], WORLDS[2], FEET[2])), said)
    check("the way on from mind to mathematics is inward", abs(P.ev("sp.goal.T") - 2) < 1e-6, P.ev("sp.goal.T"))
    P.click("[data-ground='0']"); P.rest()
    check("after three worlds the reader is where they began, one turn on", abs(P.ev("sp.S.T") - 3) < 2e-3 and all(near(regress[i], P.where(i)) for i in COORDINATES), P.ev("sp.S.T"))
    check("and is told so", "Back where you began" in P.say(), P.say())

    # ---- taking hold of the picture
    T = lambda: P.ev("sp.goal.T")
    g = P.globes()[0]; x, y = g["x"], g["y"]
    P.drag(x + 44, y, x + 110, y); P.rest()
    check("pulling the globe open goes in", abs(T() - 4) < 1e-6 and "idealism" in P.say(), T())
    P.drag(x, y - 110, x, y - 44); P.rest()
    check("pushing it closed comes back, from any side", abs(T() - 3) < 1e-6, T())
    P.p.mouse.click(x + 20, y + 30); P.rest()
    check("a tap on the world inside goes in", abs(T() - 4) < 1e-6, T())
    P.p.mouse.click(60, 53 + 70); P.rest()
    check("a tap outside the globe comes back", abs(T() - 3) < 1e-6, T())
    P.p.mouse.move(196, 300)
    for _ in range(9): P.p.mouse.wheel(0, -90); P.p.wait_for_timeout(16)
    P.p.wait_for_timeout(300); P.rest()
    check("the wheel goes in too, and comes to rest on a world", abs(T() - 4) < 1e-6 and abs(P.ev("sp.S.T") - 4) < 2e-3, P.ev("[sp.goal.T, sp.S.T]"))
    P.click("[data-ground='0']"); P.rest()
    check("the way to go in is not explained again once it has been used", "Pull it open" not in P.say(), P.say())

    P.click("[data-view=chart]"); P.rest()
    matter, mind, maths, again = P.globes()
    P.drag(mind["x"] + 40, mind["y"] - 20, mind["x"] + 44, mind["y"] + 130); P.rest()
    check("in the chart, drawing mind down into the mountain opens it", P.ev("sp.view") == "regress", P.ev("sp.view"))
    P.click("[data-view=chart]"); P.rest()
    P.drag(150, matter["shore"] + 60, 154, matter["shore"] - 110); P.rest()
    check("drawing the water up leads to the laws", P.ev("sp.view") == "laws", P.ev("sp.view"))
    wet = P.globes()[0]
    check("where the water stands higher in the same globe", wet["shore"] < matter["shore"] - 100 and near(wet, matter) and abs(wet["R"] - matter["R"]) < 0.5, (wet, matter))
    P.drag(200, wet["shore"] + 6, 204, wet["shore"] + 190); P.rest()
    check("and letting it down leads back", P.ev("sp.view") == "chart", P.ev("sp.view"))
    P.p.mouse.click(mind["x"] - mind["R"] * 0.12, mind["y"] - mind["R"] * 0.5); P.rest()
    check("a tap on the globe of mind opens the regress", P.ev("sp.view") == "regress", P.ev("sp.view"))
    P.click("[data-view=chart]"); P.rest()
    P.p.mouse.click(matter["x"] + 6, matter["shore"] + 34); P.rest()
    check("a tap on the cube leads to the laws", P.ev("sp.view") == "laws", P.ev("sp.view"))
    P.drag(150, wet["shore"] + 130, 250, wet["shore"] + 150, steps=8, pause=0)
    spun = P.ev("Math.abs(sp.spin.a) + Math.abs(sp.spin.b)")
    check("the cube can be spun", spun > 0.4, spun)
    P.p.wait_for_function("() => { const s = %s.spin; return s.a === 0 && s.b === 0 && s.va === 0; }" % SP, timeout=9000)
    check("and swings back to its place", True)
    P.p.mouse.click(wet["x"] - wet["R"] * 0.55, wet["shore"] - 30); P.rest()
    check("a tap above the water leads back to the chart", P.ev("sp.view") == "chart", P.ev("sp.view"))

    # ---- it is never quite still, and what is at rest is not drawn again
    INK = "((q) => { const c = root.querySelector(q), d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data; let a = 0, n = 0; for (let i = 3; i < d.length; i += 4) { if (d[i]) { n++; a = (a * 31 + d[i] * (i & 1023) + d[i - 1]) | 0; } } return [a, n]; })"
    P.p.wait_for_timeout(700)
    a, b = P.ev(INK + "('canvas.front')"), P.ev(INK + "('canvas.back')")
    P.p.wait_for_timeout(300)
    a2, b2 = P.ev(INK + "('canvas.front')"), P.ev(INK + "('canvas.back')")
    check("the water, the forms and the light keep moving", a != a2 and a[1] > 2000, (a, a2))
    check("while the picture behind them is left as it is", b == b2, (b, b2))
    forms = lambda: {f["id"]: dict(f, y=f["y"] + 53) for f in P.ev("sp.forms()") if f["on"] > 0.5}
    adrift = forms()
    check("three forms of mathematics are adrift outside the globe", set(adrift) == {"hopf", "strip", "roots"} and all(((f["x"] - matter["x"]) ** 2 + (f["y"] - matter["y"]) ** 2) ** 0.5 > matter["R"] for f in adrift.values()), adrift)
    q = adrift["hopf"]; P.p.mouse.click(q["x"], q["y"]); P.p.wait_for_timeout(350)
    doors = "[...root.querySelectorAll('.doors a')].map((a) => a.getAttribute('href') + ' ' + a.textContent)"
    check("a touch sets one turning, and it says what it is and where it is explained", "The Hopf fibration" in P.say() and P.ev(doors) == ["#principal-bundles VI Principal bundles"] and forms()["hopf"]["a"] > q["a"] + 0.8, (P.say(), P.ev(doors), forms().get("hopf"), q))
    q = forms()["strip"]; P.drag(q["x"] - 14, q["y"], q["x"] + 16, q["y"] + 3, steps=6, pause=0); P.p.wait_for_timeout(200)
    check("one can be spun by hand, and time does not move with it", "A M\u00f6bius strip" in P.say() and forms()["strip"]["a"] > q["a"] + 0.9 and P.ev("sp.goal.p") == 9 and P.ev("sp.view") == "chart", (P.say(), forms()["strip"], q))
    P.p.screenshot(path=str(out / "forms-390.png"))
    P.p.keyboard.press("Escape")
    check("Escape lets go of it", "Size runs across" in P.say(), P.say())
    P.click("[data-view=regress]"); P.click("[data-ground='2']"); P.rest(); P.p.wait_for_timeout(200)
    here, inner = P.globes()[:2]; adrift = forms()
    check("for someone who stands on mathematics they are in its own sky", len(adrift) == 4 and all(inside(dict(f, R=f["r"] * 0.9), here) and not inside(dict(f, R=0), inner) for f in adrift.values()), adrift)
    P.click("[data-view=chart]"); P.rest(); P.p.wait_for_timeout(300)
    b = P.ev(INK + "('canvas.back')")
    P.p.mouse.click(matter["x"] + 70, matter["shore"] - 40); P.p.wait_for_timeout(120)
    check("a tap on the mountain sends a knock through it", P.ev(INK + "('canvas.back')") != b)
    P.rest()

    # ---- time
    def slide(v):
        P.p.evaluate("(v) => { const r = %s.querySelector('#s-time'); r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); }" % RT, v)
        P.p.wait_for_timeout(1500)
    showing = lambda i: P.ev("getComputedStyle(root.querySelector('.pt[data-id=\"%s\"]')).visibility" % i) == "visible"
    for v, words in ((1, "A microsecond after the Big Bang"), (3, "380,000 years after the Big Bang"), (5, "4.6 billion years ago"), (6, "600 million years ago"), (8, "10,000 years ago")):
        slide(v)
        check("the rule of time says %s" % words, words in P.say(), P.say())
        if v == 3:
            check("at that time there are no cells, brains or minds", not showing("cells") and not showing("brains") and not showing("psychology") and showing("particles"))
            check("and no globe of mind yet", P.globes()[1]["R"] < 1, P.globes()[1])
            P.p.screenshot(path=str(out / "time-380000-390.png"))
        if v == 8:
            check("ten thousand years ago there are", showing("cells") and showing("brains") and showing("psychology"))
    slide(4.4)
    check("between two stops the date is read off the rule", "billion years" in P.say() and "ago" in P.say(), P.say())
    P.drag(100, 420, 380, 420); P.p.wait_for_timeout(900)
    check("dragging the chart sideways moves time", P.ev("sp.goal.p") > 8, P.ev("sp.goal.p"))
    slide(9)
    check("today says what the chart shows", "Size runs across" in P.say(), P.say())
    check("and mind is there again", P.globes()[1]["R"] > 50, P.globes()[1])

    # ---- the laws
    P.click("[data-view=laws]"); P.rest()
    names = {b["t"] for b in P.p.evaluate("() => (%s)(%s)" % (BOXES, RT))}
    want = {"".join(p["lines"]) for p in model["points"] if p.get("on") is not None}
    check("under the water all eight corners are named", want <= names, want - names)
    for lit, name in CORNERS.items():
        now = [P.ev("sp.goal.%s" % k) for k in ("c", "h", "G")]
        for i in range(3):
            if bool(now[i]) != (i in lit):
                P.click("[data-on='%d']" % i)
        said = P.say()
        check("switching on %s is %s" % (", ".join("chG"[i] for i in lit) or "nothing", name), name in said, said)
    P.rest(); P.p.screenshot(path=str(out / "laws-390.png"))
    check("the empty corner says so", "No such theory has been found yet" in P.say(), P.say())

    # ---- the paths
    for pid, on in PATHS.items():
        for v in ("chart", "regress", "laws"):
            P.ev("(sp.set({ path: %s, view: %s, goal: { T: 0, c: 0, h: 0, G: 0 } }), 1)" % (json.dumps(pid), json.dumps(v)))
            P.p.wait_for_timeout(60)
            marked = set(P.ev("[...root.querySelectorAll('.pt.on')].map((b) => b.dataset.id)"))
            check("the path to %s keeps its points in the %s" % (pid, v), marked == on, marked ^ on)
    P.ev("(sp.set({ path: 'electron', view: 'chart' }), 1)"); P.p.wait_for_timeout(700)
    P.p.screenshot(path=str(out / "electron-390.png"))
    P.click("[data-path=electron]"); P.rest()
    check("choosing the same path again lets go of it, and every thing is named", P.ev("sp.path") is None and P.ev("root.querySelectorAll('.pt.named').length") >= 15, P.ev("root.querySelectorAll('.pt.named').length"))

    # ---- the marks and their doors
    P.click("[data-path=brain]"); P.rest()
    def tap(i):
        q = P.where(i); P.p.mouse.click(q["x"], q["y"] + 53); P.p.wait_for_timeout(250)
    tap("atoms")
    check("a tap on a mark gives its names and its coordinate", all(t in P.say() for t in ("Atoms", "an atom", "atomic physics", "0.23", "10")), P.say())
    tap("atoms")
    check("a second tap lets go of it", "Size runs across" in P.say(), P.say())
    tap("geometry")
    check("mathematics opens on its plate, by the atlas's own number", P.ev("[...root.querySelectorAll('.doors a')].map((a) => a.getAttribute('href') + ' ' + a.textContent)") == ["#plate-geometry VI Geometry & topology"], P.ev("root.querySelector('.say').innerHTML"))
    P.ev("(sp.set({ view: 'laws', path: 'electron', pick: 'fieldtheory' }), 1)"); P.p.wait_for_timeout(300)
    check("field theory opens on the other six", P.ev("root.querySelectorAll('.doors a').length") == 6)
    P.p.screenshot(path=str(out / "doors-390.png"))
    P.click(".doors a[href='#plate-flow']"); P.p.wait_for_timeout(1200)
    check("a door leads to the plate", P.p.evaluate("() => location.hash === '#plate-flow' && !!document.querySelector('.pl-page .plate')"))
    check("the rest of the site has its own page back", not P.p.evaluate("() => document.body.classList.contains('one-picture')") and P.p.evaluate("() => getComputedStyle(document.querySelector('.colophon')).display") != "none")
    pages = P.p.evaluate("async () => (await (await fetch('lessons.html')).text()).match(/id=\"node-[^\"]+/g).map((t) => t.slice(9))")
    check("every form that offers a page offers one that is written", all(f["door"]["to"] in pages for f in model["forms"] if f.get("door")) and sum(1 for f in model["forms"] if f.get("door")) >= 3, [f.get("door") for f in model["forms"]])
    P.p.evaluate("() => { location.hash = '#studies'; }"); P.p.wait_for_timeout(700)
    P.click(".form[data-id=strip]"); P.p.wait_for_timeout(100); P.click(".doors a[href='#fibre-bundles']"); P.p.wait_for_timeout(1000)
    check("and leads there", P.p.evaluate("() => location.hash === '#fibre-bundles' && /Fibre bundles/.test(document.querySelector('main h1').textContent)"), P.p.evaluate("() => location.hash"))
    P.p.evaluate("() => { location.hash = '#map'; }"); P.p.wait_for_timeout(1000)
    check("the front page is still the chart it was", P.p.evaluate("() => !!document.querySelector('.home .chart')"))
    P.p.evaluate("() => { location.hash = '#studies'; }"); P.p.wait_for_timeout(700)
    check("a second visit does not play the opening again", P.ev("sp.S.p") == 9, P.ev("sp.S.p"))

    # ---- the note, and the keyboard
    P.click(".info"); P.p.wait_for_timeout(100)
    check("the note opens", P.ev("!root.querySelector('.about').hidden") and "Penrose" in P.ev("root.querySelector('.about').textContent"))
    P.p.keyboard.press("Escape")
    check("Escape closes it", P.ev("root.querySelector('.about').hidden"))
    P.click("[data-view=regress]"); P.ev("root.querySelector('[data-view=regress]').focus()"); P.p.keyboard.press("ArrowUp"); P.rest()
    check("the arrow keys go in and out", abs(P.ev("sp.goal.T") - 1) < 1e-6, P.ev("sp.goal.T"))
    P.ev("(sp.set({ view: 'chart', path: 'brain', goal: { T: 0 } }), root.querySelector('.pt[data-id=cells]').focus(), 1)"); P.p.keyboard.press("Enter"); P.p.wait_for_timeout(200)
    check("a mark can be reached and pressed from the keyboard", "Cells" in P.say(), P.say())
    check("no errors on the phone", not P.logs, P.logs)
    P.ctx.close()

    # ---- the opening
    P = Page(br, 390, 738, opening=True)
    p0, R0, words = P.ev("sp.S.p"), P.ev("sp.globes().find((g) => g.j === 0).R"), P.ev("sp.legends().map((g) => g.text)")
    check("at first there is only mathematics", p0 < 0.05 and R0 < 8 and WORLDS[0] not in words, (p0, R0, words))
    P.p.wait_for_function("() => %s.S.p > 1.2" % SP, timeout=8000); p1 = P.ev("sp.S.p")
    check("then the physical world opens in it and grows from the Big Bang", p1 < 8 and P.ev("sp.globes().find((g) => g.j === 0).R") > 150 and "Big Bang" in P.say(), (p1, P.say()))
    P.p.mouse.click(300, 560); P.rest(); P.p.wait_for_timeout(900)
    check("a touch brings it straight to today", P.ev("sp.S.p") > 8.99 and "Size runs across" in P.say(), (P.ev("sp.S.p"), P.say()))
    P.ctx.close()
    P = Page(br, 390, 738, motion="reduce", opening=True)
    check("a reader who asks for stillness gets today at once", P.ev("sp.S.p") == 9)
    P.p.wait_for_timeout(500)
    check("with nothing moving over it, and every legend in its place", P.ev(INK + "('canvas.front')")[1] == 0 and all(t in P.ev("sp.legends().map((g) => g.text)") for t in (WORLDS[2], WORLDS[0], FEET[0])), (P.ev(INK + "('canvas.front')"), P.ev("sp.legends().map((g) => g.text)")))
    P.click("[data-view=regress]"); P.p.wait_for_timeout(60)
    check("and views that change without moving", P.ev("sp.S.m") == 1)
    P.ctx.close()

    # ---- every width, both surfaces: nothing cut off, no name over another
    for w, h in ((320, 568), (360, 640), (390, 738), (430, 860), (844, 390), (768, 1024), (1024, 768), (1360, 820), (1920, 1080)):
        P = Page(br, w, h)
        check("at %d wide the page does not slide sideways and its controls are inside it" % w, P.p.evaluate("() => { const r = %s; return document.documentElement.scrollWidth <= innerWidth && [...r.querySelectorAll('button:not(.pt), input')].every((b) => { const q = b.getBoundingClientRect(); return !q.width || (q.left >= -8 && q.right <= innerWidth + 1); }); }" % RT),
              P.p.evaluate("() => [...%s.querySelectorAll('button:not(.pt), input')].map((b) => [b.textContent.trim(), Math.round(b.getBoundingClientRect().right)]).filter((q) => q[1] > innerWidth)" % RT))
        bad = []
        for pid in ("brain", "electron", "clock", None):
            for v, T in (("chart", 0), ("regress", 0), ("regress", 1), ("regress", 2), ("laws", 0)):
                P.ev("(sp.set({ path: %s, view: %s, goal: { T: %d } }), 1)" % (json.dumps(pid), json.dumps(v), T))
                P.p.wait_for_timeout(620 if w in (320, 390) else 580)
                boxes = P.p.evaluate("() => (%s)(%s)" % (BOXES, RT))
                state = "%s, %s, %d: " % (pid, v, T)
                bad += [state + c for c in P.p.evaluate("() => (%s)(%s)" % (COVERED, RT))]
                bad += [state + c for c in clashes(boxes)] + [state + "off the page: " + b["t"] for b in boxes if b["x"] < -3 or b["r"] > w + 3]
                bad += [state + c for c in over_legends(boxes, P.ev("sp.legends()"), P.ev("root.querySelector('.stage').getBoundingClientRect().top"))]
                words = P.ev("(() => { const p = root.querySelector('.say p').getBoundingClientRect(), g = sp.globes().find((g) => Math.abs(g.j - sp.goal.T) < 0.5), top = root.querySelector('.stage').getBoundingClientRect().top, x = Math.max(p.left, Math.min(p.right, g.x)), y = Math.max(p.top - top, Math.min(p.bottom - top, g.y)); return Math.hypot(x - g.x, y - g.y) - g.R; })()")
                bad += [state + "the words at the foot lie over the globe by %.0f" % -words] if words < -2 else []
        check("at %d wide no name is cut off, lies over another or covers a mark, in twenty states, and none over the words on a rim" % w, not bad, "; ".join(bad[:6]) + (" and %d more" % (len(bad) - 6) if len(bad) > 6 else ""))
        P.ev("(sp.set({ path: 'brain', view: 'chart', goal: { T: 0 } }), 1)"); P.p.wait_for_timeout(120)
        over = P.ev("(() => { const top = root.querySelector('.stage').getBoundingClientRect(), hit = []; for (const f of sp.forms()) if (f.on > 0.5) for (const e of root.querySelectorAll('.say p, .views button, .info span, .row[data-for=chart], .row.paths button')) { const b = e.getBoundingClientRect(); if (!b.width) continue; const x = Math.max(b.left, Math.min(b.right, f.x)), y = Math.max(b.top - top.top, Math.min(b.bottom - top.top, f.y)); if (Math.hypot(x - f.x, y - f.y) < f.r * 0.92) hit.push(f.id + ' over ' + e.textContent.trim().slice(0, 24)); } return hit; })()")
        check("at %d wide the forms adrift keep clear of the words and the controls" % w, not over, over)
        P.ev("(sp.set({ path: 'clock', view: 'laws', goal: { T: 0 } }), 1)")
        check("at %d wide the clock's path keeps clear of the corners it does not pass through" % w, P.ev("sp.clearance()") > 18, P.ev("sp.clearance()"))
        check("no errors at %d wide" % w, not P.logs, P.logs)
        if w in (390, 1360):
            P.ev("(sp.set({ path: 'brain', view: 'chart', goal: { T: 0 } }), 1)"); P.p.wait_for_timeout(600); P.p.screenshot(path=str(out / ("chart-%d.png" % w)))
        P.ctx.close()
    P = Page(br, 390, 738, scheme="dark")
    dark = P.ev("(() => { const c = root.querySelector('canvas.back'), d = c.getContext('2d').getImageData(4, c.height - 4, 1, 1).data; return d[0] + d[1] + d[2]; })()")
    check("on the blackboard the picture is drawn in chalk on slate", dark < 260 and P.ev("root.querySelector('.space').classList.contains('board')"), dark)
    P.p.screenshot(path=str(out / "board-390.png"))
    P.p.evaluate("() => document.getElementById('surface').click()"); P.p.wait_for_timeout(200)
    light = P.ev("(() => { const c = root.querySelector('canvas.back'), d = c.getContext('2d').getImageData(4, c.height - 4, 1, 1).data; return d[0] + d[1] + d[2]; })()")
    check("and is redrawn when the reader changes the surface", light > 500, light)
    check("no errors on the blackboard", not P.logs, P.logs)
    P.ctx.close()
    br.close()
srv.shutdown()
print("\nALL PASS" if not fails else "\n%d FAILED" % len(fails))
sys.exit(1 if fails else 0)
