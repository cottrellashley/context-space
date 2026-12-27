"""Holds the flow against theory. A small planet sends out a wake that winds up at a rate that theory gives exactly:
d(angle)/dr = -|Omega - Omega_planet| / sound speed (Rafikov 2002, ApJ 569, 997). Prints how far the two are apart.

    python3 check.py core-0025.f32
"""
import sys
import numpy as np

H0, FLARE, RIN, ROUT = 0.07, 0.25, 0.28, 4.6
raw = np.fromfile(sys.argv[1], dtype=np.float32)
rings, angles = np.frombuffer(raw[:2].tobytes(), dtype=np.int32)
gas = raw[4:4 + rings * angles].reshape(rings, angles)
r = RIN * np.exp(np.log(ROUT / RIN) * (np.arange(rings) + 0.5) / rings)

fine = np.linspace(RIN, ROUT, 40001)
rate = -np.abs(fine ** -1.5 - 1) / (H0 * fine ** (FLARE - 0.5))          # the wake trails on both sides
whole = np.concatenate([[0], np.cumsum((rate[1:] + rate[:-1]) / 2 * np.diff(fine))])
theory = np.interp(r, fine, whole - np.interp(1.0, fine, whole))

for name, lo, hi in (('inside', 0.55, 0.82), ('outside', 1.22, 1.75)):
    rows = np.where((r > lo) & (r < hi))[0]
    seen = np.array([(gas[i].argmax() + 0.5) / angles * 2 * np.pi for i in rows])
    off = np.angle(np.exp(1j * (seen - theory[rows])))
    slope_seen = np.polyfit(r[rows], np.unwrap(seen), 1)[0]
    slope_theory = np.polyfit(r[rows], theory[rows], 1)[0]
    print(f'{name}: the wake turns {slope_seen:.2f} radians for each unit of radius, theory says {slope_theory:.2f}; '
          f'it lies {np.degrees(np.median(off)):.0f} degrees off, give or take {np.degrees(np.std(off)):.0f}')
