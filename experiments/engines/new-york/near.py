"""What New York's block holds near a spot (x, z in metres, radius): buildings of today and things of before, with their years. And how the ground lies there."""
import sys, json, pickle, gzip
sys.path.insert(0, '/tmp/hkp-ny/py')
import numpy as np
W = '/tmp/hkp-engines/public/world/new-york/'
place = json.load(open(W + 'place.json'))
def grid(name):
    f = place['maps'][name]; raw = np.frombuffer(gzip.decompress(open(W + f['file'], 'rb').read()), np.uint8); n = f['w'] * f['h']; o = 0; out = []
    for k in range(f['c']):
        a = raw[o:o + n].reshape(f['h'], f['w']).astype(np.int64); o += n
        if f['bits'] == 16: a = a + (raw[o:o + n].reshape(f['h'], f['w']).astype(np.int64) << 8); o += n
        out.append(np.cumsum(a, axis=1) & (65535 if f['bits'] == 16 else 255))
    return np.stack(out, -1)
H, L = grid('heights-fine'), grid('land-fine'); b = place['fine']
def at(G, x, z): h, w = G.shape[:2]; return G[int(round((z - b[1]) / (b[3] - b[1]) * (h - 1))), int(round((x - b[0]) / (b[2] - b[0]) * (w - 1)))]
B = pickle.load(open('/tmp/hkp-ny/buildings.pkl', 'rb'))
for a in sys.argv[1:]:
    x, z, r = map(float, a.split(',')); l = at(L, x, z); print(f'--- {x:.0f},{z:.0f}: ground {at(H, x, z)[0] * 0.02 + place.get("base", 0):.1f} m, shore {(int(l[0]) - 128) / 2:.0f} m, street {(int(l[1]) - 64) / 5:.0f} m, land since {l[2] * place["year"][1] + place["year"][0] - 10}')
    for q in B:
        c = q['parts'][0].centroid
        if (c.x - x) ** 2 + (c.y - z) ** 2 < r * r: print('   today', q['name'][:40], 'built', q['year'], 'high', round(q['high']), 'area', round(q['area']), 'at', round(c.x), round(c.y))
