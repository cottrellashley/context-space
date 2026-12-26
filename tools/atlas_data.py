"""The atlas: its plates in order, the parts each one holds, and what each is still to hold.

A plate is one map. Until now there were two, and the first had grown to thirty ideas in six parts; it is divided here
along its parts into four plates, and two more are named that are not drawn yet. The ideas keep their ids, so saved
progress and every link to a page stay good. The lists of what is to come are the merged chapter list of the Library
(build/weave/atlas-plan.md): one line an idea, with the chapters and sections it will be written from.
"""

PLATES = [
    {"id": "integral", "name": "The path integral", "short": "Path integral", "parts": ["hist", "pert"],
     "blurb": "Quantum mechanics as a sum over histories, and the calculus that grows out of it: Gaussian integrals, diagrams and the effective action."},
    {"id": "particles", "name": "Particles and scattering", "short": "Particles", "parts": [],
     "blurb": "Fields built out of oscillators, the particles they carry, and what is measured when particles collide."},
    {"id": "renormalization", "name": "Renormalization", "short": "Renormalization", "parts": ["inf", "ren"],
     "blurb": "Where loops diverge, how the infinities are absorbed into what is measured, and why couplings come to depend on scale."},
    {"id": "flow", "name": "The flow", "short": "The flow", "parts": ["flow"],
     "blurb": "Wilson\u2019s renormalization group: theories as points that move as the scale changes, and the fixed points they move toward."},
    {"id": "gauge", "name": "Gauge fields", "short": "Gauge fields", "parts": ["geo"],
     "blurb": "Fields that are connections: gauge orbits, winding numbers, and the symmetries that do not survive quantization."},
    {"id": "geometry", "name": "Geometry & topology", "short": "Geometry", "parts": ["top", "man", "sym", "bun", "inv"],
     "blurb": "The mathematics the fields are written in: manifolds, Lie groups, fibre bundles and their invariants."},
    {"id": "standard-model", "name": "The Standard Model", "short": "Standard Model", "parts": [],
     "blurb": "The particular gauge fields and matter that nature uses, and how the other plates fit together into it."},
]

# The old first plate was "fields": links that named it lead to the plate that now opens the atlas.
OLD_IDS = {"fields": "integral"}

# Ideas that change part with the division: each goes to the plate whose subject it is.
MOVES = {"asymptotic-freedom": "ren", "theory-space": "flow"}
ORDER = {
    "ren": ["renormalization-idea", "counterterms", "running", "callan-symanzik", "asymptotic-freedom", "birkhoff"],
    "flow": ["wilson", "block-spins", "fixed-points", "eft", "theory-space"],
    "geo": ["connections", "gauge-fixing", "topology", "anomalies"],
}
# A part is named for what it holds, not for the plate it used to stand for.
PART_NAMES = {
    "hist": ("Sum over histories", "one particle, every path"),
    "flow": ("Wilson\u2019s picture", "theories that move with scale"),
    "geo": ("Connections", "gauge orbits, winding and anomalies"),
}

# An arrow runs from a plate to one that leans on it. Only the nearest links are kept: the path integral reaches
# gauge fields and the Standard Model through the plates between.
LEANS = [("integral", "renormalization"), ("renormalization", "flow"), ("renormalization", "gauge"), ("geometry", "gauge"),
         ("gauge", "standard-model"), ("particles", "standard-model")]

def _list(text):
    out = []
    for line in text.strip().splitlines():
        title, _, src = line.partition("|")
        refs = []
        for part in src.split(";"):
            part = part.strip()
            if not part: continue
            key, _, where = part.partition(" ")
            refs.append([key, where.strip().replace("-", "\u2013")])
        out.append({"title": title.strip(), "from": refs})
    return out

