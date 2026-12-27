/**
 * Says of each river that runs through a lake behind a dam when that was made, and how wide the river was before.
 *
 *     node tools/nature/dams.ts
 *
 * Run it after join.py, on the file that that writes. The lake is the one in lakes.json that most of the part lies in, on the fine
 * coasts. Some rivers were measured in such a lake as if it was a river. Those become a `lake` too.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import {
  type CoastMap,
  type CoastSquare,
  coastAt,
  type Lake,
  waterIn,
} from '../../packages/nature/src/index.ts';

type Part = [
  kind: number,
  wide: number,
  name: number,
  points: number[],
  river: number,
  made?: number,
  was?: number,
];
interface Rivers {
  readonly step: number;
  readonly kinds: readonly string[];
  readonly squares: Record<string, Part[]>;
}
/** How far apart the places on a line are that are looked up, in degrees, and how many of them have to be in the lake. */
const EACH = 0.005;
const MOST = 0.5;

const DATA = new URL('../../packages/nature/src/data/', import.meta.url);
const read = <T>(name: string): T => JSON.parse(readFileSync(new URL(name, DATA), 'utf8'));
const map: CoastMap = read('coasts.json');
const lakes: Lake[] = read('lakes.json');
const text = readFileSync(new URL('rivers.json', DATA), 'utf8');
const { step, kinds, squares } = JSON.parse(text) as Rivers;
const [RIVER, LAKE, ARM] = ['river', 'lake', 'arm'].map((k) => kinds.indexOf(k)) as [number, number, number];

const known = new Map<string, CoastSquare | undefined>();
function lakeAt(lon: number, lat: number): Lake | undefined {
  const name = `${Math.floor((90 - lat) / map.cell)}-${Math.floor((lon + 180) / map.cell)}`;
  if (!known.has(name)) {
    const file = `coasts/${name}.json`;
    known.set(name, existsSync(new URL(file, DATA)) ? read<CoastSquare>(file) : undefined);
  }
  const square = known.get(name);
  const is = square ? coastAt(map, square, lon, lat) : 0;
  // in a year in which all of them were there
  return is > 1 ? waterIn(square!, is, lakes, [lon, lat], 2000)?.lake : undefined;
}
/** Places along a line, as longitude and latitude. */
function* along(points: readonly number[]): Generator<[number, number]> {
  let [x, y] = [points[0]! * step, points[1]! * step];
  yield [x, y];
  for (let i = 2; i < points.length; i += 2) {
    const [dx, dy] = [points[i]! * step, points[i + 1]! * step];
    const many = Math.max(1, Math.ceil(Math.hypot(dx, dy) / EACH));
    for (let k = 1; k <= many; k++) yield [x + (dx * k) / many, y + (dy * k) / many];
    [x, y] = [x + dx, y + dy];
  }
}
function lakeOf(points: readonly number[]): Lake | undefined {
  const times = new Map<Lake, number>();
  let all = 0;
  for (const at of along(points)) {
    const lake = lakeAt(...at);
    if (lake) times.set(lake, (times.get(lake) ?? 0) + 1);
    all++;
  }
  const [most] = [...times].sort((a, b) => b[1] - a[1]);
  return most && most[1] >= all * MOST ? most[0] : undefined;
}

const found = new Map<string, number>();
let turned = 0;
for (const part of Object.values(squares).flat()) {
  const [kind, , , points] = part;
  if (kind !== LAKE && kind !== ARM && kind !== RIVER) continue;
  const lake = lakeOf(points);
  if (kind === RIVER) {
    if (lake?.made === undefined) continue;
    part[0] = LAKE;
    turned++;
  }
  part[5] = lake?.made ?? 0;
  part[6] = lake?.river?.wide[1] ?? 0;
  if (lake?.made !== undefined) found.set(lake.name, (found.get(lake.name) ?? 0) + 1);
}
const lines = Object.entries(squares).map(
  ([name, parts]) => `${JSON.stringify(name)}:${JSON.stringify(parts)}`,
);
const head = text.slice(0, text.indexOf('"squares":{\n') + 12);
writeFileSync(new URL('rivers.json', DATA), `${head}${lines.join(',\n')}\n}}\n`);
console.log(turned, 'parts turned into a lake.', [...found].map(([name, n]) => `${name} ${n}`).join(', '));
