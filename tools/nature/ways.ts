/**
 * Puts the 146 regions of `packages/assets/src/history/data/ways.json` on the grid of zones.json, with what people did in each.
 *
 *   node tools/nature/ways.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';

type Ring = [number, number][];
const root = new URL('../../', import.meta.url);
const from = JSON.parse(readFileSync(new URL('packages/assets/src/history/data/ways.json', root), 'utf8'));
const zones = JSON.parse(readFileSync(new URL('packages/nature/src/data/zones.json', root), 'utf8'));
const WAYS = ['foraging', 'herding', 'shifting', 'farming', 'cities'] as const;
const CELL: number = zones.cell;
const [WIDE, HIGH] = [360 / CELL, 180 / CELL];

const lines: Ring[] = from.lines.map((d: number[]) => {
  let [x, y] = [0, 0];
  const out: Ring = [];
  for (let i = 0; i < d.length; i += 2) {
    x += d[i]!;
    y += d[i + 1]!;
    out.push([x * from.step, y * from.step]);
  }
  return out;
});
const ringOf = (list: number[]): Ring =>
  list.flatMap((n, i) => (n < 0 ? [...lines[-n - 1]!].reverse() : lines[n]!).slice(i ? 1 : 0));

const land: boolean[][] = zones.rows.map((row: number[]) => {
  const out: boolean[] = [];
  for (let i = 0; i < row.length; i += 2) for (let k = 0; k < row[i + 1]!; k++) out.push(row[i] !== 0);
  return out;
});
const grid = Array.from({ length: HIGH }, () => new Uint8Array(WIDE));
from.regions.forEach((r: { rings: number[][] }, n: number) => {
  const rings = r.rings.map(ringOf);
  for (let j = 0; j < HIGH; j++) {
    const y = 90 - (j + 0.5) * CELL;
    const cuts: number[] = [];
    for (const ring of rings)
      for (let i = 0; i < ring.length; i++) {
        const [a, b] = [ring[i]!, ring[(i + 1) % ring.length]!];
        if (a[1] > y !== b[1] > y) cuts.push(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]));
      }
    cuts.sort((a, b) => a - b);
    for (let c = 0; c + 1 < cuts.length; c += 2)
      for (let i = Math.ceil((cuts[c]! + 180) / CELL - 0.5); (i + 0.5) * CELL - 180 < cuts[c + 1]!; i++)
        grid[j]![((i % WIDE) + WIDE) % WIDE] = n + 1;
  }
});
/** Land that no region reaches, such as a cape or an island close by, belongs to the nearest one within three degrees. */
const REACH = 3 / CELL;
let lone = 0;
const rows = grid.map((row, j) => {
  const out: number[] = [];
  for (let i = 0; i < WIDE; i++) {
    let is = land[j]![i] ? row[i]! : 0;
    if (land[j]![i] && !is && j < HIGH * 0.84) {
      let least = REACH ** 2;
      for (let y = Math.max(0, j - REACH); y <= Math.min(HIGH - 1, j + REACH); y++)
        for (let x = -REACH; x <= REACH; x++) {
          const there = grid[y]![(i + x + WIDE) % WIDE]!;
          const far = (y - j) ** 2 + x ** 2;
          if (there && far < least) [is, least] = [there, far];
        }
      if (!is) lone++;
    }
    if (out.length && out.at(-2) === is) out[out.length - 1]!++;
    else out.push(is, 1);
  }
  return out;
});
const regions = from.regions.map((r: Record<string, string>) =>
  Object.fromEntries([['name', r.name], ...WAYS.map((w) => [w, r[w]])]),
);
const head = JSON.stringify({ source: 'stephens-2019', cell: CELL, at: from.at, regions });
writeFileSync(
  new URL('packages/nature/src/data/ways.json', root),
  `${head.slice(0, -1)},\n"rows":[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`,
);
console.log(`${lone} cells of land are in no region`);
