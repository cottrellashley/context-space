"""Makes data/space.json and js/things.js from the site as it stands, so that the prototype shows the real subjects and the real
drawings. Run from the root of the repository:

    python3 public/prototype/field/tools/extract.py [positions.json]

positions.json is optional: where each idea stands on the maps of geometry and field theory, read from the live page."""
import json, re, sys, pathlib

site = pathlib.Path("public")
here = site / "prototype/field"


def block(page, name):
    return json.loads(re.search(rf'id="{name}">(.*?)</script>', (site / page).read_text(), re.S).group(1))


space, subjects, ideas = block("studies.html", "s-data"), block("plates.html", "p-data"), json.loads((site / "data.json").read_text())

plates = {}
for field in subjects["fields"]:
    for p in field["plates"]:
        plates[p["id"]] = {"name": p["name"], "field": p["in"], "have": p["have"], "needs": list(p["needs"]), "deeper": list(p["deeper"])}

# how many lines join one field to another
ties = {}
for i, p in plates.items():
    for j in p["needs"] + p["deeper"]:
        a, b = sorted((p["field"], plates[j]["field"]))
        if a != b:
            ties[f"{a} {b}"] = ties.get(f"{a} {b}", 0) + 1

out = {
    "tall": space["tall"], "wide": space["wide"], "scale": space["scale"], "levels": space["levels"],
    "sheets": space["sheets"], "ago": space["ago"], "things": space["things"], "names": space["names"], "called": space["called"],
    "extents": space["extents"], "brain": space["geo"]["brain"],
    "fields": {k: {"name": v["name"], "say": v["say"], "figures": [{"draw": g["draw"][0], "plates": [p["id"] for p in g["plates"]]} for g in v.get("figures", [])]} for k, v in space["fields"].items()},
    "plates": plates, "ties": ties,
}
if len(sys.argv) > 1:
    seen = json.loads(pathlib.Path(sys.argv[1]).read_text())
    title = {n["id"]: n for n in ideas["nodes"]}
    region = {n: r for r in ideas["regions"] for n in r["order"]}
    maps = {}
    for name, groups in (("geometry", ["geometry"]), ("fieldtheory", ["integral", "renormalization", "flow", "gauge"])):
        nodes = {}
        for g in groups:
            for data, _, move, label in seen[g]:
                i = json.loads(data).get("id")
                if i in title or (i and i in region):
                    x, y = map(float, re.search(r"translate\(([-\d.]+)[ ,]+([-\d.]+)", move).groups())
                    n = title.get(i, {})
                    nodes[i] = {"title": n.get("title") or (label or i).split(".")[0], "short": n.get("short", ""), "x": x, "y": y,
                                "map": g, "region": region[i]["name"] if i in region else "", "needs": n.get("needs", []), "written": i in title}
        maps[name] = nodes
    out["maps"] = maps
elif (here / "data/space.json").exists():
    out["maps"] = json.loads((here / "data/space.json").read_text())["maps"]
(here / "data/space.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))

# the drawings, word for word
code = (site / "app.js").read_text()
start = code.index("const things = (() => {")
end = code.index("\n})();\n", start) + len("\n})();\n")
(here / "js/things.js").write_text("// The site's own drawings, taken from public/app.js by tools/extract.py. Change them there.\n/* eslint-disable */\nexport " + code[start:end].rstrip() + "\n")
print({k: len(v) for k, v in out["maps"].items()}, len(ties), "ties")
