import { describe, expect, it } from 'vitest';
import { cellAt, frameAt, fromLonLat, type LonLat, outOf, toLonLat } from '../src/cells.ts';
import { Land, type Nature, type Patch, type Setting, type Streets, type Town } from '../src/index.ts';
import { Seeds } from '../src/seeds.ts';
import { shown } from '../src/show.ts';
import { TILE } from '../src/sown.ts';
import { nature } from '../src/testing/nature.ts';
import { apart, named, RADIUS, thingsOn } from '../src/testing/things.ts';
import type { Square, Tile } from '../src/tile.ts';
import { townFinder, wideIn } from '../src/towns.ts';

/** A city in the woods. It is founded in the year 1000, is 4 km wide in 1500, and is gone in 1650. */
const CITY: Town = {
  at: [-90, 41],
  wide: [
    [1000, 0],
    [1100, 1000],
    [1500, 4000],
    [1600, 4000],
    [1650, 0],
  ],
};
/** The town that a setting of the small nature is about, as a table of all cities has it too. */
const PHILADELPHIA: Town = {
  at: [-75.147, 39.948],
  wide: [
    [1700, 300],
    [1850, 4000],
  ],
};
const PLAN: Streets = { streets: 'grid', block: [90, 60], plot: [9, 30], street: 6, turn: 0 };
const town = (streets: Streets['streets'], share: number): Patch => ({
  ...{ cover: 'town', like: 'town', share, wide: 500, plan: { ...PLAN, streets } },
  holds: [
    { kind: 'house', many: 2500 },
    { kind: 'person', many: 6000 },
    { kind: 'oak', many: 200 },
  ],
});
const field: Patch = {
  ...{ cover: 'field', like: 'field', share: 0.15, wide: 500 },
  holds: [{ kind: 'farm', many: 6 }],
};
/** The small nature with towns in its woods, of which so much by chance, and with those that are known. */
function withTowns(all: readonly Town[], { streets = 'grown', share = 0, more = {} } = {}): Nature {
  const settings = nature.settings.map((s): Setting => {
    if (s.id !== 'woods') return s;
    return { ...s, ...more, patches: [town(streets as Streets['streets'], share), field, ...s.patches] };
  });
  return { ...nature, settings, towns: { cover: 'town', all } };
}
const from = (at: LonLat, east: number, north: number): LonLat =>
  toLonLat(outOf(frameAt(fromLonLat(at)), east, north, RADIUS));
const coverOf = (seeds: Seeds, at: LonLat, year: number): string =>
  seeds.rules(at, year)?.patch?.cover ?? 'nothing';
/** How much of a ring round a place has some cover. */
function ringOf(seeds: Seeds, at: LonLat, far: number, year: number, cover: string): number {
  const many = 160;
  let n = 0;
  for (let i = 0; i < many; i++) {
    const turn = (i / many) * 2 * Math.PI;
    if (coverOf(seeds, from(at, far * Math.cos(turn), far * Math.sin(turn)), year) === cover) n++;
  }
  return n / many;
}
const grow = (seeds: Seeds, at: LonLat, level: number, year: number): Tile =>
  seeds.grow(cellAt(fromLonLat(at), level), year, year + 0.05)!;

