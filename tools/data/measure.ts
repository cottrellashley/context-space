/**
 * Makes up as many records as there may be one day, writes them with the same programs as the real ones, and says what a
 * view of them costs. `node tools/data/measure.ts 1000000`, and for ten million with `--max-old-space-size=11000`.
 */
import type { Vec3 } from '@hkp/contract';
import { Block, type Look, type Spot } from '@hkp/data';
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
let last = performance.now();
const say = (text: string): void => {
  const now = performance.now();
  process.stdout.write(`${text}  (${((now - last) / 1000).toFixed(1)} s)\n`);
  last = now;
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
say(`${MANY.toLocaleString('en-GB')} records, and from how far off each is seen`);

const about = { id: 'many', name: '', about: '', subjects: [], source: { title: '', url: '', licence: '' } };
const pack = await makePack({
  sets: [{ ...about, records: MANY, pieces: MANY }],
  sorts: [{ set: 'many', kind: 'thing' }],
  names: ['A thing'],
  pieces: [
    {
      ...{ frame: 'earth', sort: 0, place, from, to: from.map((y) => y + 1), radius: new Float32Array(MANY) },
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
say(`One pack of ${(pack.bytes.length / 1e6).toFixed(0)} MB with ${pack.tiles.length} tiles`);
const directory = await makeDirectory([pack.tiles]);
say(`A directory of ${(directory.bytes.length / 1e3).toFixed(0)} kB`);

const files: Readonly<Record<string, Uint8Array>> = { many: pack.bytes, directory: directory.bytes };
const get = async (file: string, spot?: Spot): Promise<Uint8Array> =>
  spot ? files[file]!.subarray(spot[0], spot[0] + spot[1]) : files[file]!;
const entry = { file: 'many', bytes: 0, head: pack.head, sets: ['many'], records: MANY, pieces: MANY };

for (const across of [2e7, 2e6, 2e5, 2e4, 2e3]) {
  let [requests, bytes, most, asking] = [0, 0, 0, 0];
  for (let k = 0; k < VIEWS; k++) {
    // a reader with nothing in memory, somewhere that something happened
    const block = new Block(makeBlock('directory', directory.frames, [entry]), get);
    const i = Math.floor(chance() * MANY);
    const at: Vec3 = [place[i * 3]!, place[i * 3 + 1]!, place[i * 3 + 2]!];
    const view: Look = { in: 'earth', at, across, year: from[i]! + 0.5, stretch: 0, pace: 0 };
    await block.reach(view);
    requests += block.spent.requests;
    bytes += block.spent.bytes;
    most = Math.max(most, block.spent.bytes);
    const begin = performance.now();
    for (let n = 0; n < 20; n++) block.want([view], { all: true });
    asking += (performance.now() - begin) / 20;
  }
  const kB = (n: number): string => `${(n / 1e3).toFixed(0)} kB`;
  process.stdout.write(
    `A view ${across / 1e3} km wide: ${(requests / VIEWS).toFixed(0)} requests, ${kB(bytes / VIEWS)}, ` +
      `at most ${kB(most)}. To ask what it needs takes ${(asking / VIEWS).toFixed(2)} ms.\n`,
  );
}
