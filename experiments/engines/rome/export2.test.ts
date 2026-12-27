import { readFile, writeFile } from 'node:fs/promises';
import { Land } from '@hkp/grow';
import { it, vi } from 'vitest';
import { homeAt, lie } from '../src/ground/lie.ts';
import { rules } from '../src/ground/tables.ts';

const root = new URL('../../..', import.meta.url).pathname;
vi.stubGlobal('fetch', async (url: string) => {
  const own = url.replace(/^\/coasts\/(.*)\?.*$/, 'packages/nature/src/data/coasts/$1');
  const file = await readFile(own.startsWith(root) ? own : root + own);
  return { json: () => JSON.parse(file.toString('utf8')), arrayBuffer: () => new Uint8Array(file).buffer };
});
const HOME: [number, number] = [12.4853, 41.8925];
const jobs = process.env.JOBS!.split(',').map((j) => j.split('/').map(Number) as [number, number, number]);
it('exports', async () => {
  const nature = await rules();
  const home = homeAt(HOME);
  for (const [level, reach, year] of jobs) {
    const land = new Land(nature, {});
    land.keep = 6000;
    const t0 = performance.now();
    const tiles = land.look({ at: HOME, eye: [0, 0, 1e6], fine: 1, level, reach, year, date: year, whole: true });
    const kinds: string[] = [];
    let all = 0;
    for (const t of tiles) for (const r of t.things.runs) all += r.count;
    const things = new Float32Array(all * 8), seeds = new Uint32Array(all), kind = new Uint8Array(all);
    let i = 0;
    const n = tiles[0]!.ground.n;
    const ground = new Float32Array(tiles.length * n * n * 5), cover = new Uint8Array(tiles.length * n * n * 8);
    const meta: unknown[] = [];
    tiles.forEach((tile, k) => {
      const { own: o, off } = lie(home, tile);
      const put = (a: number, h: number, b: number) => [o[0]! * a + o[1]! * h - o[2]! * b + off[0]!, o[3]! * a + o[4]! * h - o[5]! * b + off[1]!, o[6]! * a + o[7]! * h - o[8]! * b + off[2]!] as const;
      const T = tile.things, g = tile.ground;
      const spin = Math.atan2(-o[6]!, o[0]!);
      for (const r of T.runs) {
        let id = kinds.indexOf(r.kind);
        if (id < 0) id = kinds.push(r.kind) - 1;
        for (let j = r.first; j < r.first + r.count; j++) {
          const [x, y, z] = put(T.at[3 * j]!, T.at[3 * j + 2]!, T.at[3 * j + 1]!);
          things.set([x, y, z, T.high[j]!, T.wide[j]!, T.turn[j]! + spin, T.from[j]!, T.to[j]!], 8 * i);
          seeds[i] = T.seed[j]!;
          kind[i++] = id;
        }
      }
      for (let j = 0; j < n * n; j++) {
        const [x, y, z] = put(g.at[3 * j]!, g.at[3 * j + 2]!, g.at[3 * j + 1]!);
        ground.set([x, y, z, g.bank[j]!, g.shore[j]!], 5 * (k * n * n + j));
        cover.set(g.cover.subarray(4 * j, 4 * j + 4), 8 * (k * n * n + j));
        cover.set(g.bare.subarray(4 * j, 4 * j + 4), 8 * (k * n * n + j) + 4);
      }
      const sq = tile.squares.map((s) => {
        const to = ([a, b]: readonly [number, number]) => { const [x, , z] = put(a, 0, b); return [x, z]; };
        return { ...s, at: to(s.at), turn: s.turn + spin, great: s.great && { ...s.great, at: to(s.great.at), turn: s.great.turn + spin } };
      });
      const st = tile.streets && { ...tile.streets, turn: tile.streets.turn + spin };
      meta.push({ off: [off[0], off[1], off[2]], wide: tile.wide, streets: st, squares: sq });
    });
    const name = `/tmp/hkp-engines/data/${level}-${year}`;
    await writeFile(`${name}.things`, new Uint8Array(things.buffer));
    await writeFile(`${name}.seeds`, new Uint8Array(seeds.buffer));
    await writeFile(`${name}.kind`, kind);
    await writeFile(`${name}.ground`, new Uint8Array(ground.buffer));
    await writeFile(`${name}.cover`, cover);
    await writeFile(`${name}.json`, JSON.stringify({ kinds, n, tiles: tiles.length, things: all, meta }));
    process.stdout.write(`${level}/${year}: ${tiles.length} tiles ${all} things ${((performance.now() - t0) / 1000).toFixed(1)} s\n`);
  }
}, 1500000);
