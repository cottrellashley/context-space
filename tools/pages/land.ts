/**
 * The outline of a state at a few dates, small enough to go on a page. They share one frame, so they can be compared.
 * Run it with `npx tsx tools/pages/land.ts` or `node tools/pages/land.ts`.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const DATA = new URL('../../packages/assets/src/history/data/', import.meta.url);
const OUT = new URL('../../packages/pages/src/figures/land.json', import.meta.url);
const STATE = 'united-states-of-america';
const YEARS: readonly (readonly [file: string, year: number])[] = [
  ['10', 1784],
  ['11', 1804],
  ['11', 1849],
  ['12', 1868],
  ['14', 1960],
];
interface Borders {
  readonly step: number;
  readonly lines: readonly (readonly number[])[];
  readonly spans: readonly {
    polity: string;
    from: number;
    to: number;
    rings: readonly (readonly number[])[];
  }[];
}

const D = Math.PI / 180;
// Albers' equal-area projection, the usual one for this country
const [p1, p2, p0, l0] = [29.5 * D, 45.5 * D, 37.5 * D, -96 * D];
const n = (Math.sin(p1) + Math.sin(p2)) / 2;
const C = Math.cos(p1) ** 2 + 2 * n * Math.sin(p1);
const rho = (p: number): number => Math.sqrt(C - 2 * n * Math.sin(p)) / n;
const put = (lon: number, lat: number): [number, number] => {
  const l = lon > 0 ? lon - 360 : lon;
  const t = n * (l * D - l0);
  return [rho(lat * D) * Math.sin(t) * 100, -(rho(p0) - rho(lat * D) * Math.cos(t)) * 100];
};
/** Leaves out the points that make no difference that can be seen. */
function plain(p: [number, number][], by: number): [number, number][] {
  if (p.length < 3) return p;
  const [a, b] = [p[0]!, p[p.length - 1]!];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy);
  let [far, at] = [0, 0];
  for (let i = 1; i < p.length - 1; i++) {
    const [x, y] = [p[i]![0] - a[0], p[i]![1] - a[1]];
    const d = l > 1e-6 ? Math.abs(x * dy - y * dx) / l : Math.hypot(x, y);
    if (d > far) [far, at] = [d, i];
  }
  return far > by ? [...plain(p.slice(0, at + 1), by).slice(0, -1), ...plain(p.slice(at), by)] : [a, b];
}

const out = YEARS.map(([file, year]) => {
  const d = JSON.parse(readFileSync(new URL(`borders-${file}.json`, DATA), 'utf8')) as Borders;
  const lines = d.lines.map((l) => {
    let [x, y] = [l[0]!, l[1]!];
    const p: [number, number][] = [[x * d.step, y * d.step]];
    for (let i = 2; i < l.length; i += 2) {
      x += l[i]!;
      y += l[i + 1]!;
      p.push([x * d.step, y * d.step]);
    }
    return p;
  });
  const span = d.spans.find((s) => s.polity === STATE && s.from <= year && s.to > year);
  if (!span) throw new Error(`Nothing for ${year}.`);
  let path = '';
  for (const r of span.rings) {
    const ring = r.flatMap((l) => (l < 0 ? [...lines[~l]!].reverse() : lines[l]!).slice(0, -1));
    const [lon, lat] = ring[0]!;
    // the islands far out in the Pacific would make everything else small
    if ((lon > -60 && lon < 170) || lat < 18 || (lon > 170 && lat < 50)) continue;
    const flat = ring.map(([a, b]) => put(a, b));
    const area = flat.reduce((s, [x, y], i) => {
      const [u, v] = flat[(i + 1) % flat.length]!;
      return s + (x * v - u * y) / 2;
    }, 0);
    if (Math.abs(area) < 0.12) continue;
    const half = flat.length >> 1;
    const p = [...plain(flat.slice(0, half + 1), 0.22).slice(0, -1), ...plain(flat.slice(half), 0.22)];
    path += `M${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
  }
  return { year, path };
});
writeFileSync(OUT, `${JSON.stringify(out)}\n`);
