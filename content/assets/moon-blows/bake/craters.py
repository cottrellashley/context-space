"""Every crater on the Moon wider than 20 km, from 4.35 to 3.0 billion years ago, in the order in which they formed.

python3 craters.py <output name>

The great basins are real: where they lie and how wide they are is from Neumann et al. 2015, their order from Fassett et al. 2012. All
other craters are placed by chance. How many there are at each date follows the counts of Nesvorny et al. 2023, and how large they are
follows the slope between those counts and the number of basins. So no single small crater here is a real one. Measured craters can take
their place without any other change: the page only needs a place, a width, an age and a kind.

For each: place (three signed 16-bit numbers), width (16 bits, ln), two ages (16 bits, one for each view of how it went), seed, kind.
"""
import sys, json, zlib
import numpy as np
rng = np.random.default_rng(41); R = 1737.4; AREA = 4 * np.pi * R * R / 1e6      # million square km
OLD, YOUNG, LEAST = 4.35, 3.00, 20.0

def n20(T):                                          # craters wider than 20 km on a million square km, left on ground of age T (billion years)
    t = 4570 - 1000 * np.asarray(T, float); return 6.7e4 * np.exp(-(t / 6) ** 0.45) + 40 * np.exp(-(t / 65) ** 0.6) + 1.7e-3 * 1000 * np.asarray(T, float)

# name, latitude, longitude, width of the main ring, width of the inner ring; oldest first
ORDER = [('South Pole-Aitken', -53.0, 191.0, 2400, 0), ('Coulomb-Sarton', 51.2, 237.5, 672, 315), ('Dirichlet-Jackson', 13.4, 201.8, 452, 228), ('Cruger-Sirsalis', -16.0, 293.0, 430, 212), ('Smythii', -2.5, 86.9, 878, 484), ('Schiller-Zucchius', -55.7, 314.8, 361, 179), ('Amundsen-Ganswindt', -81.0, 123.0, 378, 0), ('Nubium', -21.3, 343.4, 690, 0), ('Poincare', -57.3, 163.1, 312, 175), ('Lorentz', 34.2, 263.0, 351, 173), ('Fitzgerald-Jackson', 25.1, 190.6, 600, 346), ('Birkhoff', 58.9, 213.4, 334, 163), ('Ingenii', -32.8, 163.8, 342, 0), ('Serenitatis', 25.4, 18.8, 923, 416), ('Apollo', -36.1, 208.3, 492, 247), ('Freundlich-Sharonov', 18.35, 175.2, 582, 318), ('Nectaris', -15.6, 35.1, 885, 440), ('Korolev', -4.4, 202.2, 417, 206), ('Mendeleev', 5.5, 141.1, 331, 144), ('Hertzsprung', 2.0, 231.0, 571, 256), ('Grimaldi', -5.0, 291.3, 460, 234), ('Planck', -57.4, 135.1, 321, 160), ('Moscoviense', 26.1, 147.0, 421, 192), ('Crisium', 16.8, 58.4, 1076, 505), ('Humorum', -23.8, 320.8, 816, 441), ('Humboldtianum', 57.26, 82.0, 618, 322), ('Imbrium', 37.0, 341.5, 1321, 676), ('Schrodinger', -74.9, 133.5, 326, 150), ('Orientale', -20.1, 265.2, 937, 481)]
UNPLACED = [('Bailly', -67.1, 291.1, 299, 130), ('Mendel-Rydberg', -49.8, 265.4, 650, 325), ('Balmer-Kapteyn', -15.8, 69.6, 265, 130), ('Milne', -31.25, 112.8, 264, 114), ('Sikorsky-Rittenhouse', -68.4, 109.5, 270, 110), ('Fecunditatis', -4.6, 52.0, 690, 345), ('Asperitatis', -7.7, 26.8, 730, 345), ('Vaporum', 14.2, 3.1, 410, 220)]      # not in the published order: taken as older than Nectaris
def ages(marks): at = {n: a for n, a in marks}; r = [i for i, b in enumerate(ORDER) if b[0] in at]; return np.interp(np.arange(len(ORDER)), r, [at[ORDER[i][0]] for i in r])
A = ages([('South Pole-Aitken', 4.25), ('Nectaris', 4.17), ('Imbrium', 3.92), ('Orientale', 3.81)])      # falling off all the time
B = ages([('South Pole-Aitken', 4.25), ('Serenitatis', 3.98), ('Nectaris', 3.95), ('Imbrium', 3.87), ('Orientale', 3.82)])      # a late storm
# lava plains: latitude, longitude, width, and when most of what can be seen had come up. Procellarum and Frigoris are made of several rounds.
MARE = [('Tranquillitatis', 8.5, 31.4, 760, 3.65), ('Fecunditatis', -7.8, 51.3, 640, 3.60), ('Australe', -38.9, 93.0, 420, 3.60), ('Serenitatis', 28.0, 17.5, 640, 3.45), ('Crisium', 17.0, 59.1, 430, 3.50), ('Nectaris', -15.2, 35.5, 320, 3.65), ('Humorum', -24.4, 321.4, 380, 3.45), ('Nubium', -21.3, 343.4, 600, 3.50), ('Cognitum', -10.0, 336.9, 370, 3.40), ('Imbrium', 32.8, 344.4, 1080, 3.40), ('Insularum', 7.5, 329.1, 480, 3.40), ('Vaporum', 13.3, 3.6, 230, 3.50), ('Humboldtianum', 56.8, 81.5, 230, 3.60), ('Marginis', 13.3, 86.1, 300, 3.60), ('Smythii', 1.3, 87.5, 330, 3.30), ('Moscoviense', 27.3, 147.9, 250, 3.60), ('Ingenii', -33.7, 163.5, 240, 3.60), ('Orientale', -19.4, 267.2, 300, 3.55),
        ('Frigoris', 56, 335, 330, 3.50), ('Frigoris', 57, 355, 300, 3.50), ('Frigoris', 56, 14, 300, 3.50), ('Frigoris', 53, 30, 260, 3.50), ('Procellarum', 45, 305, 560, 3.35), ('Procellarum', 30, 302, 760, 3.30), ('Procellarum', 14, 304, 820, 3.25), ('Procellarum', 1, 314, 700, 3.30), ('Procellarum', -7, 316, 520, 3.35)]

