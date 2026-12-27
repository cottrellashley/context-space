"""Writes packages/depths/src/data/molecules.json: the long molecules of living things, as pieces that repeat.

Lengths and angles of bonds are the usual ones (Engh and Huber 1991 for proteins), and the way that a chain turns is that
which was measured for each. Side groups and rings of sugar are given their shape by RDKit (BSD). Needs `rdkit` and `numpy`:

    python3 tools/crystals/molecules.py packages/depths/src/data/molecules.json
"""
import json
import math
import sys

import numpy as np
from rdkit import Chem
from rdkit.Chem import AllChem
from rdkit.Chem import rdMolTransforms as T

rad = math.radians


def next_atom(a, b, c, length, angle, twist):
    """Where the atom after a, b and c is, by its bond, the angle there and how it is turned about the bond before."""
    bc = (c - b) / np.linalg.norm(c - b)
    n = np.cross(b - a, bc)
    n /= np.linalg.norm(n)
    m = np.cross(n, bc)
    d = np.array([-math.cos(angle), math.sin(angle) * math.cos(twist), math.sin(angle) * math.sin(twist)]) * length
    return c + d[0] * bc + d[1] * m + d[2] * n


def backbone(torsions, repeats):
    """N, CA, C and O of a chain whose residues are turned as given, again and again."""
    n = np.array([0.0, 0, 0])
    ca = np.array([1.458, 0, 0])
    c = ca + 1.525 * np.array([-math.cos(rad(111.0)), math.sin(rad(111.0)), 0])
    out = [[n, ca, c]]
    turns = torsions * repeats
    for i in range(1, len(turns)):
        psi = rad(turns[i - 1][1])
        n = next_atom(*out[-1], 1.329, rad(117.2), psi)
        ca = next_atom(out[-1][1], out[-1][2], n, 1.458, rad(121.7), math.pi)
        c = next_atom(out[-1][2], n, ca, 1.525, rad(111.0), rad(turns[i][0]))
        out.append([n, ca, c])
    whole = []
    for i, (n, ca, c) in enumerate(out):
        o = next_atom(n, ca, c, 1.231, rad(120.1), rad(turns[i][1]) + math.pi)
        whole.append([n, ca, c, o])
    return np.array(whole)


def screw(P, Q):
    """The turn and the step along a line that bring the places P to Q: the line, a point on it, the angle and the step."""
    p0, q0 = P.mean(0), Q.mean(0)
    u, _, vt = np.linalg.svd((P - p0).T @ (Q - q0))
    d = np.sign(np.linalg.det(vt.T @ u.T))
    R = vt.T @ np.diag([1, 1, d]) @ u.T
    t = q0 - R @ p0
    angle = math.acos(max(-1, min(1, (np.trace(R) - 1) / 2)))
    w, v = np.linalg.eig(R)
    axis = np.real(v[:, np.argmin(abs(w - 1))])
    axis /= np.linalg.norm(axis)
    if axis @ np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]) < 0:
        axis = -axis
    step = axis @ t
    if step < 0:
        axis, angle, step = -axis, -angle, -step
    side = t - axis * (axis @ t)
    point = np.linalg.lstsq(np.eye(3) - R, side, rcond=None)[0]
    point -= axis * (axis @ point)
    return axis, point, angle, step


def along(axis, point, xyz):
    """The places with the line as x."""
    y = np.cross(axis, [0.3, 0.8, 0.52])
    y /= np.linalg.norm(y)
    z = np.cross(axis, y)
    d = np.asarray(xyz) - point
    return np.stack([d @ axis, d @ y, d @ z], -1)


def helix(torsions):
    k = len(torsions)
    b = backbone(torsions, 6)
    axis, point, angle, step = screw(b[k:2 * k].reshape(-1, 3), b[2 * k:3 * k].reshape(-1, 3))
    return along(axis, point, b[2 * k:3 * k].reshape(-1, 3)).reshape(k, 4, 3), angle, step


SIDES = {
    'A': ('C', []), 'S': ('CO', [-60]), 'V': ('C(C)C', [175]), 'L': ('CC(C)C', [-65, 175]), 'E': ('CCC(=O)O', [-65, 180, 10]),
    'Q': ('CCC(=O)N', [-65, 180, 10]), 'K': ('CCCCN', [-65, 180, 180, 180]), 'R': ('CCCNC(=N)N', [-65, 180, 180, 180]),
    'I': ('[C@@H](CC)C', [-65, 170]), 'D': ('CC(=O)O', [-65, -20]), 'C': ('CS', [-60]), 'F': ('Cc1ccccc1', [-70, 90]),
    'Y': ('Cc1ccc(O)cc1', [-70, 90]), 'N': ('CC(=O)N', [-65, -20]), 'T': ('[C@H](O)C', [-60]), 'M': ('CCSC', [-65, 180, 180]),
}


