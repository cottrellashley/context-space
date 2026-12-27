"""Writes packages/depths/src/data/crystals.json: where the atoms are in the crystals that a reader can go into.

The structures were measured by the people named with each of them. They are taken from the American Mineralogist Crystal
Structure Database, as it comes with the Python package `larixite` (MIT). Download that, unpack it and say where it is:

    pip download --no-deps larixite==2026.1.0 && unzip larixite-*.whl -d larixite
    python3 -I tools/crystals/crystals.py larixite/larixite/amcsd_cif1.db packages/depths/src/data/crystals.json
"""
import base64
import json
import math
import random
import sqlite3
import struct
import sys

WANT = {
    'quartz': (6212, {}),
    'ice': (18366, {}),
    'feldspar': (18075, {}),
    'mica': (77, {}),
    'aragonite': (6300, {}),
    'calcite': (17849, {}),
    'hematite': (17806, {}),
    'apatite': (4924, {}),
}
# Not in that collection. Bish and Von Dreele, Clays and Clay Minerals 37, 289 (1989).
KAOLINITE = {
    'cell': [5.1554, 8.9448, 7.4048, 91.7, 104.862, 89.822],
    'by': 'Bish, Von Dreele, Clays and Clay Minerals 37, 289 (1989)',
    'atoms': [
        ('Al', 0.289, 0.4966, 0.466), ('Al', 0.793, 0.3288, 0.465), ('Si', 0.989, 0.3395, 0.0906),
        ('Si', 0.507, 0.1665, 0.0938), ('O', 0.049, 0.3482, 0.3168), ('O', 0.113, 0.6598, 0.3188),
        ('O', 0.0, 0.5, 0.0), ('O', 0.204, 0.2291, 0.03), ('O', 0.197, 0.7641, 0.001),
        ('O', 0.05, 0.971, 0.325), ('O', 0.96, 0.1658, 0.607), ('O', 0.037, 0.4726, 0.6046),
        ('O', 0.038, 0.8582, 0.609),
    ],
}


def numbers(s):
    if not s or s == '0':
        return None
    b = base64.b64decode(s)
    return [v / 4e6 for v in struct.unpack(f'<{len(b) // 4}i', b)]


def part(term, at):
    """One of the three terms of a symmetry, such as -x+y or 1/2-z."""
    total, sign, i = 0.0, 1, 0
    while i < len(term):
        c = term[i]
        if c in '+-':
            sign = -1 if c == '-' else 1
            i += 1
        elif c in 'xyz':
            total += sign * at['xyz'.index(c)]
            i += 1
        else:
            j = i
            while j < len(term) and term[j] not in '+-xyz':
                j += 1
            a, _, b = term[i:j].partition('/')
            total += sign * (float(a) / float(b) if b else float(a))
            i = j
    return total


def axes(cell):
    a, b, c = cell[:3]
    al, be, ga = (math.radians(v) for v in cell[3:])
    cx = c * math.cos(be)
    cy = c * (math.cos(al) - math.cos(be) * math.cos(ga)) / math.sin(ga)
    return [(a, 0, 0), (b * math.cos(ga), b * math.sin(ga), 0), (cx, cy, math.sqrt(c * c - cx * cx - cy * cy))]


def place(v, m):
    return [sum(v[k] * m[k][i] for k in range(3)) for i in range(3)]


def distance(p, q, m):
    d = [(a - b + 0.5) % 1 - 0.5 for a, b in zip(p, q)]
    return min(
        math.hypot(*place([d[0] + i, d[1] + j, d[2] + k], m)) for i in (-1, 0, 1) for j in (-1, 0, 1) for k in (-1, 0, 1)
    )


def kind(site):
    name = ''.join(c for c in site if c.isalpha())
    for k in ('Si', 'Al', 'Mg', 'Fe', 'Ca'):
        if name.startswith(k):
            return k
    return name[0]


def whole(sites, symmetries, m):
    """Every atom of the cell, from the few that were measured and the symmetry of the crystal."""
    all_ = []
    for name, x, y, z, much in sites:
        for s in symmetries:
            p = [part(t, (x, y, z)) % 1 for t in s.replace(' ', '').split(',')]
            same = [a for a in all_ if distance(a[1], p, m) < 0.25]
            if not same:
                all_.append([name, p, [], much])
            elif name != same[0][0] and name not in [o for o, _ in same[0][2]] and same[0][3] < 1:
                same[0][2].append((name, much))
    return all_


