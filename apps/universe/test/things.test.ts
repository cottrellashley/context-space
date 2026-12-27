import { readFile } from 'node:fs/promises';
import { grown, Land, seenFrom, type Tile } from '@hkp/grow';
import { aboutX, aboutY, after, STILL, turned, type Vec } from '@hkp/solid';
import { describe, expect, it, vi } from 'vitest';
import type { Chip } from '../src/gl.ts';
import { Crowds, EACH, reachOf } from '../src/ground/crowds.ts';
import { gather } from '../src/ground/nature.ts';
import { boxOf, pointsOf } from '../src/ground/nets.ts';
import { boxed, drawingOf, type Eye, type Place, pointAt, ROOM, Things } from '../src/ground/things.ts';

const root = new URL('../../..', import.meta.url).pathname;
vi.stubGlobal('fetch', async (url: string) => {
  const file = await readFile(url.startsWith(root) ? url : root + url);
  return { json: () => JSON.parse(file.toString('utf8')), arrayBuffer: () => new Uint8Array(file).buffer };
});
/** A chip that takes everything and draws nothing. */
const chip = { gl: new Proxy({}, { get: () => () => ({}) }) } as unknown as Chip;
/** Numbers by chance that are the same each time. */
function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
/** A page of a phone, with its middle a little to the left of the point that is looked at. */
const PAGE = { lens: [2.6, 1.2, 0.15, -0.1] as const, focal: 507 };
/** Where a point is on the page, from -1 to 1 both ways, or nothing if it is behind the eye. */
function onPage(view: Eye['view'], at: Vec, p: Vec): readonly [number, number] | undefined {
  const [x, y, z] = turned(view, [p[0] - at[0], p[1] - at[1], p[2] - at[2]]);
  const [lx, ly, mx, my] = PAGE.lens;
  return z < 0 ? [(x * lx) / -z + mx, (y * ly) / -z + my] : undefined;
}
const inside = (p: readonly [number, number] | undefined): boolean =>
  !!p && Math.abs(p[0]) <= 1 && Math.abs(p[1]) <= 1;

