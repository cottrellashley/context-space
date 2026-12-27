"""Looks for open models of a thing on Zenodo. Every argument is one search."""
import json, sys, urllib.parse, urllib.request
for q in sys.argv[1:]:
    u = 'https://zenodo.org/api/records?' + urllib.parse.urlencode({'q': q, 'size': 12, 'sort': 'bestmatch'})
    r = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (compatible; data-fetch)', 'Accept': 'application/json'})
    try: d = json.load(urllib.request.urlopen(r, timeout=30))
    except Exception as e: print(q, 'ERROR', e); continue
    print('==', q, d['hits']['total'])
    for h in d['hits']['hits']:
        m = h['metadata']; f = [(x['key'][:40], round(x['size'] / 1e6, 1)) for x in h.get('files', [])][:4]
        if any(k[0].lower().split('.')[-1] in ('glb', 'gltf', 'obj', 'stl', 'ply', 'zip', 'fbx', 'dae', 'usdz', 'blend', '3ds', 'skp', 'nxz', 'rar', '7z') for k in f): print('  ', h['id'], m['title'][:90], '|', (m.get('license') or {}).get('id'), '|', f)