FULL = {'Tranquillitatis': 0.75, 'Fecunditatis': 0.55, 'Procellarum': 0.75, 'Insularum': 0.6, 'Cognitum': 0.6, 'Frigoris': 0.6, 'Nubium': 0.4}      # how high the lava stands, where no one deep basin holds it: 0 is 0.6 km, 1 is 2 km
def way(lat, lon): a, b = np.radians(lat), np.radians(lon); return np.stack([np.cos(a) * np.cos(b), np.cos(a) * np.sin(b), np.sin(a)], -1)
rows = [(way(b[1], b[2]), b[3], x, y, 1, b[4] / b[3], b[0]) for b, x, y in zip(ORDER, A, B)]
for b in UNPLACED: u = rng.uniform(); rows.append((way(b[1], b[2]), b[3], 4.18 + 0.065 * u, 3.99 + 0.25 * u, 1, b[4] / b[3], b[0]))
line = sorted((r[2], r[3]) for r in rows); xs, ys = np.array([OLD + 0.01, *[-a for a, _ in line]]), None
# the storm view keeps the same order, so its dates follow from those of the basins
ka = np.array([YOUNG, 3.4, *[a for a, _ in line], OLD]); kb = np.array([YOUNG, 3.4, *np.maximum.accumulate([b for _, b in line]), OLD])
grid = np.linspace(OLD, YOUNG, 20001); count = (n20(OLD) - n20(grid)) * AREA; total = rng.poisson(count[-1]); T = np.interp(rng.uniform(0, count[-1], total), count, grid)
slope = np.log(n20(OLD) / 1.1) / np.log(300 / LEAST); D = LEAST * rng.uniform((280 / LEAST) ** -slope, 1, total) ** (-1 / slope)
z = rng.uniform(-1, 1, total); p = rng.uniform(0, 2 * np.pi, total); q = np.sqrt(1 - z * z); X = np.stack([q * np.cos(p), q * np.sin(p), z], -1)
rows += [(X[i], D[i], T[i], float(np.interp(T[i], ka, kb)), 0, 0, '') for i in range(total)] + [(way(m[1], m[2]), m[3], m[4], m[4], 2, FULL.get(m[0], 0), m[0]) for m in MARE]
rows.sort(key=lambda r: -r[2]); n = len(rows); out = np.zeros((n, 7), np.uint16)
out[:, 0:3] = np.round(np.array([r[0] for r in rows]) * 32767).astype(np.int16).view(np.uint16); W = np.array([r[1] for r in rows]); out[:, 3] = np.round(np.log(W / 10) / np.log(300) * 65535)
age = lambda a: np.round((np.array(a) - 2.9) / 1.6 * 65535).clip(0, 65535); out[:, 4] = age([r[2] for r in rows]); out[:, 5] = age(np.minimum.accumulate([r[3] for r in rows]))
seed = rng.integers(0, 256, n); ring = np.array([int(r[5] * 31) for r in rows]); out[:, 6] = seed | (np.array([r[4] for r in rows]) << 8) | (ring << 10)
z = zlib.compress(out.astype('<u2').view(np.uint8).reshape(n, 14).T.tobytes(), 9); open(sys.argv[1] + '.bin', 'wb').write(z)
json.dump({'count': n, 'radius': R, 'span': [OLD, YOUNG], 'widest': 3000, 'basins': [[r[6], i, round(r[1]), round(float(r[2]), 3), round(float(r[3]), 3)] for i, r in enumerate(rows) if r[4] == 1], 'plains': [[r[6], i, round(r[1]), r[2]] for i, r in enumerate(rows) if r[4] == 2]}, open(sys.argv[1] + '.json', 'w'), separators=(',', ':'))
print(n, 'in all;', total, 'by chance; slope', round(float(slope), 2), ';', len(z) // 1000, 'kB;', [f'{t}: {int((n20(OLD) - n20(t)) * AREA)}' for t in (4.3, 4.2, 4.1, 4.0, 3.9, 3.8, 3.5, 3.0)])