# What each plate is still to hold.
TO_COME = {
    "integral": _list("""
Correlation functions and sources | skinner 3.1.3; mackenzie 7; srednicki 6-7; etingof 6.3-6.5
Ordering, roughness and the measure | skinner 3.2; grosche II.2-II.3; etingof 1.3, 7.6-7.8
Changing variables in a path integral | grosche II.4-II.5, III.3-III.5
Paths that cannot be deformed | mackenzie 4.1-4.2; etingof 6.10-6.14
The operator side | etingof 7.1-7.5, 7.9-7.11; osborn 1.1
Effective quantum mechanics | skinner 3.3
The worldline | skinner 3.4
Trees and classical solutions | etingof 3.7-3.12
Quantum mechanics for fermions | etingof 9
Supersymmetry and localization | skinner 2.5; etingof 14.1-14.7
Matrix integrals | etingof 4-5; marino 4.1-4.2
Asymptotic series and Borel summation | etingof 2.5; marino 2; abs 2; skinner 2.3
Trans-series and resurgence | abs 2-6; marino 2-4
Functional determinants | dunne 1-8; srednicki 53; etingof 12.3
The generating functional with interactions | srednicki 9; osborn 2.2; mackenzie 8.2; polyak 4.3-4.5; etingof 13.1-13.2
Symmetries of the integral | skinner 6.2-6.3; osborn 3.2
"""),
    "particles": _list("""
Why fields | srednicki 1; agvm 2; coleman 1-2; tong-qft 0
Lorentz invariance | srednicki 2; coleman 1, 6-7; tong-qft 1.2
Classical fields and Noether\u2019s theorem | tong-qft 1; etingof 1.2, 10.6; srednicki 22; coleman 5-6; agvm 6.1; osborn 3.1; skinner 6.1
Canonical quantization | tong-qft 2.1-2.6; srednicki 3; coleman 3-5; agvm 3
Propagators and causality | tong-qft 2.6-2.7; coleman 3
Spin and statistics | srednicki 4; tong-qft 5.1
Dyson\u2019s formula and Wick\u2019s theorem | tong-qft 3.1-3.3; coleman 8-10
Feynman rules | tong-qft 3.4-3.5; srednicki 10; coleman 11-12; agvm 5.2
Cross-sections and decay rates | tong-qft 3.6; srednicki 11; coleman 13; agvm 5.1
The LSZ reduction formula | srednicki 5; coleman 14-15; tong-qft 3.7; osborn 3.4
The exact propagator | srednicki 13, 15; coleman 27
Unstable particles | srednicki 25; coleman 19
Parity, time reversal and charge conjugation | srednicki 23, 40; coleman 7, 25-26
Representations of the Lorentz group | srednicki 33-35; tong-qft 4.1; coleman 20; agvm 4.1-4.2; etingof 10.3
The Dirac equation | tong-qft 4; srednicki 36; coleman 21-22
Quantizing the Dirac field | tong-qft 5; srednicki 37-39; coleman 23
Yukawa theory | tong-qft 5.6-5.7; srednicki 45-49; coleman 24
Spinor techniques | srednicki 46-48, 50
The photon | tong-qft 6.1-6.2; srednicki 54-57; etingof 10.7-10.8; agvm 4.3-4.4
Quantum electrodynamics | tong-qft 6.3-6.6; srednicki 58-61; agvm 5.3
The non-relativistic limit | tong-qft 2.8
The axioms | etingof 10.9-10.16
"""),
    "renormalization": _list("""
\u03c6\u2074 theory at one loop | skinner 5.1; srednicki 14-17, 20; osborn 4.2-4.3
QED at one loop | skinner 5.2; srednicki 62-66
Ward identities | srednicki 67-68; osborn 3.2
Renormalization schemes | srednicki 27; manohar 7
Renormalization to all orders | srednicki 19; coleman 28
The Hopf algebra of graphs | manchon I-II
Infrared divergences | srednicki 26
The effective potential | osborn 4.4; srednicki 21, 31
Spontaneous symmetry breaking | srednicki 30, 32; etingof 11.7; tong-sft 4.1
Loops with fermions | srednicki 51-52
Triviality and the Landau pole | huang 8, 13; morris 3.3
"""),
    "flow": _list("""
The Ising model | tong-sft 1.1
Landau\u2019s theory of phase transitions | tong-sft 1.2
Landau\u2013Ginzburg theory | tong-sft 1.3
Correlations in a statistical field | tong-sft 2.1-2.2
Scaling | tong-sft 3.2
The Gaussian fixed point | tong-sft 3.3; skinner 5.3
The Wilson\u2013Fisher fixed point | tong-sft 3.4-3.5; skinner 5.3; rosten VI.C
The continuum limit | hollowood 1; morris 3; rosten II.B; delamotte-nprg 2.6
O(N) models and Goldstone modes | tong-sft 4.1-4.2
Sigma models | tong-sft 4.3
The Kosterlitz\u2013Thouless transition | tong-sft 4.4
Exact flow equations | morris 2; rosten III-IV; delamotte-nprg 2.2; gies 2.2; huang 12
Truncations | morris 4; delamotte-nprg 2.3-2.7; rosten VII; gies 2.3
Eigenoperators | morris 5-7; rosten V
Matching effective theories | manohar 4-5; kaplan 2
Decoupling | manohar 7; hollowood 2
Field redefinitions | manohar 6
Chiral perturbation theory | kaplan 3; tong-gauge 5.2
The Fermi surface | polchinski-eft 2; kaplan 5.1
Effective theory of nucleons | kaplan 4
Naturalness | manohar 8, 10, A
Conformal field theory in two dimensions | tong-sft 3.6; etingof 12
"""),
    "gauge": _list("""
Symmetries and currents | skinner 6.1-6.4; osborn 3.1-3.3; srednicki 22, 24; agvm 6; etingof 11.3-11.5
Yang\u2013Mills theory | skinner 7.2-7.3; tong-gauge 2.1; srednicki 69-70; etingof 10.7
BRST symmetry | skinner 8.2; osborn 5.7; srednicki 74; mnev 4.3; etingof 13.7
Feynman rules for gauge fields | osborn 5.5; srednicki 72
The Yang\u2013Mills beta function | skinner 8.3; osborn 5.8; srednicki 73; hollowood 4
The background field method | skinner 8.4; srednicki 78; gies 4
Yang\u2013Mills instantons | tong-gauge 2.3; vandoren 2-7; srednicki 93
Gauge anomalies | bilal 6-7; tong-gauge 3.4; harvey 2.2; srednicki 75
The descent equations | bilal 8-10; harvey 3; nakahara 13
\u2019t Hooft anomalies | tong-gauge 3.5-3.6, 5.6; harvey 2.3
Anomaly inflow | bilal 11-12; harvey 4-5
Magnetic monopoles | tong-gauge 1; mackenzie 4.3; srednicki 92
Confinement | tong-gauge 2.4-2.7; srednicki 82
The Higgs mechanism | srednicki 84-86; etingof 11.8; tong-gauge 2.8
Gauge fields on a lattice | tong-gauge 4; etingof 13.12
Chiral symmetry breaking | tong-gauge 5; srednicki 83; agvm 7.2
Large N | tong-gauge 6; srednicki 80; marino 3.3
Gauge theory in two dimensions | tong-gauge 7; etingof 11.10
Gauge theory in three dimensions | tong-gauge 8; etingof 11.12; polyak 5; mnev 2, 5.2
The Batalin\u2013Vilkovisky formalism | mnev 4
The strong CP problem | vandoren 12-13; srednicki 94
The flow equation for gauge fields | gies 3-5
Supersymmetric gauge theories | hollowood 5-6; vandoren 7.1-8; srednicki 95
"""),
    "geometry": _list("""
Sets and logic | schuller 1-3
Complex manifolds | nakahara 8
Associated bundles | schuller 20; marsh 4.1-4.2
Frames and torsion | marsh 4.3-4.4, 5.5-5.6; schuller 24
Classifying bundles | marsh 6.1
Anomalies as an index | nakahara 13; bilal 10
Quantum mechanics on a curved space | schuller 26
Strings | nakahara 14
"""),
    "standard-model": _list("""
The electroweak theory | srednicki 87
Leptons | srednicki 88
Quarks | srednicki 89
Weak interactions of hadrons | srednicki 90
Neutrino masses | srednicki 91
Scattering in QCD | srednicki 81
Anomaly cancellation | bilal 7.3
The Standard Model as an effective theory | manohar 10
Grand unification | srednicki 97
The supersymmetric Standard Model | srednicki 96
"""),
}