describe('a town in the mountains', () => {
  const VILLAGE: Town = { ...CITY, at: [-89, 41.2], wide: [[1000, 600]] };
  const CELL = 10;
  const cells = (360 / CELL) * (180 / CELL);
  /** The land lies 2500 m high and spreads by 600 m round that. Every map cell is a little higher than the one to the west. */
  const range = (all: readonly Town[]): Seeds => {
    const mean = Array.from({ length: cells }, (_, i) => 2500 + (i % (360 / CELL)) * 40);
    return new Seeds({ ...withTowns(all), heights: { cell: CELL, mean, rough: mean.map(() => 600) } });
  };
  /** How steep the land is within so many metres of a spot on average, by the points of a net. */
  function steep(seeds: Seeds, at: LonLat, within: number, year: number): number {
    const p = frameAt(fromLonLat(at));
    let [sum, many] = [0, 0];
    for (const [x, y] of [
      [-0.5, -0.5],
      [-0.5, 0.5],
      [0.5, -0.5],
      [0.5, 0.5],
    ] as const) {
      const { ground, wide } = grow(seeds, toLonLat(outOf(p, x * within, y * within, RADIUS)), 13, year);
      const cell = wide / (ground.n - 1);
      for (let k = 0; k + ground.n < ground.n * ground.n; k++) {
        if (k % ground.n === ground.n - 1) continue;
        const [a, b, c] = [k, k + 1, k + ground.n].map((i) => ground.at[i * 3 + 2]!) as [
          number,
          number,
          number,
        ];
        sum += Math.hypot(b - a, c - a) / cell;
        many++;
      }
    }
    return sum / many;
  }
  const [wild, tame] = [range([]), range([CITY, VILLAGE])];

  it('stands on gentle land, and the mountains round it stay', () => {
    expect(steep(wild, CITY.at, 1500, 1500)).toBeGreaterThan(0.25);
    expect(steep(tame, CITY.at, 1500, 1500)).toBeLessThan(0.06);
    const off = from(CITY.at, -14_000, 9000);
    expect(steep(tame, off, 1500, 1500)).toBe(steep(wild, off, 1500, 1500));
  });
  it('finds that land there, and does not make it', () => {
    const [before, after] = [500, 1500].map((year) => grow(tame, CITY.at, 13, year).ground);
    for (let k = 0; k < before!.at.length; k += 3)
      expect(after!.at[k + 2]).toBeCloseTo(before!.at[k + 2]!, 1);
  });
  it('has no step in the land between it and the next one', () => {
    // nothing is said about which of the two is asked for first
    const other = range([VILLAGE, CITY]);
    const [mine, theirs] = [tame, other].map((s) => grow(s, from(CITY.at, 12_000, 9000), 10, 1500).ground);
    for (let k = 0; k < mine!.at.length; k += 3) expect(mine!.at[k + 2]).toBeCloseTo(theirs!.at[k + 2]!, 1);
  });
});
describe('a town that is known', () => {
  const seeds = new Seeds(withTowns([CITY]));

  it('is as wide as it was in each year', () => {
    expect(wideIn(CITY, 999)).toBe(0);
    expect(wideIn(CITY, 1050)).toBe(500);
    expect(wideIn(CITY, 1300)).toBeCloseTo(2000);
    expect(wideIn(CITY, 1625)).toBe(2000);
    expect(wideIn(CITY, 1900)).toBe(0);
    expect(wideIn(PHILADELPHIA, 2000)).toBe(4000);
  });

  it('grows in small steps, and a piece of ground near it holds until the next', () => {
    const quiet = (year: number, at = CITY.at): readonly [number, number] => grow(seeds, at, 13, year).quiet;
    expect(quiet(500)).toEqual([Number.NEGATIVE_INFINITY, 1000]);
    expect(quiet(1700)).toEqual([1650, Number.POSITIVE_INFINITY]);
    expect(quiet(1700, [-80, 41])).toEqual([Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY]);
    let [year, steps] = [1110, 0];
    while (year < 1480) {
      const [since, until] = quiet(year);
      expect(since).toBeLessThanOrEqual(year);
      // from one step to the next the town is as large, and with the next it is about a tenth larger
      const round = (at: number): number => wideIn(CITY, at) / 2;
      expect(round(until) / round(since)).toBeLessThan(1.13);
      expect(quiet(until - 0.5)).toEqual([since, until]);
      expect(quiet(until + 0.5)[0]).toBe(until);
      year = until + 0.5;
      steps++;
    }
    expect(steps).toBeGreaterThan(12);
    expect(steps).toBeLessThan(18);
  });

  it('grows while time goes by, and the ground that it has nothing to do with is left as it is', () => {
    const land = new Land(withTowns([CITY]));
    const look = (date: number) => ({
      ...{ at: from(CITY.at, 9000, 0), eye: [0, 0, 30_000] as const, fine: 1 / 700, reach: 60_000 },
      ...{ year: 1300, date, whole: true },
    });
    const first = land.look(look(1300));
    // to the day before the next step, and to that day
    const until = Math.min(...first.map((t) => t.quiet[1]));
    expect(until).toBeGreaterThan(1300);
    expect(until).toBeLessThan(1330);
    expect(land.look(look(until - 0.01))).toEqual(first);
    const next = land.look(look(until));
    const old = new Set(first);
    const anew = next.filter((t) => !old.has(t));
    expect(anew.length).toBeGreaterThan(0);
    expect(anew.length).toBeLessThan(next.length / 2);
    for (const t of anew) {
      expect([t.from, t.quiet[0]]).toEqual([1300, until]);
      expect(apart(t.at, CITY.at)).toBeLessThan(5 * 1300 + 1500 + t.wide);
    }
    expect(land.behind).toBe(0);
  });

  it.each([1100, 1300, 1500])('stands where it stood, with an edge that is not a circle: %i', (year) => {
    const round = wideIn(CITY, year) / 2;
    for (const part of [0, 0.2, 0.35]) expect(ringOf(seeds, CITY.at, round * part, year, 'town')).toBe(1);
    const edge = ringOf(seeds, CITY.at, round, year, 'town');
    expect(edge).toBeGreaterThan(0.2);
    expect(edge).toBeLessThan(0.8);
    for (const part of [1.7, 3, 8]) expect(ringOf(seeds, CITY.at, round * part, year, 'town')).toBe(0);
  });

  it('was not there before and is not there any more', () => {
    for (const year of [900, 999, 1651, 1900]) expect(coverOf(seeds, CITY.at, year)).not.toBe('town');
  });

  it('only gains land while it grows', () => {
    for (let i = 0; i < 300; i++) {
      const at = from(CITY.at, ((i % 20) - 9.5) * 300, (Math.floor(i / 20) - 7) * 300);
      const years = [1100, 1200, 1300, 1400, 1500].map((y) => coverOf(seeds, at, y) === 'town');
      const first = years.indexOf(true);
      if (first >= 0) expect(years.slice(first), `${at}`).not.toContain(false);
    }
  });

  it('has more fields round it than the land has elsewhere', () => {
    const near = [1.8, 2.2, 2.6].map((part) => ringOf(seeds, CITY.at, part * 2000, 1500, 'field'));
    const far = [30, 40, 50].map((km) => ringOf(seeds, CITY.at, km * 1000, 1500, 'field'));
    const mean = (all: readonly number[]): number => all.reduce((a, b) => a + b, 0) / all.length;
    expect(mean(near)).toBeGreaterThan(mean(far) * 1.8);
  });

  it('is never built into a river', () => {
    const river = [{ cover: 'water', wide: 400, line: [from(CITY.at, -9000, 0), from(CITY.at, 9000, 0)] }];
    const wet = new Seeds(withTowns([CITY], { more: { known: river } }));
    for (let east = -1000; east <= 1000; east += 100) {
      for (const north of [-150, 0, 150])
        expect(coverOf(wet, from(CITY.at, east, north), 1500)).not.toBe('town');
      expect(coverOf(wet, from(CITY.at, east, 260), 1500)).toBe('town');
    }
  });

  it('has no other town beside it that is only made by chance', () => {
    const chance = new Seeds(withTowns([CITY], { share: 0.02 }));
    const none = new Seeds(withTowns([], { share: 0.02 }));
    const count = (s: Seeds, near: number, far: number): number => {
      let n = 0;
      for (let x = -40; x <= 40; x++)
        for (let y = -40; y <= 40; y++) {
          const out = Math.hypot(x, y) * 500;
          if (out > near && out < far && coverOf(s, from(CITY.at, x * 500, y * 500), 1500) === 'town') n++;
        }
      return n;
    };
    expect(count(none, 3500, 9000)).toBeGreaterThan(5);
    expect(count(chance, 3500, 9000)).toBe(0);
    expect(count(chance, 13_000, 20_000)).toBe(count(none, 13_000, 20_000));
  });

  it('is left to a setting that is about it and nothing else', () => {
    const [own, known] = [[], [PHILADELPHIA]].map((towns) => {
      const all = withTowns(towns);
      const settings = all.settings.map(
        (s): Setting => (s.id === 'woods' ? s : { ...s, where: { at: PHILADELPHIA.at, within: 2500 } }),
      );
      return new Seeds({ ...all, settings });
    });
    for (const level of [9, 13, 16])
      expect(grow(known!, PHILADELPHIA.at, level, 1752)).toEqual(grow(own!, PHILADELPHIA.at, level, 1752));
  });

  it.each([
    ['grown', 9],
    ['grown', 11],
    ['grown', 12],
    ['grown', 13],
    ['grown', 15],
    ['grown', 16],
    ['grid', 9],
    ['grid', 12],
    ['grid', 14],
  ] as const)('has the same %s streets and houses from closer by: level %i', (streets, level) => {
    const own = new Seeds(withTowns([CITY], { streets }));
    const far = grow(own, from(CITY.at, 700, -400), level, 1500);
    const { side, i, j } = far.cell;
    const near = [0, 1, 2, 3].map((k) => {
      const cell = { side, level: level + 1, i: i * 2 + (k & 1), j: j * 2 + (k >> 1) };
      return own.grow(cell, far.from, far.to)!;
    });
    const [finer, known] = [named(near.flatMap(thingsOn)), named(thingsOn(far))];
    expect([...known.values()].some((t) => t.kind === 'house')).toBe(true);
    for (const [name, thing] of known) {
      expect(finer.get(name)?.rank, name).toBeCloseTo(thing.rank, 5);
      expect(apart(finer.get(name)!.at, thing.at), name).toBeLessThan(far.wide * 1e-6 + 1e-3);
    }
    const metres = (Math.sqrt((4 * Math.PI) / 6) * RADIUS) / 2 ** level / TILE;
    for (const [name, { rank }] of finer)
      if (!known.has(name)) expect(shown(rank, 1, metres)).toBeLessThan(0.01);
  });

  it('has its houses in the same spots while it grows, and more of them', () => {
    const at = from(CITY.at, 300, 200);
    const [early, late] = [1450, 1480].map((year) => named(thingsOn(grow(seeds, at, 15, year))));
    const houses = [...early!].filter(([, t]) => t.kind === 'house' && t.to > 1480.05);
    expect(houses.length).toBeGreaterThan(10);
    for (const [name, house] of houses) expect(late!.get(name)?.at, name).toEqual(house.at);
  });
});

