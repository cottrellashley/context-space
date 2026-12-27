"""
Joins the parts of the great rivers, so that each of them runs without a gap, and says at every fork which one goes on.

    python3 tools/nature/join.py

Run it after rivers.py, on the file that that writes. The parts were measured one by one, and end some 100 metres from each other, or a few
kilometres where the water was too narrow to be measured. A short gap is closed. In a longer one, between two parts of the same river, a course is
made up that winds like a river. Where two rivers meet, the one with the same name before and after goes on, and the other runs into it. Every
river gets a number, which each of its parts has. It is even for the one and odd for the other where two of them meet, so that whoever draws
them can keep them apart.
"""

import json
import math
import random
from collections import Counter, defaultdict
from pathlib import Path

FILE = Path(__file__).resolve().parents[2] / "packages/nature/src/data/rivers.json"
KM = 0.111195  # one step of 0.001 degrees from south to north
CLOSE = 0.7  # km: an end so near to the water of another part belongs to it
WATER = 0.0007  # km for each metre: so much of its width a line may be from where another one ends in it
BROAD, ON = 400, 0.004  # metres, and km for each metre of its width: so far a wide river runs on if there is another
MISSING = 45  # km: so long a gap in one river is filled
TURN = 80  # degrees: how far it may turn there
BIN = 60  # steps
RIVER = 0


def flat(y: float) -> float:
    return math.cos(math.radians(y / 1000))


def far(a, b) -> float:
    return math.hypot((a[0] - b[0]) * flat((a[1] + b[1]) / 2), a[1] - b[1]) * KM


def read(squares: dict) -> list[dict]:
    parts = []
    for name, rows in squares.items():
        for kind, wide, whom, steps, *_ in rows:
            x = y = 0
            line = []
            for i in range(0, len(steps), 2):
                x, y = x + steps[i], y + steps[i + 1]
                line.append((x, y))
            parts.append({"square": name, "kind": kind, "wide": wide, "name": whom, "line": line})
    return parts