def side(smiles, chis):
    m = Chem.AddHs(Chem.MolFromSmiles(f'CC(=O)N[C@@H]({smiles})C(=O)NC'))
    AllChem.EmbedMolecule(m, randomSeed=7)
    q = m.GetSubstructMatch(Chem.MolFromSmarts('CC(=O)N[CX4;H1]([#6])C(=O)NC'))
    c0, n, ca, cb, c = q[1], q[3], q[4], q[5], q[6]
    conf = m.GetConformer()
    # the side group with nothing of the main chain, in the order that it is met
    seen, line = {ca, cb}, [cb]
    for a in line:
        for b in m.GetAtomWithIdx(a).GetNeighbors():
            if b.GetIdx() not in seen and b.GetAtomicNum() > 1:
                seen.add(b.GetIdx())
                line.append(b.GetIdx())
    AllChem.MMFFOptimizeMolecule(m)
    T.SetDihedralDeg(conf, c0, n, ca, c, -60)
    chain = [n, ca, cb]
    for chi in chis:
        after = [b.GetIdx() for b in m.GetAtomWithIdx(chain[-1]).GetNeighbors() if b.GetAtomicNum() > 1 and b.GetIdx() not in chain]
        if not after:
            break
        T.SetDihedralDeg(conf, chain[-3], chain[-2], chain[-1], after[0], chi)
        chain.append(after[0])
    p = conf.GetPositions()
    x = (p[c] - p[ca]) / np.linalg.norm(p[c] - p[ca])
    y = p[n] - p[ca]
    y -= x * (x @ y)
    y /= np.linalg.norm(y)
    z = np.cross(x, y)
    return [[m.GetAtomWithIdx(a).GetSymbol(), *(round(float((p[a] - p[ca]) @ w), 3) for w in (x, y, z))] for a in line]


def ring(smiles, handed):
    """The same for proline, whose side group comes back to the nitrogen, and for proline with an OH on it."""
    m = Chem.AddHs(Chem.MolFromSmiles(smiles))
    assert [c[1] for c in Chem.FindMolChiralCenters(m, useLegacyImplementation=False)] == handed
    AllChem.EmbedMolecule(m, randomSeed=5)
    AllChem.MMFFOptimizeMolecule(m)
    q = m.GetSubstructMatch(Chem.MolFromSmarts('[N;R]1[C;R][C;R][C;R][C;R]1C(=O)NC'))
    n, cd, cg, cb, ca, c = q[:6]
    p = m.GetConformer().GetPositions()
    line = [cb, cg, cd] + [b.GetIdx() for b in m.GetAtomWithIdx(cg).GetNeighbors() if b.GetSymbol() == 'O']
    f = frame([p[n], p[ca], p[c]])
    return [[m.GetAtomWithIdx(a).GetSymbol(), *(round(float(x), 3) for x in f @ (p[a] - p[ca]))] for a in line]


def frame(res):
    x = (res[2] - res[1]) / np.linalg.norm(res[2] - res[1])
    y = res[0] - res[1]
    y = y - x * (x @ y)
    y /= np.linalg.norm(y)
    return np.stack([x, y, np.cross(x, y)])


def sugar(smiles, start):
    """A short chain of sugar rings, and which atoms link them."""
    m = Chem.AddHs(Chem.MolFromSmiles(smiles))
    AllChem.EmbedMolecule(m, randomSeed=11 + start)
    AllChem.MMFFOptimizeMolecule(m, maxIters=4000)
    rings = m.GetSubstructMatches(Chem.MolFromSmarts('[O;R]1[C;R]([O])[C;R]([O,N])[C;R](O)[C;R](O)[C;R]1C'))
    return m, [(r, s) for r in rings for s in rings if r is not s and r[2] == s[8]]


def turned(m, link, phi, psi):
    conf = m.GetConformer()
    for r, s in link:
        # r is bound by its first carbon to the fourth of s
        T.SetDihedralDeg(conf, r[0], r[1], r[2], s[7], phi)
        T.SetDihedralDeg(conf, r[1], r[2], s[7], s[9], psi)
    return conf.GetPositions()