describe('the squares of a town', () => {
  /** The city with so many temples on a square kilometre, and with streets that run some way. */
  const withTemples = (many: number, plan: Partial<Streets> = {}): Seeds => {
    const all = withTowns([CITY], { streets: 'grid' });
    const settings = all.settings.map((s): Setting => {
      const patches = s.patches.map((p): Patch => {
        if (p.cover !== 'town' || !p.plan) return p;
        return { ...p, plan: { ...p.plan, ...plan }, holds: [...p.holds, { kind: 'temple', many }] };
      });
      return { ...s, patches };
    });
    const temple = { high: [12, 18], wide: [18, 26], life: [300, 500], built: true, deep: 1.5 } as const;
    return new Seeds({ ...all, kinds: { ...all.kinds, temple }, settings });
  };
  /** Where something is on a square: how far along it from its middle, and how far across. */
  const on = ({ at, turn }: Square, x: number, y: number): readonly [number, number] => {
    const [e, n, c, s] = [x - at[0], y - at[1], Math.cos(turn), Math.sin(turn)];
    return [e * c + n * s, n * c - e * s];
  };
  const spotsOf = (tile: Tile, kind: string): (readonly [number, number])[] =>
    tile.things.runs
      .filter((r) => r.kind === kind)
      .flatMap(({ first, count }) =>
        Array.from({ length: count }, (_, i) => {
          const k = (first + i) * 3;
          return [tile.things.at[k]!, tile.things.at[k + 1]!] as const;
        }),
      );
  /** Whether a spot that is told from the middle of a tile is on that tile. */
  const isOn = ({ at, cell }: Tile, [x, y]: readonly [number, number]): boolean => {
    const own = cellAt(fromLonLat(from(at, x, y)), cell.level);
    return own.side === cell.side && own.i === cell.i && own.j === cell.j;
  };

  it.each([0, 30, 60, 100, 200, 300])(
    'are free but for a temple that looks south: streets at %i°',
    (turn) => {
      const tile = grow(withTemples(6, { turn }), CITY.at, 13, 1500);
      expect(tile.squares.length).toBeGreaterThan(6);
      const [houses, temples] = [spotsOf(tile, 'house'), spotsOf(tile, 'temple')];
      for (const square of tile.squares) {
        const { long, deep, great } = square;
        const inside = ([x, y]: readonly [number, number], room = 0): boolean => {
          const [u, v] = on(square, x, y);
          return Math.abs(u) < long / 2 - room && Math.abs(v) < deep / 2 - room;
        };
        expect(houses.filter((p) => inside(p))).toEqual([]);
        if (!great) continue;
        expect(inside(great.at, Math.min(great.wide, great.deep) / 2 - 1)).toBe(true);
        expect(great.at[1]).toBeGreaterThan(square.at[1]);
        expect(Math.sin(great.turn)).toBeLessThan(-0.7);
        expect(great.deep / great.wide).toBeCloseTo(1.5);
        // the middle of the square can be on this tile while the temple stands on the next one
        const stands = temples.some(([x, y]) => Math.hypot(x - great.at[0], y - great.at[1]) < 0.01);
        expect(stands).toBe(isOn(tile, great.at));
      }
      expect(temples.length).toBeGreaterThan(2);
      expect(temples.every((p) => isOn(tile, p))).toBe(true);
    },
  );

  it('have their temple on the piece of ground that it stands on, however small that is', () => {
    const seeds = withTemples(6, { turn: 30 });
    const tile = grow(seeds, CITY.at, 13, 1500);
    const greats = tile.squares.filter((s) => s.great).slice(0, 4);
    expect(greats.length).toBe(4);
    for (const { at, great } of greats) {
      const [middle, temple] = [from(tile.at, ...at), from(tile.at, ...great!.at)];
      for (const level of [14, 16, 18, 20, 22]) {
        const [here, there] = [temple, middle].map((spot) =>
          seeds.grow(cellAt(fromLonLat(spot), level), tile.from, tile.to),
        );
        const found = thingsOn(here!).filter((t) => t.kind === 'temple' && apart(t.at, temple) < 0.5);
        expect(found.length, `on level ${level}`).toBe(1);
        expect(found[0]!.wide).toBeCloseTo(great!.wide, 3);
        // whoever is told of the square is told of the temple, wherever that is
        const told = there!.squares.find((s) => apart(from(there!.at, ...s.at), middle) < 0.5);
        expect(apart(from(there!.at, ...told!.great!.at), temple)).toBeLessThan(0.5);
      }
    }
  });

  /** All squares of some tiles by where they are on the Earth. */
  const where = (tiles: readonly Tile[]): LonLat[] =>
    tiles.flatMap((t) => t.squares.map((s) => from(t.at, ...s.at)));
  const four = (seeds: Seeds, { cell, from: a, to }: Tile): Tile[] =>
    [0, 1, 2, 3].map((k) => {
      const { side, level, i, j } = cell;
      return seeds.grow({ side, level: level + 1, i: i * 2 + (k & 1), j: j * 2 + (k >> 1) }, a, to)!;
    });
  it('are the same from closer by', () => {
    const seeds = withTemples(6);
    const far = grow(seeds, CITY.at, 13, 1500);
    const [known, finer] = [where([far]), where(four(seeds, far))];
    expect(finer.length).toBe(known.length);
    for (const at of known) expect(Math.min(...finer.map((o) => apart(o, at)))).toBeLessThan(0.01);
  });

  it('stay where they are when other things are built there', () => {
    const [few, many] = [0, 12].map((n) => where([grow(withTemples(n), CITY.at, 13, 1500)]));
    expect(few!.length).toBeGreaterThan(4);
    expect(many!.length).toBeGreaterThan(few!.length);
    for (const at of few!) expect(Math.min(...many!.map((o) => apart(o, at)))).toBeLessThan(0.01);
  });

  it('are as many as the plan says, and none are told of from far off', () => {
    // how many there are within 1.2 km of the middle of the town
    const count = (squares: number): number => {
      const seeds = withTemples(0, { squares });
      const { cell, from: a, to } = grow(seeds, CITY.at, 13, 1500);
      const round = [-2, -1, 0, 1, 2].flatMap((di) =>
        [-2, -1, 0, 1, 2].map((dj) => seeds.grow({ ...cell, i: cell.i + di, j: cell.j + dj }, a, to)!),
      );
      return where(round).filter((at) => apart(at, CITY.at) < 1200).length;
    };
    expect(count(0)).toBe(0);
    const each = count(20) / (Math.PI * 1.2 ** 2);
    expect(each).toBeGreaterThan(15);
    expect(each).toBeLessThan(25);
    expect(grow(withTemples(6), CITY.at, 11, 1500).squares).toEqual([]);
  });
});

