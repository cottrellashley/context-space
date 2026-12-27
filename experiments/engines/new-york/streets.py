"""The streets as a map: how far each spot is from the edge of the nearest roadway, and the heights of the ground as small numbers."""
import csv
import gzip

from common import FINE, HERE, OUT, flat, np
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage

csv.field_size_limit(10**9)


def lines():
    """Every street with its name and the width of its roadway in metres."""
    out = []
    for r in csv.DictReader(gzip.open(HERE / "amr/data/source_snapshot/Centerline.csv.gz", "rt")):
        v = list(r.values())
        kind, wide, name = r["RW_TYPE"], r["Street Width"], str(v[-1])
        if kind not in ("1", "10", "8") or "TUNNEL" in name:
            continue
        g = shapely.from_wkt(r["the_geom"])
        w = float((wide or "0").replace(".", "").replace(",", ".")) * 0.3048
        out += [(np.column_stack(flat(*shapely.get_coordinates(q).T)), min(max(w or 9, 6), 26), name) for q in shapely.get_parts(g)]
    return out


if __name__ == "__main__":
    fine = 2
    w, h = (FINE[2] - FINE[0]) // fine + 1, (FINE[3] - FINE[1]) // fine + 1
    im = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(im)
    streets = lines()
    for p, wide, _ in streets:
        q = (p - [FINE[0], FINE[1]]) / fine
        d.line([tuple(v) for v in q], fill=1, width=max(3, round(wide / fine)))
        for a in (q[0], q[-1]):
            r = wide / fine / 2
            d.ellipse([a[0] - r, a[1] - r, a[0] + r, a[1] + r], fill=1)
    on = np.asarray(im)
    away = (ndimage.distance_transform_edt(1 - on) - ndimage.distance_transform_edt(on)) * fine
    small = away[::2, ::2]
    Image.fromarray(np.clip(64 + small * 5, 0, 255).astype(np.uint8)).save(OUT / "streets.png")
    for n in ("hf", "hw"):
        a = np.load(HERE / f"{n}.npy")
        (np.clip(a, 0, 500) / 0.02).round().astype(np.uint16).tofile(OUT / f"heights-{'fine' if n == 'hf' else 'wide'}.bin")
    print(len(streets), small.shape, [(f.name, f.stat().st_size // 1000) for f in OUT.iterdir()])
