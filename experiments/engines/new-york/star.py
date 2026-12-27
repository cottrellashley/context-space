import pickle, sys
sys.path.insert(0, '/tmp/hkp-ny/py')
B = pickle.load(open('/tmp/hkp-ny/buildings.pkl', 'rb'))
for q in B:
    c = q['parts'][0].centroid
    if (c.x + 3241) ** 2 + (c.y - 2628) ** 2 < 6400: print(round(q['area']), q['high'], len(q['parts']), [(round(x + 3241, 1), round(z - 2628, 1)) for x, z in q['parts'][0].simplify(0.6).exterior.coords], len(q['parts'][0].interiors))
