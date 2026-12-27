"""Where the capital of each country is. python capitals.py ne_10m_populated_places_simple.geojson > capitals.json
From Natural Earth, public domain: https://github.com/nvkelso/natural-earth-vector/tree/master/geojson"""
import json, sys
# V-Dem has its own letters for some, and some capitals have moved: [until this year, longitude, latitude]
SAME = {'KOS': 'XKX', 'SOL': 'SML', 'PSX': 'PSE'}
MOVED = {'TUR': [[1923, 28.97, 41.01]], 'DEU': [[1945, 13.4, 52.52], [1990, 7.1, 50.73]], 'KAZ': [[1997, 76.9, 43.25]],
         'RUS': [[1917, 30.31, 59.94]], 'BRA': [[1960, -43.2, -22.9]], 'NGA': [[1991, 3.39, 6.45]], 'AUS': [[1927, 144.96, -37.81]],
         'PAK': [[1959, 67.01, 24.86]], 'MMR': [[1885, 96.08, 21.98], [2005, 96.16, 16.8]], 'IND': [[1911, 88.36, 22.57]],
         'JPN': [[1868, 139.75, 35.69]], 'ITA': [[1870, 11.25, 43.77]], 'TZA': [], 'CIV': [[1983, -4.04, 5.32]]}
PLUS = {'DDR': [13.6, 52.45], 'VDR': [106.7, 10.78], 'YMD': [45.03, 12.8], 'PSE': [35.2, 31.9], 'BVR': [11.58, 48.14], 'SPD': [7.68, 45.07],
        'TWS': [14.27, 40.85], 'PPS': [12.48, 41.9], 'TSC': [11.25, 43.77], 'SXN': [13.74, 51.05], 'HVR': [9.73, 52.37], 'WRG': [9.18, 48.78],
        'BDN': [8.4, 49.01], 'ZZB': [39.2, -6.16], 'HKG': [114.17, 22.32]}
out = {}
for f in json.load(open(sys.argv[1]))['features']:
    p = f['properties']
    if p['adm0cap'] != 1: continue
    a = SAME.get(p['adm0_a3'], p['adm0_a3'])
    if p['name'] in ('Bloemfontein', 'Cape Town', 'Sucre', 'Yamoussoukro') and a != 'CIV': continue
    if a == 'CIV' and p['name'] == 'Abidjan': continue
    out[a] = MOVED.get(a, []) + [[2030, round(p['longitude'], 2), round(p['latitude'], 2)]]
for a, at in PLUS.items(): out[a] = [[2030, *at]]
print('{\n' + ',\n'.join(f'"{k}": {json.dumps(v)}' for k, v in sorted(out.items())) + '\n}')
