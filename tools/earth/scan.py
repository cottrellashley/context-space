"""Lay the open scan of the headland into the flat map of the place, in metres, and check it against what was measured.

Scan: "Poseidon Temple at Sounion, Greece" by aumakua, 2017, from two drone films, CC BY 4.0,
https://zenodo.org/records/10328147 (from Objaverse 1.0). It has no scale and no north of its own.

Scale, turn and place come from the temple: the axes of its nine southern and six northern columns were found by
cutting the scan at the middle of the shafts. 2.522 m from axis to axis is Dinsmoor's measure (Hesperia 9, 1940).
"""
import json, struct, io, math, sys
import numpy as np
from PIL import Image
from place import *

PER_UNIT = 2.522 / 0.13708           # metres in one unit of the scan
S, N = np.array([[.2030, -7.9102], [1.2806, -8.1137]]), np.array([[.4783, -8.6418], [1.1499, -8.7722]])
FLOOR = None

def read(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); body = b[28 + n:]
    def take(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        t = {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        z = np.dtype(t).itemsize * c; st = v.get('byteStride') or z
        r = np.frombuffer(body, np.uint8, offset=o, count=st * (a['count'] - 1) + z)
        return np.lib.stride_tricks.as_strided(r, (a['count'], z), (st, 1)).copy().view(t).reshape(-1, c)
    pics = []
    for im in j['images']:
        v = j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0)
        pics.append(np.asarray(Image.open(io.BytesIO(body[o:o + v['byteLength']])).convert('RGB')))
    parts = [(take(p['attributes']['POSITION']).astype(float), take(p['indices']).reshape(-1, 3).astype(int), take(p['attributes']['TEXCOORD_0']), p['material']) for m in j['meshes'] for p in m['primitives']]
    return parts, pics

def to_flat_map(P):
    """Scan units to metres east, north and up of the middle of the temple's floor."""
    u = S[1] - S[0]; u = u / np.linalg.norm(u); n = np.array([-u[1], u[0]])      # along the temple to its front, and to the south
    if n[1] < 0: n = -n
    east_end = (S[1] @ u + N[1] @ u) / 2 + 2.93 / PER_UNIT      # the second column stands 2.93 m in from the edge of the floor
    mid = u * (east_end - 31.15 / 2 / PER_UNIT) + n * ((S @ n).mean() + (N @ n).mean()) / 2
    q = (P[:, [0, 2]] - mid) * PER_UNIT; t, s = q @ u, q @ n
    a = math.radians(AXIS); b = a + math.pi / 2
    return np.stack([t * math.sin(a) + s * math.sin(b), t * math.cos(a) + s * math.cos(b), P[:, 1] * PER_UNIT], 1), t, s

def cast(P, F, U, pic, half_side, n):
    """Look straight down: height and colour on a grid of n by n."""
    z = np.full((n, n), -1e9, np.float32); c = np.zeros((n, n, 3), np.uint8); step = 2 * half_side / n
    x, y = (P[:, 0] + half_side) / step, (half_side - P[:, 1]) / step; q = np.stack([x, y], 1)
    a, b, e = q[F[:, 0]], q[F[:, 1]], q[F[:, 2]]
    L = np.maximum(np.linalg.norm(b - a, axis=1), np.maximum(np.linalg.norm(e - a, axis=1), np.linalg.norm(e - b, axis=1))) * 1.4
    h = pic.shape[0]
    for m in [2, 4, 8, 16, 32, 64, 128]:
        k = np.where((L <= m) & (L > (m // 2 if m > 2 else -1)))[0]
        if not len(k): continue
        g = np.array([(i / m, j / m) for i in range(m + 1) for j in range(m + 1 - i)], np.float32); w = np.concatenate([1 - g.sum(1, keepdims=True), g], 1)
        for f in np.array_split(k, len(k) * len(g) // 3000000 + 1):
            pp = np.einsum('kw,twc->tkc', w, q[F[f]]).reshape(-1, 2); hh = np.einsum('kw,tw->tk', w, P[:, 2][F[f]]).ravel(); uu = np.einsum('kw,twc->tkc', w, U[F[f]]).reshape(-1, 2)
            i, j = np.floor(pp[:, 0]).astype(int), np.floor(pp[:, 1]).astype(int); ok = (i >= 0) & (i < n) & (j >= 0) & (j < n); i, j, hh, uu = i[ok], j[ok], hh[ok], uu[ok]
            col = pic[np.clip((uu[:, 1] % 1 * h).astype(int), 0, h - 1), np.clip((uu[:, 0] % 1 * h).astype(int), 0, h - 1)]
            o = np.argsort(hh, kind='stable'); i, j, hh, col = i[o], j[o], hh[o], col[o]; up = hh > z[j, i]; z[j[up], i[up]] = hh[up]; c[j[up], i[up]] = col[up]
    return z, c

if __name__ == '__main__':
    parts, pics = read(sys.argv[1])
    print('metres per unit', round(PER_UNIT, 3))
    n_ = lambda A: A
    u = S[1] - S[0]; u /= np.linalg.norm(u); n = np.array([-u[1], u[0]]); n = n if n[1] > 0 else -n
    print('rows apart', round(abs((S @ n).mean() - (N @ n).mean()) * PER_UNIT, 2), 'm; published floor 13.48 less twice 0.56 =', 12.36)
    out = {}
    for k, name in [(128, 'near'), (256, 'wide')]:
        P, _, _ = to_flat_map(parts[2][0]); z, c = cast(P, parts[2][1], parts[2][2], pics[1], k, SIDE); out[f'z{k}'] = z; out[f'c{k}'] = c
    P0 = np.concatenate([p[0] for p in parts[:2]]); F0 = np.concatenate([parts[0][1], parts[1][1] + len(parts[0][0])]); U0 = np.concatenate([p[2] for p in parts[:2]])
    P, t, s = to_flat_map(P0); z, c = cast(P, F0, U0, pics[0], 32, SIDE); out['zt'] = z; out['ct'] = c; out['mesh'] = P; out['faces'] = F0
    np.savez(f'{WORK}/scan.npz', **out)
    dem = np.load(f'{WORK}/square00.npz')['h']; z = out['z128']; ok = (z > -1e8)
    d = (dem - z)[ok]; print('covers', round(ok.mean(), 2), 'height to add: median', np.median(d), 'spread', np.percentile(d, [5, 25, 75, 95]))
