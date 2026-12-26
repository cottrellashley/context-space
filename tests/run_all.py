"""Run every browser check against a built folder and say plainly what passed.

usage: python3 tests/run_all.py [built folder] [--quick]      (default folder: public)

--quick leaves out the page-by-page audit, which opens every view at two widths and takes a few minutes.
Needs Playwright for Python with Chromium:
    pip install -r tests/requirements.txt
    python3 -m playwright install chromium
"""
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
args = [a for a in sys.argv[1:] if not a.startswith("--")]
dist = os.path.abspath(args[0] if args else os.path.join(HERE, "..", "public"))
quick = "--quick" in sys.argv

RUNS = [
    ("the drawing of Context Space", ["check_context_space.py", dist]),
    ("the home chart, on a desk", ["check_chart.py", dist, "1360", "820"]),
    ("the home chart, on a phone", ["check_chart.py", dist, "390", "844", "1"]),
    ("wayfinding, on a desk", ["check_wayfinding.py", dist, "1360", "820"]),
    ("wayfinding, on a phone", ["check_wayfinding.py", dist, "390", "844", "1"]),
]
if not quick:
    RUNS += [("every page, on paper", ["check_pages.py", dist, "390,1360", "light"]),
             ("every page, on the blackboard", ["check_pages.py", dist, "390", "dark"])]

failed = []
for what, cmd in RUNS:
    r = subprocess.run([sys.executable, os.path.join(HERE, cmd[0])] + cmd[1:], capture_output=True, text=True)
    out = r.stdout + r.stderr
    if cmd[0] == "check_pages.py":
        found = re.findall(r"width (\d+): (\d+) views, (\d+) with findings", out)
        ok = r.returncode == 0 and bool(found) and all(n == "0" for _, _, n in found)
        note = ", ".join("%s views at %s wide" % (v, w) for w, v, _ in found)
    else:
        ok = r.returncode == 0 and "ALL PASS" in out
        note = "%d checks" % out.count("PASS  ")
    print("%s  %s (%s)" % ("PASS" if ok else "FAIL", what, note))
    if not ok:
        failed.append(what)
        print("\n".join("      " + line for line in out.strip().splitlines() if not line.startswith("PASS"))[-3000:])
print("\nALL PASS" if not failed else "\n%d FAILED: %s" % (len(failed), "; ".join(failed)))
sys.exit(1 if failed else 0)
