"""Since when each spot of lower Manhattan is land. The island was a good deal narrower at first: the shore ran along Pearl and Cherry
Street in the east and along Greenwich Street in the west, and what lies outside them was filled in, street by street.

The streets themselves mark where the shore was, and when: Water Street about 1730, Front Street about 1780, South Street about 1800
(Land reclamation in Lower Manhattan, Wikipedia). The Battery was filled from 1855, Battery Park City by July 1976. The years of
Washington and West Street, and of the shore north of Corlears Hook, are a guess between those. Between two lines the land grows
evenly from the one to the other.
"""
from common import FINE, HERE, flat, np
import shapely
from PIL import Image, ImageDraw
from scipy import ndimage

from streets import lines

STEP = 8
W, H = (FINE[2] - FINE[0]) // STEP + 1, (FINE[3] - FINE[1]) // STEP + 1


def street(got, name, lo, hi, key):
    """The middle of a street as one line, its points in the order of `key`, between two values of it."""
    p = np.concatenate([q for q, _, n in got if n.upper() == name])
    k = p @ np.array(key)
    p, k = p[(k >= lo) & (k <= hi)], k[(k >= lo) & (k <= hi)]
    p = p[np.argsort(k)]
    keep = np.concatenate([[True], np.hypot(*np.diff(p, axis=0).T) > 4])
    return p[keep]


def fill(points):
    im = Image.new("L", (W, H), 0)
    ImageDraw.Draw(im).polygon([((x - FINE[0]) / STEP, (z - FINE[1]) / STEP) for x, z in points], fill=1)
    return np.asarray(im) == 1


def away(points):
    im = Image.new("L", (W, H), 0)
    ImageDraw.Draw(im).line([((x - FINE[0]) / STEP, (z - FINE[1]) / STEP) for x, z in points], fill=1, width=1)
    return ndimage.distance_transform_edt(np.asarray(im) == 0) * STEP


