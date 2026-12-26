"""Make data/sky.json from the HYG star catalogue (v4.1, hygdata_v41.csv).

    python3 make_sky.py hygdata_v41.csv ../data/sky.json

Every star down to magnitude 5.8, in light years, seen from the Sun. The third axis points at Betelgeuse, the second is
as near to north as it can be, and the first is to the right of somebody looking that way.
Betelgeuse is put at 168 parsecs (Joyce and others, 2020). Stars with no measured distance are put very far away.
"""
import csv, json, math, sys

LY = 3.26156
rows = [r for r in csv.DictReader(open(sys.argv[1])) if r["proper"] != "Sol" and r["mag"] and float(r["mag"]) < 5.8]

def direction(r):
    a, d = math.radians(float(r["ra"]) * 15), math.radians(float(r["dec"]))
    return (math.cos(d) * math.cos(a), math.cos(d) * math.sin(a), math.sin(d))

def dot(a, b): return sum(x * y for x, y in zip(a, b))
def cross(a, b): return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])

betelgeuse = next(r for r in rows if r["proper"] == "Betelgeuse")
f = direction(betelgeuse)
u = tuple(n - f[2] * x for n, x in zip((0, 0, 1), f))
s = math.sqrt(dot(u, u)); u = tuple(x / s for x in u)
right = cross(f, u)

names = {"58Alp Ori": "betelgeuse", "19Bet Ori": "rigel", "24Gam Ori": "bellatrix", "46Eps Ori": "alnilam", "50Zet Ori": "alnitak",
         "34Del Ori": "mintaka", "53Kap Ori": "saiph", "44Iot Ori": "hatysa", "39Lam Ori": "meissa", "1Pi 3Ori": "pi3", "3Pi 4Ori": "pi4",
         "8Pi 5Ori": "pi5", "2Pi 2Ori": "pi2", "10Pi 6Ori": "pi6", "7Pi 1Ori": "pi1", "54Chi1Ori": "chi1", "62Chi2Ori": "chi2",
         "67Nu  Ori": "nu", "70Xi  Ori": "xi", "61Mu  Ori": "mu", "42    Ori": "sword"}
stars, named = [], {}
rows.sort(key=lambda r: float(r["mag"]))
for r in rows:
    d = float(r["dist"]) * LY
    if r is betelgeuse: d = 168 * LY
    if d > 30000: d = 30000
    v = direction(r)
    if r["bf"] in names: named[names[r["bf"]]] = len(stars)
    stars.append([round(dot(v, right) * d, 1), round(dot(v, u) * d, 1), round(dot(v, f) * d, 1), float(r["mag"]), float(r["ci"] or 0.4)])
json.dump({"stars": stars, "named": named}, open(sys.argv[2], "w"), separators=(",", ":"))
print(len(stars), sorted(set(names.values()) - set(named)))
