import { describe, expect, it } from 'vitest';
import { cellAt, frameAt, fromLonLat, inFrame, type LonLat, outOf, sideOf, toLonLat } from '../src/cells.ts';
import { Land, type Look } from '../src/land.ts';
import { Seeds } from '../src/seeds.ts';
import { shown } from '../src/show.ts';
import { TILE } from '../src/sown.ts';
import { nature } from '../src/testing/nature.ts';
import type { Tile } from '../src/tile.ts';

const RADIUS = 6.371e6;
const FOREST: LonLat = [-75.3, 40.05];
const TOWN: LonLat = [-75.147, 39.948];
const seeds = new Seeds(nature);
const grow = (at: LonLat, level: number, year = 1752, long = 0.05): Tile =>
  seeds.grow(cellAt(fromLonLat(at), level), year, year + long)!;

interface One {
  readonly kind: string;
  readonly seed: number;
  readonly at: LonLat;
  readonly rank: number;
  readonly wide: number;
  readonly from: number;
  readonly to: number;
}
function all(tile: Tile): One[] {
  const frame = frameAt(fromLonLat(tile.at));
  const { at, seed, rank, wide, from, to, runs } = tile.things;
  return runs.flatMap(({ kind, first, count }) =>
    Array.from({ length: count }, (_, n) => {
      const i = first + n;
      const spot = toLonLat(outOf(frame, at[i * 3]!, at[i * 3 + 1]!, RADIUS));
      return { kind, seed: seed[i]!, at: spot, rank: rank[i]!, wide: wide[i]!, from: from[i]!, to: to[i]! };
    }),
  );
}
const apart = (a: LonLat, b: LonLat): number => {
  const [x, y] = inFrame(frameAt(fromLonLat(a)), fromLonLat(b), RADIUS);
  return Math.hypot(x, y);
};
const named = (list: readonly One[]): Map<string, One> =>
  new Map(list.map((t) => [`${t.kind} ${t.seed}`, t]));

describe('the land', () => {
  it('is always the same at the same place and date', () => {
    const here = grow(FOREST, 14);
    grow(TOWN, 9);
    expect(new Seeds(nature).grow(here.cell, here.from, here.to)).toEqual(here);
    expect(here.things.count).toBeGreaterThan(50);
  });

  it.each([
    [FOREST, 8],
    [FOREST, 12],
    [FOREST, 15],
    [FOREST, 17],
    [TOWN, 13],
    [TOWN, 16],
  ] as const)(
    'has the same things in the same spots from closer by, and the new ones only fade in: %j at level %i',
    (at, level) => {
      const far = grow(at, level);
      const { side, i, j } = far.cell;
      const near = [0, 1, 2, 3].map((k) => {
        const cell = { side, level: level + 1, i: i * 2 + (k & 1), j: j * 2 + (k >> 1) };
        return seeds.grow(cell, far.from, far.to)!;
      });
      const finer = named(near.flatMap(all));
      const known = named(all(far));
      for (const [name, thing] of known) {
        expect(finer.get(name)?.rank, name).toBeCloseTo(thing.rank, 5);
        expect(apart(finer.get(name)!.at, thing.at)).toBeLessThan(far.wide * 1e-6 + 1e-3);
      }
      const added = [...finer].filter(([name]) => !known.has(name));
      // where the finer squares take over, nothing that only they have can be seen yet
      const metres = (Math.sqrt((4 * Math.PI) / 6) * RADIUS) / 2 ** level / TILE;
      for (const [, { rank }] of added) expect(shown(rank, 1, metres)).toBeLessThan(0.01);
      for (const [, { rank }] of known)
        if (rank <= level) expect(shown(rank, 1, metres)).toBeGreaterThan(0.99);
    },
  );

  it('gives each cover the share that the rules say', () => {
    const all = { wood: 0, field: 0, other: 0 };
    const many = 60;
    for (let y = 0; y < many; y++) {
      for (let x = 0; x < many; x++) {
        const spot: LonLat = [-75.16 + (x / many - 0.5) * 0.8, 39.95 + (y / many - 0.5) * 0.62];
        const like = seeds.rules(spot, 1752)?.patch?.like;
        all[like === 'wood' || like === 'field' ? like : 'other']++;
      }
    }
    expect(all.field / many ** 2).toBeGreaterThan(0.22);
    expect(all.field / many ** 2).toBeLessThan(0.38);
    expect(all.wood / many ** 2).toBeGreaterThan(0.55);
  });

  it('puts nothing into a river or where something known has been', () => {
    const river: LonLat = [-75.135, 39.94];
    expect(all(grow(river, 17))).toEqual([]);
    const free = all(grow(FOREST, 15));
    const middle = free.find((t) => t.kind === 'oak')!.at;
    const cell = cellAt(fromLonLat(FOREST), 15);
    const left = all(seeds.grow(cell, 1752, 1752.05, 0, [{ at: middle, wide: 60 }])!);
    expect(left.length).toBeLessThan(free.length);
    for (const t of left) expect(apart(t.at, middle)).toBeGreaterThan(30);
  });

  it('has houses along the streets, and people in them', () => {
    const tile = grow(TOWN, 15);
    const { over, up, wide, turn, x, y } = tile.streets!;
    const frame = frameAt(fromLonLat(tile.at));
    const inStreet = (at: LonLat): boolean => {
      const [e, n] = inFrame(frame, fromLonLat(at), RADIUS);
      const [a, b] = [
        e * Math.cos(turn) + n * Math.sin(turn) + x,
        n * Math.cos(turn) - e * Math.sin(turn) + y,
      ];
      return ((a % over) + over) % over < wide || ((b % up) + up) % up < wide;
    };
    const things = all(tile).concat(all(grow(TOWN, 17)));
    const houses = things.filter((t) => t.kind === 'house');
    const people = things.filter((t) => t.kind === 'person');
    expect(houses.length).toBeGreaterThan(20);
    expect(people.length).toBeGreaterThan(5);
    expect(houses.filter((t) => inStreet(t.at))).toEqual([]);
    expect(people.filter((t) => !inStreet(t.at))).toEqual([]);
  });
});

