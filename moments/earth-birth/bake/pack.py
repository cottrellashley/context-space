"""Packs a run of impact.cpp for the page: only the matter that is ever near a surface, since the rest is never seen.

python3 pack.py <run prefix> <output name> [last hour]

For each kept moment and particle, twelve bytes: place (three signed 16-bit numbers, finer near the middle), heat, density, and
the way the surface faces there. Moments are stored as the change from the one before, byte plane by byte plane, then deflated.
"""
import sys, glob, json, zlib
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

SPAN = 400.0                                         # Earth radii, the farthest that is told apart
pre, out = sys.argv[1], sys.argv[2]
last = float(sys.argv[3]) if len(sys.argv) > 3 else 1e9

def load(f):
    b = open(f, 'rb').read(); n, k = np.frombuffer(b[:8], np.int32); return float(np.frombuffer(b[8:12], np.float32)[0]), np.frombuffer(b[12:], np.float32).reshape(n, k).astype(np.float64)

frames = [(t, a) for t, a in map(load, sorted(glob.glob(pre + '-*.bin'))) if t <= last]
hours = np.array([t for t, _ in frames]); n = len(frames[0][1])
near, faces, mids = np.zeros(n, bool), [], []
for t, a in frames:
    x = a[:, :3]; d, i = cKDTree(x).query(x, k=33, workers=-1); off = x - x[i].mean(1); far = np.linalg.norm(off, axis=1); share = far / d[:, -1]
    top = share > 0.20; near |= top; faces.append(np.where(top[:, None], off / np.maximum(far, 1e-9)[:, None], 0))
    thick = a[:, 6] > 3000; c = np.median(x[thick], 0); w = np.linalg.norm(x - c, axis=1) < 1.3; mids.append(x[w & thick].mean(0))
keep = np.flatnonzero(near); m = len(keep); print(f'{m} of {n} are ever near a surface, {len(hours)} moments to {hours[-1]:.1f} h')

# where each bit of rock lay on its own world before they met, so that lines can be ruled on the rock and carried by it
x0 = frames[0][1][:, :3]; split = np.linalg.norm(x0 - mids[0], axis=1) < 1.6; first = np.zeros((n, 4), np.int8)
for body, mine in ((0, split), (1, ~split)):
    v = x0[mine] - x0[mine].mean(0); v /= np.maximum(np.linalg.norm(v, axis=1), 1e-9)[:, None]; first[mine, :3] = np.round(v * 127); first[mine, 3] = body
def place(x): return np.round(np.sign(x) * np.arcsinh(np.abs(x)) / np.arcsinh(SPAN) * 32767).clip(-32767, 32767).astype(np.int16)
def heat(T): return np.round(np.log2(np.clip(T, 250, 16000) / 250) / 6 * 255).astype(np.uint8)
def dense(r): return np.round((np.log2(np.clip(r, 0.02, 20000) / 0.02)) / 20 * 255).clip(0, 255).astype(np.uint8)
def facing(v):                                       # onto an octahedron, unfolded to a square
    s = np.abs(v).sum(1); u = v / np.maximum(s, 1e-9)[:, None]; w = np.where(u[:, 2:3] < 0, (1 - np.abs(u[:, 1::-1])) * np.where(u[:, :2] >= 0, 1, -1), u[:, :2]); return np.where(s[:, None] > 0, np.round(w * 127), -128).astype(np.int8)
rows = np.zeros((len(frames), m, 12), np.uint8)
for k, (t, a) in enumerate(frames):
    a = a[keep]; rows[k, :, 0:6] = place(a[:, :3]).view(np.uint8).reshape(m, 6); rows[k, :, 6] = heat(a[:, 8]); rows[k, :, 7] = dense(a[:, 6]); rows[k, :, 8:10] = facing(faces[k][keep]).view(np.uint8)
step = rows.copy(); w = step[:, :, :6].copy().reshape(len(frames), m, 6).view(np.int16); w[1:] -= w[:-1].copy(); step[:, :, :6] = w.view(np.uint8); step[1:, :, 6:8] -= rows[:-1, :, 6:8]
planes = np.moveaxis(step[:, :, :10], 2, 0).tobytes(); blob = zlib.compress(first[keep].tobytes() + planes, 9)
open(out + '.bin', 'wb').write(blob)
mass = 1.02 / n
# the largest lump that is left beside the Earth at the end: how heavy it is, and where, from the middle of the Earth
lumps = []
for (t, a), mid in list(zip(frames, mids))[-2:]:
    x = a[a[:, 6] > 1500][:, :3]; p = cKDTree(x).query_pairs(0.09, output_type='ndarray'); _, l = connected_components(coo_matrix((np.ones(len(p)), (p[:, 0], p[:, 1])), (len(x), len(x))), False)
    c = np.bincount(l); own = np.argsort(-c)[1]; lumps.append([round(t, 4), round(float(c[own] * mass), 5), *(round(float(q), 4) for q in x[l == own].mean(0) - mid)])
print('left in orbit: hour, weight in Earths, place', lumps); json.dump({'left': lumps, 'count': m, 'hours': [round(float(h), 4) for h in hours], 'span': SPAN, 'middle': [[round(float(q), 4) for q in c] for c in mids], 'mass': mass, 'of': n}, open(out + '.json', 'w'))
print(f'{len(blob) / 1e6:.1f} MB')
