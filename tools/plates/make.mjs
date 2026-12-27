/**
 * Bakes the cape and the temple.
 *
 *   node tools/plates/make.mjs bake [level...]   draws the whole models and keeps the raw numbers, which takes an hour
 *   node tools/plates/make.mjs pack [level...]   makes the plates out of them, which takes a minute
 *
 * What is already baked is kept, so it can be stopped and started again. To bake something anew, remove its raw numbers.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { squareOf } from '../../apps/cape/src/page.ts';
import { pack } from './pack.ts';
import { baker } from './run.mjs';

const root = join(import.meta.dirname, '../..');
const raw = process.env.RAW ?? join(root, 'tools/plates/raw');
const out = process.env.PLATES ?? join(root, 'public/cape/plates');
const place = { lon: 24.02459, lat: 37.650212 };
const DAY = '2026-09-24';
/** How many squares are baked at once, and how many there are of each level, along each side. */
const BLOCK = 3;
const SIDE = 6;

/**
 * The years for which there are whole pictures of the temple. Between two of them each dot changes once, in a year of its
 * own. In the first year it is not there yet. After `whole` no part falls before the year 480.
 */
const WHOLE = -439.7;
const YEARS = [
  -446,
  -442.6,
  -442.1,
  -441.6,
  -441.1,
  -440.7,
  -440.3,
  WHOLE,
  0,
  600,
  900,
  1200,
  1500,
  1660,
  1765,
  1900,
  1962,
];
/** Close by only the long times are baked finely. The short ones are shown one step coarser. */
const LONG = [-446, WHOLE, 0, 1962];
const FAR = [-446, -441.6, WHOLE, 600, 1000, 1660, 1962];

const levels = [14, 15, 16, 17, 18, 19, 20, 21].map((level) => {
  const [x, y] = squareOf(place, level, 0, 78);
  return {
    level,
    x: Math.round(x - SIDE / 2),
    y: Math.round(y - SIDE / 2),
    wide: SIDE,
    tall: SIDE,
    years: level > 20 ? LONG : level < 17 ? FAR : YEARS,
  };
});

/** The squares of a level in which the temple stands or throws its shadow: from the first to the last, both counted. */
function touched(l) {
  const [x0, y1] = squareOf(place, l.level, -58, 32).map(Math.floor);
  const [x1, y0] = squareOf(place, l.level, 58, 118).map(Math.floor);
  return [
    Math.max(x0, l.x),
    Math.max(y0, l.y),
    Math.min(x1, l.x + l.wide - 1),
    Math.min(y1, l.y + l.tall - 1),
  ];
}

/** What is baked at once: first the squares of the temple, and then the rest in blocks around them. */
function jobs(l) {
  const [x0, y0, x1, y1] = touched(l);
  const list = [];
  for (let y = y0; y <= y1; y += BLOCK)
    for (let x = x0; x <= x1; x += BLOCK)
      list.push({ x, y, wide: Math.min(BLOCK, x1 + 1 - x), tall: Math.min(BLOCK, y1 + 1 - y), parts: true });
  const done = new Set();
  const cover = (j) => {
    for (let y = j.y; y < j.y + j.tall; y++) for (let x = j.x; x < j.x + j.wide; x++) done.add(`${x}-${y}`);
  };
  for (const j of list) cover(j);
  const free = (x, y) => x < l.x + l.wide && y < l.y + l.tall && !done.has(`${x}-${y}`);
  for (let y = l.y; y < l.y + l.tall; y++)
    for (let x = l.x; x < l.x + l.wide; x++) {
      if (!free(x, y)) continue;
      let wide = 1;
      while (wide < BLOCK && free(x + wide, y)) wide++;
      let tall = 1;
      const row = (n) => Array.from({ length: wide }, (_, i) => free(x + i, y + n)).every(Boolean);
      while (tall < BLOCK && row(tall)) tall++;
      const j = { x, y, wide, tall, parts: false };
      cover(j);
      list.push(j);
    }
  return list;
}
const nameOf = (l, j) => join(raw, `${l.level}`, `${j.x}-${j.y}-${j.wide}x${j.tall}`);