def land_since():
    """A map of years: 1590 where the land always was, and for the rest when it was filled in."""
    got = lines()
    E, N = (1, 0), (0, -1)
    pearl = street(got, "PEARL ST", -720, 300, E)
    pearl = pearl[pearl[:, 1] > 100 - 0.2 * pearl[:, 0]]  # further on it turns inland
    cherry = street(got, "CHERRY ST", 700, 2400, E)
    top = np.array([[2420, -330], [2520, -700], [2600, -1100], [2640, -1650], [2670, -2050], [2690, -2500]])  # by Lewis Street and Avenue D
    old_e = np.concatenate([pearl, cherry, top])
    water = np.concatenate([street(got, "WATER ST", -600, 2200, E), [[2440, 60], [2560, -330], [2680, -1100], [2700, -1650], [2700, -2050], [2692, -2500]]])
    front = np.concatenate([street(got, "FRONT ST", -200, 470, E), [[800, 235], [1500, 215], [2250, 255], [2520, 90], [2640, -330], [2760, -1100], [2780, -1650], [2735, -2050], [2694, -2500]]])
    south = np.concatenate([street(got, "SOUTH ST", -560, 1800, E), [[2300, 300], [2590, 120], [2720, -330], [2840, -1100], [2860, -1650], [2775, -2050], [2696, -2500]]])
    green = street(got, "GREENWICH ST", -893, 2700, N)
    wash = street(got, "WASHINGTON ST", -885, 2700, N)
    west = street(got, "WEST ST", -877, 2700, N)
    green, wash, west = (np.concatenate([p, [[p[-1, 0] * (1 - t) + -330 * t, -2700 - 700 * t] for t in (0.35, 0.7, 1.0)]]) for p in (green, wash, west))
    spine = np.array([[-620, 1000], [-560, 860], [-300, 100], [300, -700], [900, -1650], [1200, -2500], [1200, -3400]])
    east_side, west_side = [(1590, old_e), (1730, water), (1780, front), (1800, south)], [(1590, green), (1790, wash), (1835, west)]
    out = np.full((H, W), np.nan)
    im = Image.new("L", (W, H), 0)
    today = shapely.from_wkb(np.load(HERE / "city.npy", allow_pickle=True)[0])
    for g in shapely.get_parts(today):
        ImageDraw.Draw(im).polygon([((x - FINE[0]) / STEP, (z - FINE[1]) / STEP) for x, z in shapely.get_coordinates(shapely.get_exterior_ring(g))], fill=1)
    now = np.asarray(im) == 1
    parts, _ = ndimage.label(now)
    ours = parts == parts[round((-700 - FINE[1]) / STEP), round((300 - FINE[0]) / STEP)]  # Manhattan alone
    z, x = np.meshgrid(FINE[1] + np.arange(H) * STEP, FINE[0] + np.arange(W) * STEP, indexing="ij")
    edge = ndimage.distance_transform_edt(now) * STEP  # how far inside today's shore
    for side, rows, last in (("e", east_side, 1850), ("w", west_side, 1870)):
        masks = [fill(np.concatenate([p, spine[::-1] if side == "e" else spine[::-1]])) for _, p in rows]
        far = [away(p) for _, p in rows]
        zone = (x > np.interp(-z, -spine[:, 1], spine[:, 0])) if side == "e" else (x <= np.interp(-z, -spine[:, 1], spine[:, 0]))
        zone &= ours & (z > (-2490 if side == "e" else -3390))
        inside = np.logical_or.accumulate(masks)
        year = np.full((H, W), np.nan)
        year[inside[0]] = rows[0][0]
        for i in range(1, len(rows)):
            ring = inside[i] & ~inside[i - 1]
            a, b = far[i - 1], far[i]
            year[ring] = (rows[i - 1][0] + 8 * (i == 1) + (rows[i][0] - rows[i - 1][0] - 8 * (i == 1)) * a / np.maximum(a + b, 1))[ring]
        rest = ~inside[-1]
        a = far[-1]
        year[rest] = (rows[-1][0] + (last - rows[-1][0]) * a / np.maximum(a + np.maximum(edge, 1), 1))[rest]
        out = np.where(zone & now, year, out)
    out = np.where((away(spine) < 3 * STEP) | fill([[-755, 893], [-711, 920], [-700, 1000], [-640, 1075], [-540, 1085], [-520, 860], [-560, 700], [-700, 700]]), 1590, out)
    # the Battery, outside State Street
    state = street(got, "STATE ST", -720, -560, E)
    battery = fill([[-575, 1170], [-600, 1080], [-690, 1000], [-705, 920], [-760, 860], [-1040, 880], [-1100, 1100], [-900, 1400], [-560, 1420]]) & now
    out = np.where(battery, np.interp(edge, [0, 330], [1872, 1853]), out)
    # Battery Park City: everything west of West Street and south of Chambers Street
    line = np.concatenate([west[west[:, 1] > -620], [[-560, -620], [-1400, -620], [-1500, 900]]])
    city = fill(line) & now
    out = np.where(city & ~battery, np.interp(np.hypot(x + 700, z - 300), [0, 900], [1969, 1976]), out)
    # the Collect Pond, sweet water for two hundred years, filled in by 1811
    lon, lat = flat(-74.0019, 40.7160)
    pond = np.hypot((x - lon) * 0.8 + (z - lat) * 0.35, ((z - lat) * 0.9 - (x - lon) * 0.35) * 1.5) + 26 * np.sin(np.arctan2(z - lat, x - lon) * 3 + 1)
    out = np.where(pond < 150, 1811 - pond / 150 * 8, out)
    # piers: thin tongues of land, none of them older than the docks
    main = ndimage.binary_opening(now, iterations=1, structure=np.hypot(*np.mgrid[-6:7, -6:7]) <= 6.2)
    north = z < 1500
    out = np.where(now & ~main & north & (edge < 60), np.fmax(np.nan_to_num(out, nan=0), 1880), out)
    # the sea takes the year of the land next to it, so that nothing shows along today's shore
    known = np.where(now, np.nan_to_num(out, nan=1590), np.nan)
    gap, near = ndimage.distance_transform_edt(np.isnan(known), return_indices=True)
    return np.where(gap * STEP < 120, known[tuple(near)], 1590).astype(np.float32), now


if __name__ == "__main__":
    y, now = land_since()
    np.save(HERE / "made.npy", y)
    a = np.where(now[..., None], np.stack([np.clip((y - 1590) * 0.65, 0, 255)] * 3, -1), [30, 60, 120]).astype(np.uint8)
    a[(y < 1591) & now] = (90, 130, 60)
    Image.fromarray(a[(-2400 - FINE[1]) // STEP : (1500 - FINE[1]) // STEP, (-1700 - FINE[0]) // STEP : (3400 - FINE[0]) // STEP]).resize((1276, 976), 0).save(HERE / "map.png")
