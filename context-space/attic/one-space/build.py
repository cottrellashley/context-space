"""Write the drawing of Context Space into the site's source.

usage: python3 context-space/build.py

Reads, from this folder,
    studies.json   the words on the page
    s_space.py     the model: the points and their coordinates, the paths, the fixed geometry
    page.css       the styles
    drawing.js     the script that draws the points and moves them between views
and writes
    ../src/studies.html    styles and content; the app sets this inside a shadow root, so neither
                           side's styles reach the other
    ../src/js/studies.js   the script; the site build splices it into app.js
Needs only Python 3. Run it after changing anything here, then run the site build.
"""
import importlib
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "src")
sys.path.insert(0, HERE)


def rd(p):
    return open(os.path.join(HERE, p), encoding="utf-8").read()


STUDIES = json.loads(rd("studies.json"))
P = STUDIES["page"]


def study(s):
    parts = importlib.import_module(s["module"]).figure()
    cap = "".join("<p>%s</p>" % p for p in s["caption"])
    keeps = '<p class="keeps"><b>Holds</b> %s <b>Drops</b> %s</p>' % (s["holds"], s["drops"]) if s.get("holds") else ""
    letter = s["letter"].lower()
    return (
        '<section class="study" id="study-%s" aria-labelledby="h-%s">'
        '%s<h3 id="h-%s">%s</h3>'
        '<figure>%s%s%s<figcaption>%s%s</figcaption></figure></section>'
        % (letter, letter, '<p class="study-k">Study %s</p>' % s["letter"] if s.get("kicker", True) else "", letter, s["title"],
           parts.get("before", ""), parts["svg"], parts.get("after", ""), cap, keeps))


def wall(part):
    return "".join(study(s) for s in STUDIES["studies"] if s["part"] == part)


# The site's own colour tokens are inherited through the shadow root; the few this drawing adds are aliased here.
host = (":host { display: block; color: var(--ink); font: 400 17px/1.5 var(--f-body); --mind: var(--lens); --math: var(--sx-math); "
        "--on-hi: var(--sx-on-hi); --ink-wash: var(--sx-ink-wash); --t-mat: var(--sx-t-mat); --t-mind: var(--sx-t-mind); "
        "--t-math: var(--sx-t-math); --hl-from: var(--sx-hl-from); }\n")
frag = "<style>\n%s%s</style>\n" % (host, rd("page.css"))
frag += '<header class="mast"><h1>%s</h1><p>%s</p></header>\n' % (P["h1_embed"], P["sub_embed"])
frag += '<div class="lede">%s</div>\n' % "".join("<p>%s</p>" % p for p in P["lede"])
order = sorted(range(1, len(P["parts"]) + 1), key=lambda n: (0 if P["parts"][n - 1].get("lead") else 1, n))
for part in order:
    h = P["parts"][part - 1]
    frag += '%s<div class="wall w%d%s">%s</div>\n' % (
        '<h2>%s</h2><p>%s</p>\n' % (h["title"], h["sub"]) if h["title"] else "", part, " lead" if h.get("lead") else "", wall(part))
frag += '<footer class="end">%s</footer>\n' % "".join(
    '<p%s>%s</p>' % (' class="small"' if p.startswith("~") else "", p.lstrip("~")) for p in P["end"])

open(os.path.join(SRC, "studies.html"), "w", encoding="utf-8").write(frag)
shutil.copyfile(os.path.join(HERE, "drawing.js"), os.path.join(SRC, "js", "studies.js"))
print("src/studies.html     %d bytes" % len(frag.encode("utf-8")))
print("src/js/studies.js    %d bytes" % os.path.getsize(os.path.join(SRC, "js", "studies.js")))
