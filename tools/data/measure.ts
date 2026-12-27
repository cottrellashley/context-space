/**
 * Makes up as many records as there may be one day, writes them with the same programs as the real ones, and says what a
 * view of them costs. `node tools/data/measure.ts 1000000`, and for ten million with `--max-old-space-size=11000`.
 */
import { moment, type Vec3 } from '@hkp/contract';
import { Block, type Get, getWith, type Look, manyMoments, type PackEntry } from '@hkp/data';
import { makeBlock, makeDirectory, makePack } from '@hkp/data/make';
import { thin } from './thin.ts';

const MANY = Number(process.argv[2] ?? 1e6);
const RADIUS = 6_371_000;
const TOWNS = 3000;
const VIEWS = 40;

let seed = 1;
const chance = (): number => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
let before = performance.now();
const say = (text: string): void => {
  const now = performance.now();
  process.stdout.write(`${text}  (${((now - before) / 1000).toFixed(1)} s)\n`);
  before = now;
};

// people write down more about some towns than others, and more about now than about long ago
const towns = Array.from({ length: TOWNS }, () => {
  const [up, a] = [chance() * 2 - 1, chance() * 2 * Math.PI];
  const flat = Math.sqrt(1 - up * up);
  const at: Vec3 = [flat * Math.cos(a) * RADIUS, flat * Math.sin(a) * RADIUS, up * RADIUS];
  return { at, wide: chance() ** 6 * 100_000 + 2000 };
});
const [place, from, weight] = [new Float64Array(MANY * 3), new Float64Array(MANY), new Float64Array(MANY)];
for (let i = 0; i < MANY; i++) {
  const town = towns[Math.floor(chance() ** 3 * TOWNS)]!;
  for (let d = 0; d < 3; d++) {
    place[i * 3 + d] = town.at[d]! + (chance() + chance() + chance() - 1.5) * town.wide;
  }
  from[i] = 2025 - chance() ** 4 * 3000;
  weight[i] = 1 / chance();
}
const { rank, over } = thin(place, from, weight);
const [first, last] = [manyMoments(MANY), manyMoments(MANY)];
from.forEach((year, i) => {
  const { day, second } = moment(year);
  [first.day[i], first.second[i], last.day[i], last.second[i]] = [day, second, day + 365, second];
});
say(`${MANY.toLocaleString('en-GB')} records, and from how far off each is seen`);

const about = { id: 'many', name: '', about: '', subjects: [], source: { title: '', url: '', licence: '' } };
const pack = await makePack({
  sets: [{ ...about, records: MANY, pieces: MANY }],
  sorts: [{ set: 'many', kind: 'thing' }],
  names: ['A thing'],
  pieces: [
    {
      ...{ frame: 'earth', sort: 0, place, from: first, to: last, radius: new Float32Array(MANY) },
      ...{ rank, over, key: Uint32Array.from({ length: MANY }, (_, i) => i), role: new Uint8Array(MANY) },
      ...{ name: new Uint32Array(MANY), value: Float32Array.from(weight), numbers: {} },
    },
  ],
  records: {
    length: MANY,
    page: (a, b) =>
      Array.from({ length: b - a }, (_, k) => {
        const id = `many/${String(a + k).padStart(9, '0')}`;
        return { id, kind: 'thing', name: 'A thing', sure: 'guess' as const, where: [] };
      }),
  },
});
const size = (files: readonly Uint8Array[]): number => files.reduce((n, f) => n + f.length, 0);
say(`${pack.files.length} files, ${(size(pack.files) / 1e6).toFixed(0)} MB, with ${pack.tiles.length} tiles`);
const directory = await makeDirectory([pack.tiles]);
say(`A directory of ${(size(directory.files) / 1e3).toFixed(0)} kB`);

const files = new Map<string, Uint8Array>([
  ...pack.files.map((f, i) => [`many.${i}.pack`, f] as const),
  ...directory.files.map((f, i) => [`directory.${i}.dir`, f] as const),
]);
const entry: PackEntry = {
  ...{ file: 'many', files: pack.files.length, bytes: size(pack.files), head: pack.head },
  ...{ sets: ['many'], sorts: pack.sorts, records: MANY, pieces: MANY },
};
const block = makeBlock('directory', directory.frames, [entry]);

/** Counts how often a reader has to wait for one answer before it can ask the next question. */
let [open, trips] = [0, 0];
const near = getWith((file) => files.get(file));
const get: Get = async (...what) => {
  if (!open++) trips++;
  await new Promise((ok) => setTimeout(ok, 1));
  const bytes = await near(...what);
  open--;
  return bytes;
};
/** A usual line at home: bytes in a millisecond, and how long an answer takes to begin. */
const [SPEED, DELAY] = [30e6 / 8 / 1000, 60];

for (const across of [2e7, 2e6, 2e5, 2e4, 2e3]) {
  const all: { parts: number; bytes: number; trips: number; asking: number }[] = [];
  for (let k = 0; k < VIEWS; k++) {
    // a reader with nothing in memory, somewhere that something happened
    const reader = new Block(block, get);
    const i = Math.floor(chance() * MANY);
    const at: Vec3 = [place[i * 3]!, place[i * 3 + 1]!, place[i * 3 + 2]!];
    const view: Look = { in: 'earth', at, across, when: moment(from[i]! + 0.5), stretch: 0, pace: 0 };
    // the first trip is for block.json
    trips = 1;
    await reader.reach(view);
    const begin = performance.now();
    for (let n = 0; n < 20; n++) reader.want([view], { all: true });
    all.push({ ...reader.spent, trips, asking: (performance.now() - begin) / 20 });
  }
  const mean = (of: (one: (typeof all)[number]) => number): number =>
    all.reduce((n, v) => n + of(v), 0) / VIEWS;
  const most = (of: (one: (typeof all)[number]) => number): number => Math.max(...all.map(of));
  const kB = (n: number): string => `${(n / 1e3).toFixed(0)} kB`;
  process.stdout.write(
    `A view ${across / 1e3} km wide: ${mean((v) => v.parts).toFixed(0)} parts, ${kB(mean((v) => v.bytes))}, ` +
      `at most ${kB(most((v) => v.bytes))}. ${most((v) => v.trips)} trips at most, about ` +
      `${mean((v) => v.trips * DELAY + v.bytes / SPEED).toFixed(0)} ms at 30 Mbit/s. ` +
      `To ask what it needs takes ${mean((v) => v.asking).toFixed(2)} ms.\n`,
  );
}
