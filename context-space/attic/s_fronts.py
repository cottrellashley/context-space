"""Study G. Time, without the slider.

By a given date nothing can be larger than light has had time to cross, and nothing can be more
organised than the newest level. So every date is a front: a corner that starts where the Big Bang
is and moves outward and upward. The fronts are drawn over the mountain, all at once.
"""
import math
import sys

from hand import SMALL, LARGE, Mountain, f, name, power, svg_open, t

sys.path.insert(0, "/home/claude/tools")
import space_data as sd  # noqa: E402

W, H = 360, 318
AX = 24.0
PPD = (342 - AX) / (LARGE - SMALL)
GROUND = 268.0
T = [222.0, 192.0, 162.0, 132.0, 102.0, 70.0]   # tops of the five levels, then of what stands above the summit


def X(s):
    return AX + (s - SMALL) * PPD


def figure():
    knots = [(-35, 0), (-15, 0), (-10, 1), (-7, 2), (-4, 3), (-1.8, 4), (1.5, 4), (2.7, 3), (7.2, 3), (8.6, 2), (18, 1), (24, 0), (26.6, 0)]
    mt = Mountain([(X(s), T[k]) for s, k in knots], GROUND)
    o = [svg_open(W, H, "The mountain of the chart with six fronts drawn over it. Each front is a corner anchored at the Big Bang: its upright edge is how far light had travelled by that date, and its top edge is the most organised thing that existed by then. The fronts are for one microsecond, three minutes, 380,000 years, 10 billion years, 13.2 billion years and today.")]
    o.append('<path class="wash" d="%s"/><path class="ln hair faint" d="%s"/>' % (mt.outline(), mt.skyline()))
    # what stands above the summit today
    o.append(t(X(-0.2), T[4] - 13, "mind, culture", "it", "middle"))
    dates = [
        ("1 microsecond", 1e-6, 0), ("3 minutes", 180.0, 1), ("380,000 years", 3.8e5 * sd.YEAR, 2),
        ("10 billion years", sd.NOW - 3.8e9 * sd.YEAR, 3), ("13.2 billion years", sd.NOW - 6e8 * sd.YEAR, 4), ("today", sd.NOW, 5),
    ]
    r = 7.0
    for i, (label, secs, k) in enumerate(dates):
        x = X(min(LARGE, math.log10(3 * sd.C * secs)))
        y = T[k]
        last = i == len(dates) - 1
        o.append('<path class="ln front%s" d="M%s %sH%sQ%s %s %s %sV%s"/>' % (
            " now" if last else "", f(AX), f(y), f(x - r), f(x), f(y), f(x), f(y + r), f(GROUND)))
        o.append(t(AX + 6, y - 5, label, "it" + (" nowt" if last else "")))
    o.append('<path class="ln" d="M%s %sV%sH%s"/>' % (f(AX), f(T[5] - 22), f(GROUND), f(X(LARGE) + 8)))
    o.append('<circle class="dot" cx="%s" cy="%s" r="2.6"/>' % (f(AX), f(GROUND)) + t(AX + 7, GROUND + 15, "the Big Bang", "it"))
    for s, lab, anchor in [(0, "1 m", "middle"), (26, power(26, "m"), "end")]:
        x = X(s) if s != 26 else X(LARGE)
        o.append('<path class="ln" d="M%s %sv4"/>' % (f(x), f(GROUND)) + t(x, GROUND + 15, lab, "rm", anchor))
    o.append(name(AX + 7, T[5] - 38, "Complexity", None) + t(X(LARGE), GROUND + 33, "Scale", "cap", "end"))
    o.append("</svg>")
    return {"svg": "".join(o)}