describe('what is on the page', async () => {
  const known = await gather();
  const land = new Land(known.nature, {});
  const look = {
    at: [-75.16, 39.95] as const,
    eye: [0, -90, 60] as const,
    fine: 1 / 507,
    reach: 2500,
    year: 1752,
  };
  let tiles: readonly Tile[] = land.look(look);
  for (let i = 0; land.missing && i < 600; i++) tiles = land.look(look);

  it('is told from boxes, and none is left out that has a point there', () => {
    const roll = dice(11);
    let [seen, left] = [0, 0];
    for (let i = 0; i < 4000; i++) {
      const view = after(aboutX((roll() - 0.5) * 3), aboutY(roll() * 6.3));
      const at: Vec = [roll() * 40 - 20, roll() * 40, roll() * 40 - 20];
      const box = {
        middle: [roll() * 80 - 40, roll() * 10, roll() * 80 - 40] as Vec,
        half: [roll() * 9, roll() * 5, roll() * 9] as Vec,
      };
      const on = boxed(view, at, box, PAGE.lens);
      if (!on) left++;
      for (let k = 0; k < 12 && !on; k++) {
        const p = box.middle.map((v, r) => v + (roll() * 2 - 1) * box.half[r]!) as unknown as Vec;
        expect(inside(onPage(view, at, p))).toBe(false);
      }
      seen += on ? 1 : 0;
    }
    expect(seen).toBeGreaterThan(300);
    expect(left).toBeGreaterThan(2000);
  });

  it('is all put in the crowds, each thing at its own place', () => {
    expect(tiles.length).toBeGreaterThan(8);
    for (const [down, round, high, across] of [
      [0.6, 0, 60, 90],
      [1.2, 2, 150, 40],
      [0.25, 4.4, 12, 25],
    ] as const) {
      const view = after(aboutX(down), aboutY(round));
      const eye: Eye = {
        ...{ at: [across * Math.sin(round), high, across * Math.cos(round)], view, ...PAGE, dpr: 2 },
        ...{ year: 1752, far: 0, clear: 0, shadow: undefined },
      };
      const crowds = new Crowds(chip);
      const things = new Things(crowds, known);
      const ink = Object.fromEntries(
        ['paper', 'ink', 'life', 'ochre', 'warm', 'hot', 'matter'].map((k, i) => [k, [i / 9, 0.5, 0.4]]),
      ) as unknown as Record<string, Vec>;
      things.dye(ink);
      crowds.whole = true;
      let there = 0;
      for (const tile of tiles) {
        crowds.clear();
        // all of them are taken to lie in one plane here
        const place: Place = { own: STILL, off: [0, 0, 0], ...boxOf(tile) };
        things.tile(tile, place, eye);
        crowds.send();
        const put = new Set<string>();
        for (const c of crowds.now)
          for (const [g, rows] of c.rows.entries())
            for (let i = 0; i < c.count[g]!; i++)
              put.add([rows[i * EACH]!, rows[i * EACH + 2]!].map((v) => v.toFixed(2)).join());
        const { at, high: tall, rank, from, to, runs } = tile.things;
        for (const { kind, first, count } of runs) {
          const { grows = 0 } = known.nature.kinds[kind] ?? {};
          if (!known.looks[kind]) continue;
          for (let i = first; i < first + count; i++) {
            const p: Vec = [at[i * 3]!, at[i * 3 + 2]! + tall[i]! / 2, -at[i * 3 + 1]!];
            const d = Math.hypot(p[0] - eye.at[0], at[i * 3 + 2]! - eye.at[1], p[2] - eye.at[2]);
            const large = (tall[i]! * PAGE.focal) / d;
            const wanted =
              inside(onPage(view, eye.at, p)) &&
              d < seenFrom(1 / PAGE.focal) * 2 ** -rank[i]! * 0.99 &&
              grown(1752, from[i]!, to[i]!, grows) > 0.05 &&
              large > 1.3;
            if (!wanted) continue;
            there++;
            expect(put.has([p[0], p[2]].map((v) => v.toFixed(2)).join()), `${kind} ${i}`).toBe(true);
          }
        }
      }
      expect(there).toBeGreaterThan(100);
    }
  });

  it('makes only some of the shapes in each picture, and the rest in the next ones', () => {
    const crowds = new Crowds(chip);
    const slow = (): never[] => {
      const until = performance.now() + 5;
      while (performance.now() < until);
      return [];
    };
    const shape = (key: string) => () => ({
      ...{ key, version: 0, corners: new Float32Array(14), sheets: slow(), loose: new Uint32Array(0) },
    });
    const three = ['a', 'b', 'c'].map((k) => crowds.of(k, shape(k), { kind: 0, outline: [0, 0, 0] }));
    const pictures = [0, 1, 2].map(() => {
      crowds.clear();
      return [three.filter((c) => crowds.open(c)).length, crowds.behind];
    });
    expect(pictures).toEqual([
      [1, true],
      [2, true],
      [3, false],
    ]);
  });

  it('finds the nearest point of a net as if it had looked at all of them', () => {
    const roll = dice(5);
    const nearest = ({ ground: { n, at } }: Tile, x: number, y: number): number => {
      let least = Number.POSITIVE_INFINITY;
      for (let k = 0; k < n * n; k++)
        least = Math.min(least, (at[k * 3]! - x) ** 2 + (at[k * 3 + 1]! - y) ** 2);
      return least;
    };
    for (const tile of tiles)
      for (let i = 0; i < 20; i++) {
        const [x, y] = [(roll() - 0.5) * tile.wide * 1.2, (roll() - 0.5) * tile.wide * 1.2];
        expect(pointAt(tile, x, y)[1]).toBeCloseTo(nearest(tile, x, y), 3);
      }
  });

  it('knows the room that the ground of a tile takes up', () => {
    for (const tile of tiles) {
      const { middle, half } = boxOf(tile);
      const points = pointsOf(tile);
      expect(points.every(Number.isFinite)).toBe(true);
      for (let k = 0; k < points.length; k += 25)
        for (let r = 0; r < 3; r++) {
          expect(Math.abs(points[k + r]! - middle[r]!)).toBeLessThan(half[r]! + tile.wide * 1e-3);
        }
    }
  });

  it('keeps enough room for everybody who goes about', () => {
    for (const [kind, look] of Object.entries(known.looks)) {
      const room = ROOM[look.shape as keyof typeof ROOM];
      if (!room) continue;
      for (const seed of [1, 2, 3, 4]) {
        const { fine, plain } = drawingOf(look, kind, seed);
        const { middle, up, side } = reachOf([fine, plain]);
        expect(middle + up, kind).toBeLessThan(room.middle + room.up);
        expect(middle - up, kind).toBeGreaterThan(room.middle - room.up);
        expect(side, kind).toBeLessThan(room.side);
      }
    }
  });
});
