/**
 * Bakes the cape and the temple: node tools/plates/make.mjs [level...]
 *
 * What is already there is kept, so it can be stopped and started again. The list of all plates is written anew each time.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { squareOf } from '../../apps/cape/src/page.ts';
import { pack } from './pack.ts';
import { baker } from './run.mjs';

const root = join(import.meta.dirname, '../..');
const out = process.env.PLATES ?? join(root, 'public/cape/plates');
const place = { lon: 24.02459, lat: 37.650212 };
const DAY = '2026-09-24';
const BLOCK = 3;

/** The years at which the temple is shown whole pictures of. Between two of them each dot changes once, in its own year. */
const YEARS = [
  -446, -442.6, -442.1, -441.6, -441.1, -440.7, -440.3, -439.7, 0, 600, 900, 1200, 1500, 1660, 1765, 1900,
  1962,
];
/** Close by only the long times are baked finely. The short ones are shown one step coarser. */
const LONG = [-439.7, 0, 600, 1962];

const SIDE = 6;
const levels = Object.fromEntries(
  [14, 15, 16, 17, 18, 19, 20, 21].map((level) => {
    const [x, y] = squareOf(place, level, 0, 78);
    return [
      level,
      {
        x: Math.round(x - SIDE / 2),
        y: Math.round(y - SIDE / 2),
        wide: SIDE,
        tall: SIDE,
        years: level > 20 ? LONG : YEARS,
      },
    ];
  }),
);
/** The squares in which the temple stands or throws its shadow. */
const touched = (level) => {
  const [x0, y1] = squareOf(place, level, -62, 28);
  const [x1, y0] = squareOf(place, level, 62, 122);
  return (x, y) => x >= Math.floor(x0) && x <= Math.floor(x1) && y >= Math.floor(y0) && y <= Math.floor(y1);
};
const index = join(out, 'plates.json');
const known = existsSync(index) ? JSON.parse(readFileSync(index, 'utf8')) : { place, day: DAY, levels: {} };

const wanted = process.argv.slice(2).map(Number);
let raws = [];
const b = await baker(async (q, body) => {
  raws[+q.k] ??= { wide: +q.w, tall: +q.h };
  raws[+q.k][+q.part ? 'days' : 'made'] = body;
  Object.assign(known, { rise: +q.rise, fall: +q.fall });
});
for (const level of wanted.length ? wanted : Object.keys(levels).map(Number)) {
  const l = levels[level];
  mkdirSync(join(out, String(level)), { recursive: true });
  const mine = (known.levels[level] = { ...l, tiles: known.levels[level]?.tiles ?? {} });
  const inside = touched(level);
  for (let by = 0; by < l.tall; by += BLOCK)
    for (let bx = 0; bx < l.wide; bx += BLOCK) {
      const t = Date.now();
      const squares = [];
      for (let y = 0; y < BLOCK; y++) for (let x = 0; x < BLOCK; x++) squares.push([x, y]);
      const has = ([x, y]) => `${l.x + bx + x}-${l.y + by + y}` in mine.tiles;
      if (squares.every(has)) continue;
      const parts = squares.some(([x, y]) => inside(l.x + bx + x, l.y + by + y));
      raws = [];
      const told = await b.bake({
        level,
        x: l.x + bx,
        y: l.y + by,
        wide: BLOCK,
        tall: BLOCK,
        years: l.years,
        parts,
        steps: level > 18 ? 96 : 64,
        ways: 24,
        day: DAY,
        to: '/keep?',
      });
      let bytes = 0;
      await Promise.all(
        squares.map(async ([x, y]) => {
          const name = `${l.x + bx + x}-${l.y + by + y}`;
          const keep = (file, k) => {
            bytes += file.length;
            writeFileSync(
              join(out, String(level), k === undefined ? `${name}.plate` : `${name}@${k}.plate`),
              file,
            );
          };
          if (!parts || !inside(l.x + bx + x, l.y + by + y)) {
            // where nothing changes, the last state is as good as any
            const p = await pack(raws.at(-1), x, y, 2);
            mine.tiles[name] = p.sea ? 'sea' : 'one';
            if (!p.sea) keep(p.file);
            return;
          }
          const list = [];
          for (const [k, year] of l.years.entries()) {
            const p = await pack(raws[k], x, y, 4, {
              from: k ? l.years[k - 1] : year - 1,
              until: year,
              before: raws[Math.max(k - 1, 0)],
            });
            if (k && p.changed < 0.0004) {
              list.push(list.at(-1));
              continue;
            }
            keep(p.file, k);
            list.push(k);
          }
          mine.tiles[name] = list;
        }),
      );
      writeFileSync(index, JSON.stringify(known));
      console.log(
        level,
        bx,
        by,
        `${((Date.now() - t) / 1000).toFixed(0)} s`,
        `${(bytes / 1e6).toFixed(2)} MB`,
        JSON.stringify(Object.fromEntries(Object.entries(told.told).map(([k, v]) => [k, +v.toFixed(1)]))),
      );
    }
}
await b.close();
const all = readdirSync(out, { recursive: true, withFileTypes: true }).filter((f) =>
  f.name.endsWith('.plate'),
);
console.log(all.length, 'plates');
