import { gzipSync } from 'node:zlib';
import {
  Atlas,
  blank,
  contentsOf,
  cut,
  Finder,
  type Sheet,
  sheetOf,
  type Table,
} from '../../packages/finder/src/index.ts';
import * as battles from './battles.ts';

/**
 * How finding and fetching change with the number of records. There is no open set of ten million events yet, so the world is
 * made larger by putting more of them where and when the real battles are. As in the real set, few of them matter to many.
 *
 *     node tools/atlas/measure.ts 100000 1000000
 */
let seed = 1;
const roll = (): number => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};
const bell = (): number => roll() + roll() + roll() - 1.5;

function world(count: number): Table {
  const real = battles.marks();
  const t = blank(count, [{ type: 'event', kind: 'battle' }], {
    id: (i) => `Q${1000000 + i}`,
    name: (i) => real[i % real.length]!.name,
    more: (i) => real[i % real.length]!.more ?? '',
  });
  for (let i = 0; i < count; i++) {
    const m = real[Math.floor(roll() * real.length)]!;
    const at = [m.at[0] + bell() * 3, Math.max(-85, Math.min(85, m.at[1] + bell() * 2))];
    t.at.set([...at, ...at], i * 4);
    t.from[i] = Math.min(2025, m.from + bell() * 40);
    t.to[i] = t.from[i]! + (roll() < 0.8 ? 1 / 365 : roll() * 60);
    // the first matters from as far as the whole Earth, the ten thousandth from 300 km and the millionth from 30
    const across = 3e7 / Math.sqrt(i + 1);
    t.across.fill(Math.log2(across), i * 2, i * 2 + 2);
    t.over[i] = Math.log2(100 * (across / 3e5) ** 0.75);
  }
  return t;
}

const kb = (n: number): string => `${Math.round(n / 1024)} KB`;
for (const count of process.argv.slice(2).map(Number)) {
  seed = 1;
  const t = world(count);
  const t0 = performance.now();
  const sheets = cut(t);
  const t1 = performance.now();
  const contents = contentsOf(t, sheets, { name: 'Made up', source: { title: '', url: '', licence: '' } });
  const text = JSON.stringify(contents);
  console.log(
    `\n${count.toLocaleString('en-GB')} records: ${sheets.length.toLocaleString('en-GB')} sheets, cut in ${((t1 - t0) / 1000).toFixed(1)} s. ` +
      `The contents page is ${kb(text.length)}, ${kb(gzipSync(text).length)} packed.`,
  );
  let [asked, bytes] = [0, 0];
  let clock = 0;
  const t2 = performance.now();
  const atlas = new Atlas(JSON.parse(text), async (n) => {
    const sheet = JSON.stringify(sheetOf(t, sheets[n]!.own));
    asked++;
    bytes += gzipSync(sheet).length;
    return JSON.parse(sheet) as Sheet;
  });
  console.log(`  It is read in ${(performance.now() - t2).toFixed(0)} ms.`);

  // somebody comes down from the whole Earth to one town and then lets time run, at twenty places
  const steps: {
    across: number;
    asked: number;
    bytes: number;
    look: number;
    change: number;
    found: number;
  }[] = [];
  let [run, ran] = [0, 0];
  for (let k = 0; k < 20; k++) {
    const finder = new Finder(() => clock);
    finder.add(atlas);
    for (const leaf of atlas.leaves) {
      delete leaf.marks;
      leaf.asked = false;
    }
    const i = Math.floor(roll() * count);
    const at = [t.at[i * 4]!, t.at[i * 4 + 1]!] as const;
    let year = t.from[i]!;
    const settle = async (across: number, y: number) => {
      const v = { at, across, reach: Math.min(9e6, across * 0.9) };
      const s0 = performance.now();
      const stretch = finder.change(v).stretch(y);
      const s1 = performance.now();
      const view = { ...v, year: y, stretch, room: 40, soon: y + stretch * 2.5 };
      for (;;) {
        clock += 1;
        finder.look(view);
        if (!finder.state.coming) break;
        await new Promise((r) => setImmediate(r));
      }
      const s2 = performance.now();
      const found = finder.look(view);
      return { look: performance.now() - s2, change: s1 - s0, found: found.length, stretch };
    };
    for (const [n, across] of [1.2e7, 3e6, 7e5, 1.5e5, 3e4, 6e3].entries()) {
      const [a, b] = [asked, bytes];
      const { look, change, found } = await settle(across, year);
      steps[n] ??= { across, asked: 0, bytes: 0, look: 0, change: 0, found: 0 };
      const s = steps[n]!;
      s.asked += (asked - a) / 20;
      s.bytes += (bytes - b) / 20;
      s.look += look / 20;
      s.change += change / 20;
      s.found += found / 20;
    }
    const before = bytes;
    for (let s = 0; s < 40; s++) {
      const { stretch } = await settle(3e5, year);
      year = Math.min(2026, year + (Math.min(stretch, 1e3) * 0.75) / 2);
    }
    [run, ran] = [run + bytes - before, ran + 20];
  }
  for (const s of steps) {
    console.log(
      `  ${kb(s.across * 1.024)
        .replace(' KB', ' km')
        .padStart(9)} wide: ${s.asked.toFixed(1).padStart(4)} more sheets, ${kb(s.bytes).padStart(6)}, ` +
        `${s.found.toFixed(0).padStart(3)} shown, look ${s.look.toFixed(2)} ms, change ${s.change.toFixed(1)} ms`,
    );
  }
  console.log(`  Letting time run at 300 km: ${kb(run / ran)} for each second of watching.`);
}
