"""Fetches the small pictures of models on Zenodo and lays them side by side, to choose from. Arguments: the output, then record numbers."""
import json, sys, io, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, '/tmp/hkp-ny/py')
from PIL import Image, ImageDraw
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (compatible; data-fetch)'}), timeout=60).read()
def one(i):
    d = json.loads(get(f'https://zenodo.org/api/records/{i}')); fs = {f['key']: f for f in d['files']}; ims = []
    for k in sorted(fs):
        if k.startswith('thumb') and len(ims) < 2:
            try: ims.append(Image.open(io.BytesIO(get(fs[k]['links']['self']))).convert('RGB').resize((300, 170)))
            except Exception as e: print(i, k, e)
    glb = [f for k, f in fs.items() if k.endswith('.glb')]
    return i, d['metadata'], ims, glb[0]['size'] / 1e6 if glb else 0
ids = sys.argv[2:]
with ThreadPoolExecutor(6) as ex: got = list(ex.map(one, ids))
sheet = Image.new('RGB', (4 * 304, 195 * ((len(ids) * 2 + 3) // 4)), 'white'); dr = ImageDraw.Draw(sheet)
for n, (i, m, ims, mb) in enumerate(got):
    x, y = (n % 2) * 608, (n // 2) * 195
    for k, im in enumerate(ims): sheet.paste(im, (x + k * 304, y + 18))
    dr.text((x + 4, y + 3), f"{i} {m['title'][:40]} {mb:.0f} MB {(m.get('license') or {}).get('id')} by {m['creators'][0]['name'][:24]}", fill='black')
sheet.save(sys.argv[1])
