import {
  type Ago,
  book,
  Cut,
  clamp,
  Detail,
  fromYear,
  type Globe,
  type Pen,
  partLog,
  Rings,
  readSpans,
  ready,
} from '@hkp/engine';
import { besideCoast } from './coastal.ts';
import type { Today } from './data.ts';

// Which years each file has is written down in borders.json as well. It is told again here, because that file has every state in
// it, and the drawing needs none of that.
const page = (from: number, to: number, url: string) => ({ from: fromYear(from), to: fromYear(to), url });
export const PAGES = [
  page(-3399, 300, new URL('../history/data/borders-01.json', import.meta.url).href),
  page(300, 800, new URL('../history/data/borders-02.json', import.meta.url).href),
  page(800, 1100, new URL('../history/data/borders-03.json', import.meta.url).href),
  page(1100, 1300, new URL('../history/data/borders-04.json', import.meta.url).href),
  page(1300, 1400, new URL('../history/data/borders-05.json', import.meta.url).href),
  page(1400, 1500, new URL('../history/data/borders-06.json', import.meta.url).href),
  page(1500, 1600, new URL('../history/data/borders-07.json', import.meta.url).href),
  page(1600, 1700, new URL('../history/data/borders-08.json', import.meta.url).href),
  page(1700, 1750, new URL('../history/data/borders-09.json', import.meta.url).href),
  page(1750, 1800, new URL('../history/data/borders-10.json', import.meta.url).href),
  page(1800, 1850, new URL('../history/data/borders-11.json', import.meta.url).href),
  page(1850, 1900, new URL('../history/data/borders-12.json', import.meta.url).href),
  page(1900, 1925, new URL('../history/data/borders-13.json', import.meta.url).href),
  page(1925, 1975, new URL('../history/data/borders-14.json', import.meta.url).href),
  page(1975, 2026, new URL('../history/data/borders-15.json', import.meta.url).href),
];

/** The borders of the moment. A globe that is smaller than this has no room for them. */
const SMALLEST = 190;
export const borders = book(ready(PAGES), (raw) => new Frontiers(raw), { from: SMALLEST, keep: 5 });

/** A border comes and goes in so many years: a fiftieth part of how long ago it was, and never fewer or more than these. */
const TAKES = [5, 60] as const;

/** The borders of one stretch of time: the lines, and when each of them was the edge of a state. */
export class Frontiers {
  readonly #file: ReturnType<typeof readSpans>;
  /** What is left of the lines when what runs along a coast is taken away, because the coast is drawn already. */
  #inland: { readonly detail: Detail; readonly lineOf: readonly number[] } | undefined;
  /** For each line, from when to when it was a border, once or more often, one after the other. */
  readonly #lives: readonly number[][];

  constructor(raw: unknown) {
    this.#file = readSpans(raw);
    const { spans, lines } = this.#file;
    this.#lives = Array.from({ length: lines.count }, () => []);
    for (const { from, to, rings } of spans) {
      for (const ring of rings)
        for (const line of ring) this.#lives[line < 0 ? -line - 1 : line]!.push(from, to);
    }
    for (const [i, life] of this.#lives.entries())
      if (life.length > 2) this.#lives[i]!.splice(0, life.length, ...joined(life));
  }

  inland(today: Today): { readonly detail: Detail; readonly lineOf: readonly number[] } {
    this.#inland ??= cutFromCoast(this.#file.lines, besideCoast(today));
    return this.#inland;
  }

  /** How much of a line is there at a moment. It is drawn along from one end, and taken back the same way. */
  much(line: number, ago: Ago): number {
    const { from: first, to: last } = this.#file;
    const life = this.#lives[line]!;
    let most = 0;
    for (let i = 0; i < life.length; i += 2) {
      const from = life[i]!;
      const to = life[i + 1]!;
      const takes = Math.min(clamp(ago / 50, ...TAKES), (from - to) * 0.45 + 0.5);
      if (ago > from + takes || ago < to - takes) continue;
      // What comes at the very beginning of a file comes after it, and what goes at the end of one goes before it. So nothing is
      // half there when the next file takes over.
      const comes = from > first ? 1 : (Math.min(first, from + takes / 2) - ago) / takes;
      const goes = to < last || to <= 0 ? 1 : (ago - Math.max(last, to - takes / 2)) / takes;
      most = Math.max(most, Math.min(1, comes, goes));
    }
    return most;
  }
}

/** Stretches of time that touch or lie over each other, as one. */
function joined(life: readonly number[]): number[] {
  const pairs: [from: Ago, to: Ago][] = [];
  for (let i = 0; i < life.length; i += 2) pairs.push([life[i]!, life[i + 1]!]);
  pairs.sort((a, b) => b[0] - a[0]);
  const all: [from: Ago, to: Ago][] = [];
  for (const [from, to] of pairs) {
    const last = all.at(-1);
    // the years are whole ones, so one that ends in the year before the next begins has not ended
    if (last && from >= last[1] - 1.5) last[1] = Math.min(last[1], to);
    else all.push([from, to]);
  }
  return all.flat();
}

/** The parts of lines that do not run along a coast, and which line each of them was a part of. */
function cutFromCoast(lines: Rings, beside: (x: number, y: number, z: number) => boolean) {
  const inland = new Rings(true);
  const lineOf: number[] = [];
  const { points, starts } = lines;
  for (let line = 0; line < lines.count; line++) {
    let run = 0;
    const end = starts[line + 1]!;
    const put = (i: number): void => inland.push(points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!);
    for (let i = starts[line]!; i <= end; i++) {
      const inside = i < end && !beside(points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!);
      if (inside) {
        // the last corner beside the coast is kept, so that a border reaches the sea
        if (run === 0 && i > starts[line]!) put(i - 1);
        if (run === 0 && i > starts[line]!) run++;
        put(i);
        run++;
      } else if (run > 0) {
        if (i < end) put(i);
        if (i < end) run++;
        if (run > 1) {
          inland.close();
          lineOf.push(line);
        }
        run = 0;
      }
    }
  }
  return { detail: new Detail(inland), lineOf };
}

/** A line that does not reach further than this is not drawn. As an angle. */
const TINY = 0.004;

let cut: Cut | undefined;

/** Borders are what people have agreed on, so they are drawn in the ink of what minds make. */
export function drawBorders(pen: Pen, globe: Globe, frontiers: Frontiers, today: Today, ago: Ago): void {
  const much = partLog(pen.px, SMALLEST, 300);
  if (much <= 0) return;
  if (cut?.globe !== globe) cut = new Cut(globe);
  cut.clear();
  const { detail, lineOf } = frontiers.inland(today);
  const level = detail.at(0.5 / (pen.px * globe.size));
  const origin = detail.originOf(level);
  for (let i = 0; i < level.count; i++) {
    // what goes round an island that is too small for our coasts would be a violet dot in the sea
    if (level.caps[i * 4 + 3]! < TINY) continue;
    const there = frontiers.much(lineOf[origin[i]!]!, ago);
    if (there > 0) cut.add(level, globe.eye, i, i + 1, there);
  }
  cut.lines((part) => pen.ink(part, { ink: 'mind', weight: 0.55 * much }));
}