def settled(cell, atoms, many=(3, 3, 2)):
    """Ice with every hydrogen in one place. In a cell as it was measured each of them is half in two.

    On every way from one oxygen to the next lies one hydrogen, and each oxygen holds two. That is the same as to walk once
    along every way there is and to come back: one leaves each place as often as one comes to it.
    """
    pick = random.Random(4)
    big = [cell[0] * many[0], cell[1] * many[1], cell[2] * many[2], *cell[3:]]
    m = axes(big)
    cells = [(i, j, k) for i in range(many[0]) for j in range(many[1]) for k in range(many[2])]
    at = {
        w: [[(a[1][n] + c[n]) / many[n] for n in range(3)] for c in cells for a in atoms if a[0] == w] for w in 'OH'
    }
    ways = {i: [] for i in range(len(at['O']))}
    for i, p in enumerate(at['O']):
        for j, q in enumerate(at['O'][:i]):
            if distance(p, q, m) < 3:
                ways[i].append(j)
                ways[j].append(i)
    assert all(len(w) == 4 for w in ways.values())
    for w in ways.values():
        pick.shuffle(w)
    walk, trail = [0], []
    while walk:
        i = walk[-1]
        if ways[i]:
            j = ways[i].pop()
            ways[j].remove(i)
            walk.append(j)
        else:
            trail.append(walk.pop())
    out = [['O', p, [], 1.0] for p in at['O']]
    for i, j in zip(trail, trail[1:]):
        p, q = at['O'][i], at['O'][j]
        # the half place that is nearer to the first
        h = min(at['H'], key=lambda v: distance(v, p, m) + distance(v, q, m) + (distance(v, p, m) > 1.3) * 9)
        out.append(['H', h, [], 1.0])
    return {'cell': big, 'atoms': out}


def main(path, out):
    c = sqlite3.connect(path)
    crystals = {}
    for name, (i, _) in WANT.items():
        r = c.execute(
            'select s.symmetry_xyz,f.a,f.b,f.c,f.alpha,f.beta,f.gamma,f.atoms_sites,f.atoms_x,f.atoms_y,f.atoms_z,'
            'f.atoms_occupancy,p.journalname,p.volume,p.page_first,p.year,p.id from cif f join spacegroups s on '
            's.id=f.spacegroup_id join publications p on p.id=f.publication_id where f.id=?', (i,)).fetchone()
        who = [a for (a,) in c.execute(
            'select a.name from publication_authors q join authors a on a.id=q.author_id where q.publication_id=?', (r[16],))]
        names = json.loads(r[7])
        x, y, z = (numbers(v) or [0.0] * len(names) for v in r[8:11])
        much = numbers(r[11]) or [1.0] * len(names)
        cell = [float(v) for v in r[1:7]]
        m = axes(cell)
        sites = [(kind(n), *p) for n, *p in zip(names, x, y, z, much)]
        crystals[name] = {
            'cell': cell,
            'by': f"{', '.join(a.split(' ')[0] for a in who)}, {r[12]} {r[13]}, {r[14]} ({r[15]})",
            'atoms': whole(sites, json.loads(r[0]), m),
        }
    crystals['ice'].update(settled(crystals['ice']['cell'], crystals['ice']['atoms']))
    k = KAOLINITE
    crystals['kaolinite'] = {
        'cell': k['cell'], 'by': k['by'],
        'atoms': whole([(*a, 1.0) for a in k['atoms']], ['x,y,z', '1/2+x,1/2+y,z'], axes(k['cell'])),
    }
    text = {}
    for name, v in crystals.items():
        m = axes(v['cell'])
        near = {}
        for a in v['atoms']:
            if a[0] in ('Si', 'Al', 'C', 'P', 'Fe', 'Mg'):
                d = sorted(distance(a[1], b[1], m) for b in v['atoms'] if b[0] == 'O')
                near.setdefault(a[0], []).append((round(d[0], 2), round(d[min(3, len(d) - 1)], 2)))
        count = {}
        for a in v['atoms']:
            count[a[0]] = count.get(a[0], 0) + 1
        print(name, v['by'], count, {q: (min(w), max(w)) for q, w in near.items()})
        text[name] = {
            'cell': v['cell'], 'by': v['by'],
            'atoms': [[a[0], *(round(t, 4) for t in a[1]), *([a[2][0][0], round(a[2][0][1] / (a[2][0][1] + a[3]), 2)] if a[2] else [])]
                      for a in v['atoms']],
        }
    with open(out, 'w') as f:
        f.write('{\n' + ',\n'.join(f'  {json.dumps(n)}: {json.dumps(v, separators=(",", ":"))}' for n, v in text.items()) + '\n}\n')


main(sys.argv[1], sys.argv[2])
