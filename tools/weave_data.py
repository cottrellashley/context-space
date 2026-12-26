"""The weave: ideas added to Plate I from the Library's own chapters.

Each idea is one chapter-level concept that several sources treat under different names (build/weave/atlas-plan.md).
A page is written from those sources, so every idea names them: READINGS gives section, PDF page and what the
section contributes. Dependencies follow the sources' own order: an idea needs what its sources assume.
"""

# How a source is named in a line of text ("after MacKenzie §2.1").
SHORT = {
    "skinner": "Skinner", "srednicki": "Srednicki", "osborn": "Osborn", "tong-qft": "Tong, QFT", "tong-sft": "Tong, SFT",
    "tong-gauge": "Tong, Gauge Theory", "etingof": "Etingof", "coleman": "Coleman", "agvm": "\u00c1lvarez-Gaum\u00e9 & V\u00e1zquez-Mozo",
    "mackenzie": "MacKenzie", "grosche": "Grosche", "polyak": "Polyak", "marino": "Mari\u00f1o", "abs": "Aniceto, Ba\u015far & Schiappa",
    "dunne": "Dunne", "delamotte-hint": "Delamotte, Hint", "delamotte-nprg": "Delamotte, NPRG", "hollowood": "Hollowood",
    "kadanoff-rsrg": "Efrati et al.", "morris": "Morris", "rosten": "Rosten", "gies": "Gies", "huang": "Huang",
    "polchinski-eft": "Polchinski", "kaplan": "Kaplan", "manohar": "Manohar", "connes-kreimer": "Connes & Kreimer",
    "manchon": "Manchon", "rea-schuller": "Schuller (Rea\u2019s notes)", "marsh": "Marsh", "bilal": "Bilal", "harvey": "Harvey",
    "vandoren": "Vandoren & van Nieuwenhuizen", "mnev": "Mnev",
}

NODES = [
    {
        "id": "oscillator", "title": "The harmonic oscillator", "region": "hist",
        "short": "The one path integral every source does in full: a classical action, a determinant, and a kernel that holds the whole spectrum.",
        "needs": ["paths"],
        "keywords": "harmonic oscillator, Mehler kernel, fluctuation determinant, Gel'fand-Yaglom, sine modes, Euler product, classical action, "
                    "Maslov phase, caustic, focal point, partition function, ground state, source, Green function, Feynman propagator, i epsilon, "
                    "time-ordered product, pairings, thermal correlator, Hermite functions, zeta function",
        "lines": ["The harmonic", "oscillator"], "at": (118, 394),
        "books": [{"book": "nakahara", "n": "1"}],
        "readings": [
            ("srednicki", "Ch. 7 The Path Integral for the Harmonic Oscillator", 63, "The oscillator driven by a source: the ground-state amplitude, the Green function with its i\u03b5, and every time-ordered product as a sum over pairings."),
            ("osborn", "\u00a71.2 Path Integral in One-Particle Quantum Mechanics", 9, "The kernel in full: the classical action, the sine-mode expansion of the fluctuation and Euler\u2019s product for the sine."),
            ("grosche", "III.2 The Harmonic Oscillator", 36, "Any quadratic Lagrangian: the fluctuation factor from one differential equation, Mehler\u2019s formula for the spectrum, and the phases past each half period."),
            ("mackenzie", "\u00a72.2 Examples", 8, "The shortest route: split off the classical path, and two ways to do what is left."),
            ("dunne", "\u00a73 Gel'fand-Yaglom theorem: ordinary differential operators", 4, "A determinant from an initial-value problem, with no eigenvalues computed."),
            ("etingof", "\u00a76.6 The partition function", 113, "Imaginary time on a circle: the propagator summed over windings, and the partition function it gives."),
        ],
    },
    {
        "id": "classical-limit", "title": "Stationary phase and the classical limit", "region": "hist",
        "short": "An integral of a rapidly turning phase is decided by the points where the phase stands still. For the sum over histories those points are the classical paths.",
        "needs": ["paths"],
        "keywords": "stationary phase, steepest descent, Laplace's method, saddle point, classical limit, least action, principle of stationary action, "
                    "Euler-Lagrange equation, Hessian, signature, Morse lemma, asymptotic expansion, Stirling's formula, Borel summation, "
                    "semiclassical approximation, fluctuation determinant, Fresnel integral, Riemann-Lebesgue lemma",
        "lines": ["Stationary phase &", "the classical limit"], "at": (84, 168),
        "books": [],
        "readings": [
            ("mackenzie", "\u00a73 The Classical Limit: \u201cDerivation\u201d of the Principle of Least Action", 12, "The argument in words: why neighbours of the classical path add and all the others cancel."),
            ("etingof", "\u00a72.3 The steepest descent formula", 38, "The theorems: Laplace\u2019s method and stationary phase in one and in many variables, with proofs through the Morse lemma."),
            ("etingof", "\u00a72.5 Nonanalyticity of I(\u0127) and Borel summation", 41, "Why the expansion in \u0127 has zero radius of convergence, and how the integral is recovered from it."),
            ("mnev", "\u00a73.2 Stationary phase formula", 29, "The same theorem on a manifold, proved by localisation; \u00a73.7 writes every correction as a sum over graphs."),
            ("etingof", "\u00a71.1 Classical mechanics", 20, "Least action as the vanishing of a first variation, and why \u201cstationary\u201d is the honest word."),
        ],
    },
]

# Existing ideas whose prerequisites change now that these pages exist.
NEEDS = {
    "euclid": ["oscillator"],              # its worked example throughout is the oscillator; MacKenzie and Osborn reach imaginary time from it
    "fields": ["gaussian", "oscillator"],  # a free field is one oscillator per mode (Srednicki ch. 8 assumes ch. 7)
}

# Reading order of Part I.
ORDER = {"hist": ["paths", "oscillator", "classical-limit", "gaussian", "fermions", "fields", "euclid", "instantons"]}

# Routes that pass through an idea whose new prerequisite they would otherwise skip.
ROUTE_INSERT = {
    "wilson": [("oscillator", "euclid")],       # insert before
    "geometer": [("oscillator", "gaussian")],
}

# Extra reading for pages that already exist (page rewritten from these).
READINGS = {
    "paths": [
        ("osborn", "\u00a71.2 Path Integral in One-Particle Quantum Mechanics", 9, "The free kernel by a momentum integral, the Trotter formula, and the measure defined as a limit."),
        ("grosche", "II.1 The Feynman Path Integral", 7, "The lattice definition in any number of dimensions, and what changes on a curved configuration space."),
        ("etingof", "\u00a71.4 Quantum mechanics", 27, "The path integral as the starting postulate, obtained from Brownian motion by making the noise imaginary."),
    ],
}

# Labels on the plate that make room for a new arrow. The upward arrow to the classical limit passes where the first line of
# "Gaussian integrals" used to reach.
LINES = {"gaussian": ["Gaussian", "integrals", "& Wick"]}
# Arrows drawn by hand: (dx1, dy1, dx2, dy2) are the two control points, measured from the start and from the end.
BENDS = {"paths>classical-limit": (2, -52, -4, 50)}
