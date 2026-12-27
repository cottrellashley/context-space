"""Looks up buildings of today by name, and what stands near a spot."""
import pickle, sys, math
sys.path.insert(0, '/tmp/hkp-ny/py')
B = pickle.load(open('/tmp/hkp-ny/buildings.pkl', 'rb'))
print(type(B), len(B)); b = B[0] if isinstance(B, list) else next(iter(B.values())); print({k: (v if len(str(v)) < 120 else str(v)[:120]) for k, v in (b.items() if isinstance(b, dict) else enumerate(b))})
for q in sys.argv[1:]:
    for b in (B if isinstance(B, list) else B.values()):
        n = str(b.get('name') if isinstance(b, dict) else b)
        if q.lower() in n.lower(): print(q, '|', {k: (v if len(str(v)) < 160 else str(v)[:160]) for k, v in b.items()} if isinstance(b, dict) else n[:300])
