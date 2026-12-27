"""The lives of single stars, worked out with the formulas of Hurley, Pols and Tout (2000) as COSMIC carries them.

    pip install cosmic-popsynth==4.3.6
    python3 tools/chosen/tracks.py 20 60 > tracks.json

Each row is: millions of years since the star began to burn hydrogen, kind, mass, radius, surface in kelvin, light. Mass, radius
and light are in Suns. The numbers in `evidence/` are thinned from this and moved to fit what is known of the real star.
"""

import ast
import json
import sys
from pathlib import Path

import cosmic
from cosmic.evolve import Evolve
from cosmic.sample.initialbinarytable import InitialBinaryTable

METALS = 0.014


def settings() -> dict:
    """The defaults that COSMIC recommends."""
    groups = json.loads((Path(cosmic.__file__).parent / "data/cosmic-settings.json").read_text())
    out = {}
    for group in groups:
        for s in group["settings"] if group["category"] == "bse" else []:
            value = next(o["name"] for o in s["options"] if o.get("default"))
            out[s["name"]] = ast.literal_eval(value.replace("2.0/21.0", str(2 / 21))) if isinstance(value, str) else value
    return out


def life(mass: float, until: float) -> list:
    """A companion so far away that the star never notices it."""
    pair = InitialBinaryTable.InitialBinaries(
        m1=mass, m2=0.1, porb=1e9, ecc=0.0, tphysf=until, kstar1=1, kstar2=0, metallicity=METALS
    )
    rows = Evolve.evolve(initialbinarytable=pair, BSEDict=settings(), dtp=0.0)[1]
    names = ["tphys", "kstar_1", "mass_1", "rad_1", "teff_1", "lum_1"]
    return rows[names].to_numpy().tolist()


if __name__ == "__main__":
    json.dump({m: life(float(m), 1e6 if float(m) < 0.7 else 40000.0) for m in sys.argv[1:]}, sys.stdout)