def chain_of(smiles, phi, psi, step):
    best = None
    for start in range(10):
        m, link = sugar(smiles, start)
        r, s = link[len(link) // 2]
        for dp in range(-28, 29, 4):
            for dq in range(-28, 29, 4):
                p = turned(m, link, phi + dp, psi + dq)
                axis, point, angle, rise = screw(p[list(s)], p[list(r)])
                off = abs(abs(math.degrees(angle)) - 180) / 8 + abs(rise - step) * 2
                if best is None or off < best[0]:
                    best = (off, m, link, r, s, p, axis, point, angle, rise)
    _, m, link, r, s, p, axis, point, angle, rise = best
    print('  chain', round(math.degrees(angle), 1), 'degrees and', round(rise, 2), 'angstrom a ring')
    # all that hangs on this ring, without the oxygen that belongs to the next
    seen, line = set(r) - {r[8]}, [a for a in r if a != r[8]]
    stop = {s[7], r[8]} | {q[7] for q, _ in link if q is not r}
    for a in line:
        for b in m.GetAtomWithIdx(a).GetNeighbors():
            if b.GetIdx() not in seen and b.GetIdx() not in stop:
                seen.add(b.GetIdx())
                line.append(b.GetIdx())
    q = along(axis, point, p[line])
    kinds = [m.GetAtomWithIdx(a).GetSymbol() for a in line]
    # what can still turn: each OH, the CH2OH at the end of the ring, and what hangs on a nitrogen
    at = {a: i for i, a in enumerate(line)}
    rotors = []
    for b in m.GetBonds():
        for a, c in ((b.GetBeginAtomIdx(), b.GetEndAtomIdx()), (b.GetEndAtomIdx(), b.GetBeginAtomIdx())):
            if a not in at or c not in at or b.IsInRing() or m.GetAtomWithIdx(c).GetDegree() < 2:
                continue
            on, line_ = {a, c}, [c]
            for k in line_:
                for n in m.GetAtomWithIdx(k).GetNeighbors():
                    if n.GetIdx() not in on:
                        on.add(n.GetIdx())
                        line_.append(n.GetIdx())
            if a in r and all(k in at for k in line_) and len(line_) < 9 or m.GetAtomWithIdx(c).GetSymbol() == 'O' and len(line_) == 2:
                if all(k in at for k in line_):
                    rotors.append((at[a], at[c], [at[k] for k in line_[1:]]))
    near = Chem.GetDistanceMatrix(m)[np.ix_(line, line)]
    charge = []
    for a in line:
        x = m.GetAtomWithIdx(a)
        by = {n.GetSymbol() for n in x.GetNeighbors()}
        polar = 'O' in by or 'N' in by
        charge.append({'H': 0.42 if 'O' in by else 0.31 if 'N' in by else 0.05, 'O': -0.62 if 'H' in by else -0.45, 'N': -0.46, 'C': 0.2 if polar else -0.05}[x.GetSymbol()])
    # the ring lies in the plane of x and y
    ring = q[[line.index(a) for a in (r[0], r[1], r[3], r[5], r[7], r[9])]]
    _, _, vt = np.linalg.svd(ring - ring.mean(0))
    tip = math.atan2(vt[2][1], vt[2][2])
    c, d = math.cos(tip), math.sin(tip)
    q = q @ np.array([[1, 0, 0], [0, c, d], [0, -d, c]])
    print('  its ring is', round(math.degrees(math.acos(abs(vt[2][0]))), 1), 'degrees from the line')
    return kinds, q, (rotors, near, np.array(charge))


def spun(q, rotor, angle):
    a, b, moves = rotor
    axis = (q[b] - q[a]) / np.linalg.norm(q[b] - q[a])
    v = q[moves] - q[a]
    c, d = math.cos(angle), math.sin(angle)
    out = q.copy()
    out[moves] = q[a] + v * c + np.cross(axis, v) * d + np.outer(v @ axis, axis) * (1 - c)
    return out


def settled(kinds, q, how, repeat, B, A, second, flip):
    """Turns what can turn, tips the chain and slides the second one until nothing is too close and the hydrogens hold."""
    rotors, near, charge = how
    polar = np.array([k == 'H' and c > 0.2 for k, c in zip(kinds, charge)])
    size = np.array([{'C': 1.95, 'O': 1.68, 'N': 1.8, 'H': 1.3}[k] for k in kinds])
    size[polar] = 0.65
    M = np.array([[repeat, 0, 0], B, A], float)
    shifts = np.array([[i, j, k] for i in (-1, 0, 1) for j in (-1, 0, 1) for k in (-1, 0, 1)]) @ M

    def copies(q, second):
        half = q * [1, -1, -1] + [repeat / 2, 0, 0]
        turn = np.array([-1, -1, 1] if flip else [1, 1, 1])
        return np.concatenate([q, half, q * turn + second, half * turn + second])

    def cost(q, second):
        all_ = copies(q, second)
        d = np.linalg.norm(q[:, None, None] - (all_[None, :, None] + shifts[None, None]), axis=-1)
        own = np.full(d.shape, True)
        own[:, :len(q), 13] = near > 2
        r = np.maximum(np.tile(size, 4)[None, :, None] + size[:, None, None], 0.1)
        x = (r / np.maximum(d, 0.7)) ** 6
        held = 332 * 0.5 * charge[:, None, None] * np.tile(charge, 4)[None, :, None] / np.maximum(d, 0.9)
        return float((np.where(own & (d < 9), np.minimum(0.09 * (x * x - 2 * x), 60) + held * (1 - (d / 9) ** 2) ** 2 * (d < 9), 0)).sum())

    def tipped(q, angle):
        c, d = math.cos(rad(angle)), math.sin(rad(angle))
        return q @ np.array([[1, 0, 0], [0, c, d], [0, -d, c]])

    # from several ways to begin, the one that comes out best
    longest = max(rotors, key=lambda r: len(r[2]))
    found = []
    for start in (0, 120, 240):
        for tip in (-16, 0, 16):
            t = tipped(spun(q, longest, rad(start)), tip)
            found.append((cost(t, second), t))
    found = [settle(t, second, cost, tipped, rotors) for _, t in sorted(found, key=lambda f: f[0])[:5]]
    _, q, second = min(found, key=lambda f: f[0])
    all_ = copies(q, second)
    d = np.linalg.norm(q[:, None, None] - (all_[None, :, None] + shifts[None, None]), axis=-1)
    d[:, :len(q), 13] = np.where(near > 3, d[:, :len(q), 13], 9)
    heavy = np.array([k != 'H' for k in kinds])
    link = d < 1.6
    d = np.where(link & heavy[:, None, None] & np.tile(heavy, 4)[None, :, None], 9, d)
    h = d[polar][:, np.tile(np.array([k in 'ON' for k in kinds]), 4)]
    # what is one bond further than the link between two rings is always near, and nothing to worry about
    print('  closest: heavy', sorted(round(float(x), 2) for x in d[heavy][:, np.tile(heavy, 4)].reshape(int(heavy.sum()), -1).min(1))[:6],
          'with a plain hydrogen', sorted(round(float(x), 2) for x in d[~heavy & ~polar].reshape(int((~heavy & ~polar).sum()), -1).min(1))[:6],
          'each OH to the next oxygen', [round(float(x), 2) for x in h.reshape(len(h), -1).min(1)])
    return q, second


def settle(q, second, cost, tipped, rotors):
    best = cost(q, second)
    for sweep in range(7):
        before = best
        for rotor in rotors:
            fine = 10 if sweep < 2 else 3
            tries = [spun(q, rotor, rad(a)) for a in (range(0, 360, 10) if sweep < 2 else range(-15, 16, fine))]
            costs = [cost(t, second) for t in tries]
            if min(costs) < best:
                best, q = min(costs), tries[int(np.argmin(costs))]
        for a in (-9, -6, -3, -1, 1, 3, 6, 9):
            t = tipped(q, a)
            if cost(t, second) < best:
                best, q = cost(t, second), t
        for way in np.eye(3):
            for d in (-1.2, -0.6, -0.3, -0.1, 0.1, 0.3, 0.6, 1.2):
                t = second + way * d
                if cost(q, t) < best:
                    best, second = cost(q, t), t
        if before - best < 0.05 and sweep > 2:
            break
    return best, q, second


def cell(kinds, q, repeat, B, A, second, flip):
    """The atoms of a cell with two chains: its three sides, and the places as shares of them."""
    whole = []
    half = q * [1, -1, -1] + [repeat / 2, 0, 0]
    for k, (a, b) in enumerate(zip(q, half)):
        for v in (a, b):
            whole.append((kinds[k], v))
            w = v * ([-1, -1, 1] if flip else [1, 1, 1]) + second
            whole.append((kinds[k], w))
    M = np.array([[repeat, 0, 0], B, A], float)
    out = [[k, *(round(float(x) % 1, 4) for x in np.linalg.solve(M.T, v))] for k, v in whole]
    return {'sides': [[round(float(x), 3) for x in row] for row in M], 'atoms': out}


def main(out):
    data = {'helix': {}, 'side': {}, 'chain': {}}
    for name, torsions in {'coil': [(-62.0, -43.0)], 'strand': [(-119.0, 125.0)]}.items():
        best = helix(torsions)
        b, angle, step = best
        print(name, 'turns', round(math.degrees(angle), 1), 'and steps', round(step, 2))
        res = b[0]
        data['helix'][name] = {
            'turn': round(angle, 5), 'step': round(step, 4),
            'atoms': [[k, *(round(float(x), 3) for x in v)] for k, v in zip('NCCO', res)],
            'frame': [[round(float(x), 4) for x in row] for row in frame(res)],
        }
    for k, (s, chis) in SIDES.items():
        data['side'][k] = side(s, chis)
    data['side']['P'] = ring('CC(=O)N1CCC[C@H]1C(=O)NC', ['S'])
    data['side']['O'] = ring('CC(=O)N1C[C@H](O)C[C@H]1C(=O)NC', ['R', 'S'])
    # collagen, after the crystal of (Pro-Pro-Gly)10 (Berisio and others 2002). Three chains go round one line, and each is as
    # far on from the one before as a third of what brings three residues to the next three. The angles measured there are
    # -74.5 164.3, -60.1 152.4 and -71.7 175.9. With our bonds they have to be up to two degrees different, so that each
    # glycine reaches the next chain, 2.95 angstrom away
    b, angle, step = helix([(-76.1, 162.7), (-60.8, 151.5), (-72.1, 174.2)])
    print('triple turns', round(math.degrees(angle), 1), 'and steps', round(step, 2), 'every three residues')
    data['helix']['triple'] = {
        'turn': round(angle, 5), 'step': round(step, 4),
        'atoms': [[k, *(round(float(x), 3) for x in v)] for res in b for k, v in zip('NCCO', res)],
        'frame': [[[round(float(x), 4) for x in row] for row in frame(res)] for res in b],
    }
    glucose = 'OC[C@H]1O[C@@H](O[C@H]2[C@H](O)[C@@H](O)[C@H](O[C@H]3[C@H](O)[C@@H](O)[C@H](O[C@H]4[C@H](O)[C@@H](O)[C@H](O)O[C@@H]4CO)O[C@@H]3CO)O[C@@H]2CO)[C@H](O)[C@@H](O)[C@@H]1O'
    print('cellulose')
    kinds, q, how = chain_of(glucose, -93, -145, 5.19)
    # after Nishiyama, Langan and Chanzy (2002): the sheets of cellulose I beta
    A = [0, 7.784 * math.cos(rad(96.55)), 7.784 * math.sin(rad(96.55))]
    second = np.array([2.6, 8.201 / 2 + A[1] / 2, A[2] / 2])
    q, second = settled(kinds, q, how, 10.38, [0, 8.201, 0], A, second, False)
    data['chain']['cellulose'] = cell(kinds, q, 10.38, [0, 8.201, 0], A, second, False)
    chitin = glucose.replace('[C@H](O)[C@@H](O)[C@H](O[C@H]3', '[C@H](O)[C@@H](NC(C)=O)[C@H](O[C@H]3').replace(
        '[C@H](O)[C@@H](O)[C@H](O[C@H]4', '[C@H](O)[C@@H](NC(C)=O)[C@H](O[C@H]4')
    print('chitin')
    kinds, q, how = chain_of(chitin, -91, -148, 5.16)
    # after Sikorski, Hori and Wada (2009): in alpha chitin the chains run up and down by turns
    second = np.array([1.3, 18.86 / 2, 4.74])
    q, second = settled(kinds, q, how, 10.33, [0, 18.86, 0], [0, 0, 4.74 * 2], second, True)
    data['chain']['chitin'] = cell(kinds, q, 10.33, [0, 18.86, 0], [0, 0, 4.74 * 2], second, True)
    with open(out, 'w') as f:
        f.write(json.dumps(data, separators=(',', ':')).replace('},"', '},\n"') + '\n')


main(sys.argv[1])
