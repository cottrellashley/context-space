import { ease, mix, type Pen, seeded, TAU, type Trace } from '@hkp/engine';
import { nth } from '../_shared/coming.ts';
import { curve } from '../_shared/curve.ts';
import { type Dot, flow, poly, solid } from '../_shared/marks.ts';

/** Its edge, which is never quite still, as a few points on it. */
const points = (seconds: number): Dot[] =>
  Array.from({ length: 12 }, (_, i): Dot => {
    const a = (i / 12) * TAU;
    const far = 1 + 0.05 * Math.sin(3 * a + 0.8 * seconds) + 0.03 * Math.sin(5 * a - 0.6 * seconds);
    return [0.58 * far * Math.cos(a), 0.47 * far * Math.sin(a)];
  });

const smaller = (all: readonly Dot[], size: number): Dot[] => all.map(([x, y]) => [size * x, size * y]);

/** Its edge, or a line so many times as large as it. */
export const edge =
  (seconds: number, size = 1): Trace =>
  (to) =>
    flow(to, smaller(points(seconds), size), true);

/** Into how many pieces the edge is cut by `curve`. */
const PIECES = 96;

/**
 * Threads that lie under the skin and hold it up: where each begins and ends, in pieces of the edge, and how far under
 * it lies. They lie in lanes, one after another. Where the light comes from there are fewer of them.
 */
const THREADS = (() => {
  const chance = seeded(5);
  const all: { from: number; to: number; under: number }[] = [];
  for (let lane = 0; lane < 5; lane++) {
    const start = PIECES * chance();
    for (let from = start; from < start + PIECES - 2; ) {
      const to = Math.min(from + 2.5 + 6 * chance(), start + PIECES - 1);
      all.push({ from, to, under: 0.934 + 0.0115 * lane + 0.003 * chance() });
      const light = Math.max(0, Math.cos(((from + to) / 2 / PIECES) * TAU - 3.9));
      from = to + 0.5 + 1.5 * chance() + 7 * light * chance();
    }
  }
  return all;
})();

/** The skin, what is in it, and the line down to which there are threads under it. */
export function skin(pen: Pen, seconds: number, threads: number): void {
  solid(pen, edge(seconds), 'life');
  pen.ink(edge(seconds), { weight: 1.15 });
  pen.ink(edge(seconds, 0.92), { weight: 0.5 });
  if (threads === 0) return;
  const few = points(seconds);
  const round = curve([...few, few[0]!]);
  const at = (place: number): Dot => {
    const [i, u] = [Math.floor(place), place % 1];
    const [a, b] = [round[i % PIECES]!, round[(i + 1) % PIECES]!];
    return [mix(a[0], b[0], u), mix(a[1], b[1], u)];
  };
  pen.ink(
    (to) => {
      THREADS.forEach((thread, i) => {
        const much = nth(threads, (i * 37) % THREADS.length, THREADS.length, 20);
        if (much === 0) return;
        const [first, last] = [thread.from, mix(thread.from, thread.to, much)];
        const line = [at(first)];
        for (let k = Math.floor(first) + 1; k < last; k++) line.push(at(k));
        poly(to, smaller([...line, at(last)], thread.under), false);
      });
    },
    // the first of them are so fine that they do not look like specks
    { weight: 0.4 * ease(threads, 0, 0.4) },
  );
}
