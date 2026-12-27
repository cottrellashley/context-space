import { readFile } from 'node:fs/promises';
import { Land, type LonLat, type Tile } from '@hkp/grow';
import { describe, expect, it, vi } from 'vitest';
import { homesBy } from '../src/ground/arrive.ts';
import { type At, homeAt, lie, onMap } from '../src/ground/lie.ts';
import { gather } from '../src/ground/nature.ts';
import { type Goal, Scout } from '../src/ground/scout.ts';
import { rules } from '../src/ground/tables.ts';

const root = new URL('../../..', import.meta.url).pathname;
vi.stubGlobal('fetch', async (url: string) => {
  // the fine coasts are not known to the page by name, and lie next to it
  const own = url.replace(/^\/coasts\/(.*)\?.*$/, 'packages/nature/src/data/coasts/$1');
  const file = await readFile(own.startsWith(root) ? own : root + own);
  return { json: () => JSON.parse(file.toString('utf8')), arrayBuffer: () => new Uint8Array(file).buffer };
});

describe('a scout', async () => {
  const { looks } = await gather();
  const land = new Land(await rules(), {});
  land.keep = 700;
  /** Sends one to where somebody looks, who wants to go down to a small phone's view of the ground. */
  function send(
    at: LonLat,
    year: number,
    start: At = [0, 0],
  ): { scout: Scout; home: ReturnType<typeof homeAt> } {
    const home = homeAt(at);
    const goal: Goal = { year, date: year, high: 22, tip: () => 1.42, focal: 546, lens: [2.8, 1.29, 0, 0.1] };
    const field = {
      ...{ land, looks, lived: homesBy(looks) },
      around: (p: At) => onMap(home, p),
      lay: (tile: Tile) => lie(home, tile),
    };
    return { scout: new Scout(field, goal, start), home };
  }
  /** Lets it go on until it has what it was sent for. */
  async function until(scout: Scout, done: () => boolean): Promise<void> {
    for (let i = 0; i < 4000 && !done(); i++) {
      scout.step(1e6);
      await new Promise((r) => setTimeout(r));
    }
    expect(done()).toBe(true);
  }
  /** What stands before the eye at a spot: its kind, and how far it is to the east and to the north of there. */
  function ahead(home: ReturnType<typeof homeAt>, spot: At, year: number) {
    const at = onMap(home, spot);
    const here = homeAt(at);
    const look = {
      at,
      eye: [0, 0, 1e6],
      fine: 1,
      level: 15,
      reach: 120,
      year,
      date: year,
      whole: true,
    } as const;
    return land.look(look).flatMap((tile) => {
      const { own, off } = lie(here, tile);
      const { runs, at: p } = tile.things;
      return runs.flatMap(({ kind, first, count }) =>
        Array.from({ length: count }, (_, i) => {
          const [a, b] = [p[(first + i) * 3]!, p[(first + i) * 3 + 1]!];
          return { kind, east: own[0] * a - own[2] * b + off[0], north: own[8] * b - own[6] * a - off[2] };
        }),
      );
    });
  }

  it('finds a square of a town that has a temple before it', async () => {
    const { scout, home } = send([12.4853, 41.8925], 100);
    await until(scout, () => scout.found);
    expect([scout.moved, scout.wet]).toEqual([true, false]);
    expect(Math.hypot(...scout.spot)).toBeLessThan(900);
    const temples = ahead(home, scout.spot, 100).filter((t) => t.kind === 'temple-columns-classical');
    const before = temples.filter((t) => t.north > 3 && t.north < 45 && Math.abs(t.east) < 20);
    expect(before.length).toBeGreaterThan(0);
  });
  it('sets out from what a hand is over, and not from where the ground is measured from', async () => {
    // Rome is twenty kilometres to the west of there
    const { scout } = send([12.73, 41.8925], 100, [-20_250, 0]);
    await until(scout, () => scout.found);
    expect(scout.moved).toBe(true);
    expect(Math.hypot(scout.spot[0] + 20_250, scout.spot[1])).toBeLessThan(900);
  });
  it('finds a house of a village that is some way off', async () => {
    const { scout, home } = send([11.2, 48.6], 1400);
    await until(scout, () => scout.found);
    expect([scout.moved, scout.wet]).toEqual([true, false]);
    const houses = ahead(home, scout.spot, 1400).filter((t) => looks[t.kind]?.shape === 'house');
    expect(houses.some((t) => t.north > 0 && t.north < 40 && Math.abs(t.east) < 25)).toBe(true);
  });
  it('stays where nobody lives', async () => {
    const { scout } = send([102, 66], -30_000);
    await until(scout, () => scout.found);
    expect(scout.wet).toBe(false);
    expect(Math.hypot(...scout.spot)).toBeLessThan(6000);
  });
  it('tells of the open sea', async () => {
    const { scout } = send([-40, 30], 1500);
    await until(scout, () => scout.found);
    expect([scout.moved, scout.wet, ...scout.spot]).toEqual([false, true, 0, 0]);
  });
  it('stays where somebody stood in another age when that lies under a sea now', async () => {
    // the place of Rome, 66 million years ago
    const { scout } = send([12.4922, 41.8902], -66_200_000, [140, -60]);
    await until(scout, () => scout.found);
    expect([scout.wet, ...scout.spot]).toEqual([true, 140, -60]);
  });
  it('has everything grown that is seen last, before anybody is there', async () => {
    const { scout } = send([102, 66], -30_000);
    await until(scout, () => scout.there);
    expect(land.behind).toBe(0);
  });
});