class Near:
    """Finds the points of the lines near a spot."""

    def __init__(self, parts: list[dict]):
        self.bins = defaultdict(list)
        for n, part in enumerate(parts):
            line = part["line"]
            for k, p in enumerate(line):
                self.bins[p[0] // BIN, p[1] // BIN].append((p, n, k in (0, len(line) - 1)))

    def at(self, p, km: float):
        wide = math.ceil(km / KM / BIN / flat(p[1]))
        tall = math.ceil(km / KM / BIN)
        for i in range(p[0] // BIN - wide, p[0] // BIN + wide + 1):
            for j in range(p[1] // BIN - tall, p[1] // BIN + tall + 1):
                yield from self.bins.get((i, j), ())


def heads(line, end: int):
    """Which way a line goes on beyond its end, as an angle."""
    a, b = (line[0], line[min(3, len(line) - 1)]) if end == 0 else (line[-1], line[max(0, len(line) - 4)])
    return math.atan2(a[1] - b[1], (a[0] - b[0]) * flat(a[1]))


def between(a: float, b: float) -> float:
    return abs((a - b + math.pi) % (2 * math.pi) - math.pi)


def course(a, b, chance: random.Random) -> list:
    """A way from one spot to another that winds, down to bends of half a kilometre."""
    long = far(a, b)
    if long < 0.6:
        return [a, b]
    off = chance.gauss(0, 0.11) * long / KM
    turn = math.atan2(b[1] - a[1], (b[0] - a[0]) * flat(a[1])) + math.pi / 2
    x = (a[0] + b[0]) / 2 + math.cos(turn) * off / flat(a[1])
    y = (a[1] + b[1]) / 2 + math.sin(turn) * off
    middle = (round(x), round(y))
    return course(a, middle, chance)[:-1] + course(middle, b, chance)


class Same:
    """Which of many belong together."""

    def __init__(self, many: int):
        self.of = list(range(many))

    def __call__(self, a: int) -> int:
        while self.of[a] != a:
            self.of[a] = self.of[self.of[a]]
            a = self.of[a]
        return a

    def join(self, a: int, b: int) -> bool:
        a, b = self(a), self(b)
        self.of[a] = b
        return a != b


def close(parts: list[dict]) -> int:
    """Lets each end that nearly meets another part really meet it."""
    near, many = Near(parts), 0
    ends = Counter(p for part in parts for p in (part["line"][0], part["line"][-1]))
    for n, part in enumerate(parts):
        for end in (0, -1):
            p = part["line"][end]
            if ends[p] > 1:
                continue
            # another end is a better place to meet than somewhere along a line, and a line runs down the middle of its water
            reach = part["wide"] * WATER
            some = [
                (far(p, q) - reach - parts[k]["wide"] * WATER + (0 if last else 0.25), q)
                for q, k, last in near.at(p, CLOSE + reach + 4)
                if k != n and q != p
            ]
            best = min(some, default=(CLOSE, None))
            if best[0] >= CLOSE and part["wide"] > BROAD:
                # so wide a river does not end on dry land, but runs on into the one before it
                out = heads(part["line"], end)
                ahead = [
                    (far(p, q), q)
                    for q, k, _ in near.at(p, part["wide"] * ON)
                    if k != n and q != p and between(out, math.atan2(q[1] - p[1], (q[0] - p[0]) * flat(p[1]))) < math.radians(TURN)
                ]
                long, q = min(ahead, default=(math.inf, None))
                if long < part["wide"] * ON:
                    best = (0, q)
            if best[0] < CLOSE and best[1] not in (part["line"][0], part["line"][-1]):
                part["line"].insert(0 if end == 0 else len(part["line"]), best[1])
                ends[best[1]] += 1
                many += 1
    return many


def fill(parts: list[dict]) -> int:
    """Makes up what is missing between two parts of one river."""
    chance = random.Random(1)
    joined = Same(len(parts))
    at = defaultdict(list)
    for n, part in enumerate(parts):
        for p in part["line"]:
            at[p].append(n)
    for some in at.values():
        for n in some[1:]:
            joined.join(some[0], n)
    ends = Counter(p for part in parts for p in (part["line"][0], part["line"][-1]))
    lonely = [(n, end) for n, part in enumerate(parts) for end in (0, -1) if part["name"] and len(at[part["line"][end]]) == 1]
    by_name = defaultdict(list)
    for n, end in lonely:
        by_name[parts[n]["name"]].append((n, end))
    gaps = []
    for some in by_name.values():
        for i, (n, e) in enumerate(some):
            p, out = parts[n]["line"][e], heads(parts[n]["line"], e)
            for m, f in some[i + 1 :]:
                q = parts[m]["line"][f]
                long = far(p, q)
                if m == n or long > MISSING:
                    continue
                way = math.atan2(q[1] - p[1], (q[0] - p[0]) * flat(p[1]))
                turn = max(between(out, way), between(heads(parts[m]["line"], f), way + math.pi))
                if math.degrees(turn) < TURN or long < 3:
                    gaps.append((long * (1 + turn), n, e, m, f))
    used, many = set(), 0
    for _, n, e, m, f in sorted(gaps):
        if (n, e) in used or (m, f) in used or not joined.join(n, m):
            continue
        used |= {(n, e), (m, f)}
        a, b = parts[n], parts[m]
        line = course(a["line"][e], b["line"][f], chance)
        parts.append({**a, "kind": RIVER, "wide": min(a["wide"], b["wide"]), "line": line})
        many += 1
    return many


def rivers(parts: list[dict]) -> tuple[int, int]:
    """Puts the parts together to rivers, and gives each one a number."""
    ends, along = defaultdict(list), defaultdict(list)
    for n, part in enumerate(parts):
        line = part["line"]
        ends[line[0]].append((n, 0))
        ends[line[-1]].append((n, -1))
        for p in line[1:-1]:
            along[p].append(n)
    whole, touch = Same(len(parts)), []
    for p, some in ends.items():
        left = sorted(some, key=lambda s: -parts[s[0]]["wide"])
        if not along[p] and len(left) > 1:
            pairs = [
                (parts[a[0]]["name"] != parts[b[0]]["name"] or not parts[a[0]]["name"], i, k)
                for i, a in enumerate(left)
                for k, b in enumerate(left)
                if i < k and a[0] != b[0]
            ]
            if pairs:
                _, i, k = min(pairs)
                whole.join(left[i][0], left[k][0])
        first = [n for n, _ in left] + along[p]
        touch += [(first[0], n) for n in first[1:]] + [(a, b) for a in first[1:] for b in first[1:] if a < b]
    beside = defaultdict(set)
    for a, b in touch:
        a, b = whole(a), whole(b)
        if a != b:
            beside[a].add(b)
            beside[b].add(a)
    size = Counter()
    for n, part in enumerate(parts):
        size[whole(n)] += part["wide"] * len(part["line"])
    side, wrong = {}, 0
    for start, _ in size.most_common():
        if start in side:
            continue
        side[start], line = 0, [start]
        for a in line:
            for b in sorted(beside[a], key=lambda s: -size[s]):
                if b not in side:
                    side[b] = 1 - side[a]
                    line.append(b)
                elif side[b] == side[a]:
                    wrong += 1
    number, last = {}, [0, 1]
    for n, part in enumerate(parts):
        own = whole(n)
        if own not in number:
            number[own] = last[side[own]]
            last[side[own]] += 2
        part["river"] = number[own]
    return len(size), wrong // 2


def main() -> None:
    file = json.loads(FILE.read_text())
    parts = read(file["squares"])
    print(close(parts), "ends closed,", fill(parts), "gaps filled,", "%d rivers, %d that can not be told from one that they meet" % rivers(parts))
    squares = defaultdict(list)
    for part in parts:
        line = part["line"]
        steps = [*line[0], *(v for a, b in zip(line, line[1:]) for v in (b[0] - a[0], b[1] - a[1]))]
        squares[part["square"]].append([part["kind"], part["wide"], part["name"], steps, part["river"]])
    head = {k: v for k, v in file.items() if k != "squares"}
    body = ",\n".join(f"{json.dumps(k)}:{json.dumps(v, separators=(',', ':'))}" for k, v in sorted(squares.items()))
    FILE.write_text(json.dumps(head, separators=(",", ":"), ensure_ascii=False)[:-1] + ',\n"squares":{\n' + body + "\n}}\n")


if __name__ == "__main__":
    main()
