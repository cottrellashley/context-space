"""Write the page of Context Space into the site's source.

usage: python3 context-space/build.py

Reads, from this folder,
    page.html      the words and the controls
    page.css       the styles
    model.py       the points and their coordinates, the worlds, the paths, the rule of time
    drawing.js     the script that draws the picture and moves it
and writes
    ../src/studies.html    styles, page and model; the app sets this inside a shadow root, so neither side's styles
                           reach the other
    ../src/js/studies.js   the script; the site build splices it into app.js
Needs only Python 3. Run it after changing anything here, then run the site build.
"""
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "src")
sys.path.insert(0, HERE)
import model  # noqa: E402


def rd(*p):
    return open(os.path.join(*p), encoding="utf-8").read()


atlas = json.loads(rd(SRC, "data.json"))                       # the atlas's own names and numbers, for the doors
written = {n["id"]: n["title"] for n in atlas["nodes"] if os.path.exists(os.path.join(SRC, "lessons", n["id"] + ".html"))}
known = {p["id"] for p in model.POINTS}
for path in model.PATHS:                                       # a path may only pass through points that exist
    for pid in [i for c in path["chains"] for i in c] + [path["goal"]] + [l[k] for l in path["links"] for k in ("a", "b")]:
        assert pid in known, "the path to %s names an unknown point: %s" % (path["name"], pid)

page = "<style>\n%s</style>\n%s" % (rd(HERE, "page.css"), rd(HERE, "page.html"))
page += '<script type="application/json" id="s-data">%s</script>\n' % json.dumps(model.data(atlas["plates"], written), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
open(os.path.join(SRC, "studies.html"), "w", encoding="utf-8").write(page)
shutil.copy(os.path.join(HERE, "drawing.js"), os.path.join(SRC, "js", "studies.js"))
print("wrote src/studies.html (%.1f KB) and src/js/studies.js (%.1f KB)" % (len(page.encode()) / 1024, os.path.getsize(os.path.join(SRC, "js", "studies.js")) / 1024))