describe('the years', () => {
  it('run both ways, and a tree stands in its spot for as long as it lives', () => {
    const [early, late] = [named(all(grow(FOREST, 15, 1752))), named(all(grow(FOREST, 15, 1772)))];
    const both = [...early].filter(([name]) => late.has(name));
    expect(both.length).toBeGreaterThan(early.size * 0.4);
    for (const [name, tree] of both) expect(late.get(name)).toEqual(tree);
    for (const [name, tree] of early) if (!late.has(name)) expect(tree.to).toBeLessThan(1772);
    expect(all(grow(FOREST, 15, 1752))).toEqual([...early.values()]);
  });

  it('turn one land into another, piece by piece, and what both have stays', () => {
    const spots: readonly LonLat[] = [[-75.33, 40.02], FOREST, [-75.2, 40.02], [-75.4, 39.9]];
    const tiles = [1690, 1700, 1712].map((year) => {
      return named(spots.flatMap((at) => all(grow(at, 11, year, 1 / 16))));
    });
    const [before, between, after] = tiles as [Map<string, One>, Map<string, One>, Map<string, One>];
    const farms = (m: Map<string, One>): number => [...m.values()].filter((t) => t.kind === 'farm').length;
    expect(farms(before)).toBe(0);
    expect(farms(between)).toBeGreaterThan(0);
    expect(farms(after)).toBeGreaterThan(farms(between));
    // some of the trees were cut down for the fields, in the years in which that happened
    const cut = [...before.values()].filter((t) => t.to > 1694 && t.to < 1706);
    expect(cut.length).toBeGreaterThan(5);
    const trees = [...before].filter(([, t]) => t.to > 1712);
    expect(trees.length).toBeGreaterThan(5);
    for (const [name, tree] of trees) expect({ ...after.get(name), rank: 0 }).toEqual({ ...tree, rank: 0 });
  });
});

const view = (at: LonLat, across: number, more: Partial<Look> = {}): Look => ({
  ...{ at, eye: [0, 0, across], fine: 1 / 1000, reach: across * 0.8, year: 1752 },
  ...more,
});
/** Looks until two looks in a row ask for nothing more. On a busy machine one look can end before it has all it wants. */
const settle = (land: Land, look: Look): readonly Tile[] => {
  let tiles = land.look(look);
  for (let i = 0, calm = 0; i < 400 && calm < 2; i++) {
    tiles = land.look(look);
    calm = land.behind || land.missing ? 0 : calm + 1;
  }
  return tiles;
};

describe('looking at it', () => {
  it.each([4e6, 2e5, 9000, 700, 60, 4])(
    'covers all of a view %d metres wide, and nothing twice',
    (across) => {
      const land = new Land(nature, { budget: 50 });
      const tiles = settle(land, view(FOREST, across));
      expect(land.missing).toBe(0);
      const frame = frameAt(fromLonLat(FOREST));
      for (let n = 0; n < 200; n++) {
        const [x, y] = [((n * 0.618034) % 1) - 0.5, ((n * 0.754877) % 1) - 0.5];
        const [side, s, t] = sideOf(outOf(frame, x * across, y * across, RADIUS));
        const at = tiles.filter(({ cell }) => {
          const parts = 2 ** cell.level;
          return cell.side === side && Math.floor(s * parts) === cell.i && Math.floor(t * parts) === cell.j;
        });
        expect(at.length).toBe(1);
      }
      expect(tiles.length).toBeLessThan(90);
    },
  );

  it('never leaves a hole on the way in, on the way out or while time goes by', () => {
    const land = new Land(nature, { budget: 0 });
    settle(land, view(FOREST, 3e5));
    let [year, holes, frames] = [1752, 0, 0];
    const covered = (tiles: readonly Tile[]): boolean => {
      const [side, s, t] = sideOf(fromLonLat(FOREST));
      return tiles.some(({ cell: c }) => {
        return (
          c.side === side && Math.floor(s * 2 ** c.level) === c.i && Math.floor(t * 2 ** c.level) === c.j
        );
      });
    };
    for (const [from, to] of [
      [3e5, 100],
      [100, 3e5],
    ] as const) {
      for (let i = 0; i <= 240; i++) {
        const across = from * (to / from) ** (i / 240);
        year += 0.4;
        if (!covered(land.look(view(FOREST, across, { year, speed: 24 })))) holes++;
        frames++;
      }
    }
    expect(frames).toBe(482);
    expect(holes).toBe(0);
  });

  it('chooses what the reader is coming to, and stays with it', () => {
    const land = new Land(nature, { budget: 50 });
    settle(land, view(FOREST, 2000));
    expect(land.aim(view(FOREST, 2000))).toBeUndefined();
    settle(land, view(FOREST, 400));
    const aim = land.aim(view(FOREST, 400))!;
    expect(aim.made).toMatch(/leaf|needle/);
    for (const across of [200, 50, 10, 2]) {
      settle(land, view(aim.at, across));
      expect(land.aim(view(aim.at, across))).toBe(aim);
    }
    settle(land, view(TOWN, 100));
    expect(land.aim(view(TOWN, 100))).not.toBe(aim);
  });
});
