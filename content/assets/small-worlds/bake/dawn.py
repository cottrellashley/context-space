"""Puts one more moment before the first one that the run kept, so that the worlds come into view while the last gas goes.

    python3 dawn.py asset_dir 4564.6

The run begins when the gas has gone, with worlds that are already there. In truth they grew inside the gas. Before the run
begins each goes round on its first way, and no other world bends it. The form lets them come up out of the dark.
"""
import json, os, sys
import numpy as np

where, begins = sys.argv[1], float(sys.argv[2])
path = os.path.join(where, 'asset.json'); asset = json.load(open(path)); body = asset['body']
rows = np.fromfile(os.path.join(where, 'orbits.bin'), np.float32).reshape(len(body['before']), body['worlds'], 3, 4)
first = float(round((begins - float(body['ends'].split()[0])) * 1e6)); years = first - body['before'][0]
assert years > 0, 'there is such a moment already'
dawn = rows[:1].copy()
dawn[0, :, 1, 3] = np.round(years / np.maximum(rows[0, :, 0, 0].astype(float), 1e-6) ** 1.5) * (rows[0, :, 0, 3] > 0)
assert dawn[0, :, 1, 3].max() < 2 ** 24
np.concatenate([dawn, rows]).astype(np.float32).tofile(os.path.join(where, 'orbits.bin'))
body['before'] = [first] + body['before']
asset['regions'][0]['region']['time'][0] = f'{begins:g} Ma'
json.dump(asset, open(path, 'w'), indent=2, ensure_ascii=False); open(path, 'a').write('\n')