describe('which town a spot lies in', () => {
  /** Another one so near that the land between the two goes by both. */
  const NEXT: Town = { at: from(CITY.at, 5000, 0), wide: [[1000, 2500]] };
  const which = townFinder({ cover: 'town', all: [NEXT, CITY] });
  const seeds = new Seeds(withTowns([NEXT, CITY]));

  it('is told by the edge that the ground is drawn with', () => {
    for (const year of [1200, 1500]) {
      const found = new Set<number | undefined>();
      for (let i = 0; i < 900; i++) {
        const at = from(CITY.at, ((i % 30) - 10) * 330, (Math.floor(i / 30) - 15) * 250);
        const own = which(at, year);
        expect(own !== undefined, `${at} in ${year}`).toBe(coverOf(seeds, at, year) === 'town');
        found.add(own);
      }
      expect(found).toEqual(new Set([undefined, 0, 1]));
    }
    expect(which(NEXT.at, 1500)).toBe(0);
    expect(which(CITY.at, 1500)).toBe(1);
  });
  it('is none where there is none yet, or none any more', () => {
    expect(which(CITY.at, 999)).toBeUndefined();
    expect(which(CITY.at, 1651)).toBeUndefined();
    expect(which(from(CITY.at, 0, 3500), 1500)).toBeUndefined();
  });
});
