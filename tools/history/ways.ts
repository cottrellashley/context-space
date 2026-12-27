/**
 * Makes the map of how people lived, region by region, from 12,000 years ago to 1850.
 *
 *   git clone --depth 1 https://github.com/LucasStephens/archaeoglobe <folder>
 *   node tools/history/ways.ts <folder>
 *
 * ArchaeoGLOBE asked 255 archaeologists how common foraging, herding and two kinds of farming were in each of 146
 * regions at ten dates, and whether there were cities. The folder is the copy of the answers and the outlines kept by
 * the first author of the study. The archive is at doi:10.7910/DVN/CNCANQ and doi:10.7910/DVN/CQWUBI.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Lines } from '../lines.ts';
import { deltas, type Point, turnedRight } from '../rings.ts';

const [folder] = process.argv.slice(2);
if (!folder) throw new Error('Say where the copy of ArchaeoGLOBE is.');
const latin = new TextDecoder('windows-1252');
const STEP = 0.01;

/** "Before present" is before 1950. A year here is counted as astronomers do, so 10,000 BP is -8050. */
const dates: readonly (readonly [string, number])[] = [
  ['10KBP', -8050],
  ['8KBP', -6050],
  ['6KBP', -4050],
  ['4KBP', -2050],
  ['3KBP', -1050],
  ['2KBP', -50],
  ['1KBP', 950],
  ['1500CE', 1500],
  ['1750CE', 1750],
  ['1850CE', 1850],
];
/** The study starts at 10,000 years ago. Two thousand years before that is our guess. */
const BEFORE = -10050;

const ways = {
  foraging: ['FHG'],
  // The columns change their name half way.
  shifting: ['EXAGR', 'EXAG'],
  farming: ['INAG'],
  herding: ['PAS'],
  cities: ['URBAN'],
} as const;
const levels: Readonly<Record<string, number>> = {
  None: 0,
  Minimal: 1,
  Common: 2,
  Widespread: 3,
  Absent: 0,
  Split: 1,
  Present: 2,
};

function rowsOf(text: string): Record<string, string>[] {
  const lines = text.trim().split(/\r?\n/);
  const cells = (line: string): string[] =>
    [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1] ?? m[2] ?? '').trim());
  const head = cells(lines[0]!).map((h) => h.toUpperCase());
  return lines.slice(1).map((line) => Object.fromEntries(cells(line).map((v, i) => [head[i]!, v])));
}

/** From the flat map that the outlines are kept in, Eckert IV on a ball, back to longitude and latitude. */
function unproject(x: number, y: number): Point {
  const R = 6378137;
  const t = Math.asin(y / (2 * R * Math.sqrt(Math.PI / (4 + Math.PI))));
  const lon = (x * Math.sqrt(Math.PI * (4 + Math.PI))) / (2 * R * (1 + Math.cos(t)));
  const lat = Math.asin((t + Math.sin(t) * Math.cos(t) + 2 * Math.sin(t)) / (2 + Math.PI / 2));
  return [(lon * 180) / Math.PI, (lat * 180) / Math.PI];
}

/** The rings of each shape in a shapefile. Its outer edges run clockwise and its holes the other way. */
function shapesOf(file: Buffer): number[][][] {
  const shapes: number[][][] = [];
  for (let at = 100; at < file.length; at += 8 + file.readInt32BE(at + 4) * 2) {
    const start = at + 8;
    const [parts, count] = [file.readInt32LE(start + 36), file.readInt32LE(start + 40)];
    const from = Array.from({ length: parts }, (_, i) => file.readInt32LE(start + 44 + i * 4));
    const first = start + 44 + parts * 4;
    shapes.push(
      from.map((a, i) => {
        const ring: [number, number][] = [];
        for (let n = a; n < (from[i + 1] ?? count); n++)
          ring.push([file.readDoubleLE(first + n * 16), file.readDoubleLE(first + n * 16 + 8)]);
        const area = ring.reduce((sum, [x, y], n) => {
          const [u, v] = ring[(n + 1) % ring.length]!;
          return sum + x * v - u * y;
        }, 0);
        const lonLat = ring.map(([x, y]) => unproject(x, y));
        return deltas(turnedRight(lonLat, area > 0), STEP);
      }),
    );
  }
  return shapes;
}

const rows = rowsOf(latin.decode(readFileSync(join(folder, 'ARCHAEOGLOBE_CONSENSUS_ASSESSMENT.csv'))));
const shapes = shapesOf(readFileSync(join(folder, 'ArchaeoGLOBE_Simplified_Regions.shp'))).map((rings) =>
  rings.filter((r) => r.length >= 8),
);
if (rows.length !== shapes.length)
  throw new Error('The answers and the outlines are not of the same regions.');

const shared = new Lines();
for (const rings of shapes) for (const ring of rings) shared.see(ring);

const regions = rows.map((row, i) => {
  if (Number(row.REGION) !== i + 1) throw new Error(`Region ${row.REGION} is out of order`);
  const lived = Object.entries(ways).map(([way, columns]) => {
    const said = dates.map(([date]) => {
      const answer = columns.map((c) => row[`${c}_${date}`]).find((v) => v !== undefined);
      const level = levels[answer ?? ''];
      if (level === undefined) throw new Error(`${row.LABEL}: ${way} at ${date} is ${answer}`);
      return level;
    });
    return [way, [way === 'foraging' ? said[0]! : 0, ...said].join('')];
  });
  return {
    name: row.LABEL!.replace('Pamapas', 'Pampas'),
    ...Object.fromEntries(lived),
    rings: shapes[i]!.map((ring) => shared.add(ring)),
  };
});

const text = JSON.stringify({
  format: 'ways@1',
  time: 'year',
  sources: ['stephens-2019'],
  at: [BEFORE, ...dates.map(([, year]) => year)],
  sure: ['guess', ...dates.map(() => 'modelled')],
  /** The share of the land of a region that a level stands for. */
  levels: [
    [0, 0],
    [0, 0.01],
    [0.01, 0.2],
    [0.2, 1],
  ],
  step: STEP,
  regions,
  lines: shared.lines,
});
writeFileSync(new URL('../../packages/assets/src/history/data/ways.json', import.meta.url), `${text}\n`);
console.log(`${regions.length} regions, ${shared.lines.length} lines, ${Math.round(text.length / 1024)} KB`);