async function bake(l, b) {
  for (const j of jobs(l)) {
    const to = nameOf(l, j);
    if (existsSync(join(to, 'done.json'))) continue;
    mkdirSync(to, { recursive: true });
    const same = l.years.map((y) => (y > WHOLE && y <= 600 ? l.years.indexOf(WHOLE) : undefined));
    const told = await b.bake({
      ...j,
      level: l.level,
      years: l.years,
      same,
      steps: l.level > 18 ? 64 : 48,
      ways: 16,
      day: DAY,
      to: `/keep?in=${encodeURIComponent(to)}`,
    });
    writeFileSync(join(to, 'done.json'), JSON.stringify(told));
    console.log(l.level, `${j.wide}x${j.tall}`, j.parts, told.seconds.toFixed(0), JSON.stringify(told.told));
  }
}

/** What the page has to know before it asks for a plate. */
const index = { place, day: DAY, levels: {} };

async function pack_(l) {
  const to = join(out, String(l.level));
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  const { level: _, ...own } = l;
  const tiles = {};
  let bytes = 0;
  for (const j of jobs(l)) {
    const from = nameOf(l, j);
    if (!existsSync(join(from, 'done.json'))) continue;
    const read = (k) => {
      const q = JSON.parse(readFileSync(join(from, `${k}.json`), 'utf8'));
      Object.assign(index, { rise: +q.rise, fall: +q.fall });
      const [made, days] = [0, 1].map((part) => readFileSync(join(from, `${k}-${part}.bin`)));
      return { wide: +q.w, tall: +q.h, made, days };
    };
    const raws = (j.parts ? l.years : [0]).map((_, k) => read(k));
    const each = [];
    for (let y = 0; y < j.tall; y++) for (let x = 0; x < j.wide; x++) each.push([x, y]);
    await Promise.all(
      each.map(async ([x, y]) => {
        const name = `${j.x + x}-${j.y + y}`;
        const keep = (file, k) => {
          bytes += file.length;
          writeFileSync(join(to, `${name}${k === undefined ? '' : `@${k}`}.plate`), file);
        };
        if (!j.parts) {
          const p = await pack(raws[0], x, y, 2);
          tiles[name] = p.sea ? 'sea' : 'one';
          if (!p.sea) keep(p.file);
          return;
        }
        const list = [];
        for (const [k, year] of l.years.entries()) {
          const before = k ? { from: l.years[k - 1], until: year, raw: raws[k - 1] } : undefined;
          const p = await pack(raws[k], x, y, 4, before);
          // where nothing has changed, the plate before is shown on
          if (k && p.changed < 0.0004) list.push(list.at(-1));
          else {
            keep(p.file, k);
            list.push(k);
          }
        }
        tiles[name] = list;
      }),
    );
  }
  index.levels[l.level] = { ...own, tiles };
  console.log(l.level, Object.keys(tiles).length, 'squares', `${(bytes / 1e6).toFixed(1)} MB`);
}

const [what, ...some] = process.argv.slice(2);
const wanted = some.length ? some.map((n) => levels.find((l) => l.level === +n)) : levels;
if (what === 'bake') {
  const b = await baker(async (q, body) => {
    writeFileSync(join(q.in, `${q.k}-${q.part}.bin`), body);
    writeFileSync(join(q.in, `${q.k}.json`), JSON.stringify(q));
  });
  mkdirSync(raw, { recursive: true });
  writeFileSync(join(raw, 'light.json'), JSON.stringify(await b.light()));
  for (const l of wanted) await bake(l, b);
  await b.close();
} else if (what === 'pack') {
  mkdirSync(out, { recursive: true });
  const file = join(out, 'plates.json');
  if (existsSync(file)) Object.assign(index.levels, JSON.parse(readFileSync(file, 'utf8')).levels);
  for (const l of wanted) await pack_(l);
  index.light = JSON.parse(readFileSync(join(raw, 'light.json'), 'utf8'));
  writeFileSync(file, JSON.stringify(index));
  const all = readdirSync(out, { recursive: true, withFileTypes: true });
  console.log(all.filter((f) => f.name.endsWith('.plate')).length, 'plates');
} else console.log('Say bake or pack.');
