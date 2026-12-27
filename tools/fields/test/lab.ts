import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Cell, cellAt, cellName, parentOf, upIn, type Vec3 } from '@hkp/contract';
import { type FieldLine, Fields, getWith, MARGIN, STEPS, spotIn, valueIn, WIDE } from '@hkp/data';
import { buildField, type Outcome } from '../build.ts';
import { Before } from '../disk.ts';
import { type MadeUp, madeUp, madeUpFolder } from '../made-up.ts';
import { type FieldRecipe, readFieldFolders } from '../recipe.ts';

export const MOON = 1_737_400;
/** Numbers that look random and are the same every time. */
export function chance(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return s / 4_294_967_296;
  };
}

export class Lab {
  readonly root = mkdtempSync(join(tmpdir(), 'fields-'));
  readonly out = join(this.root, 'out');
  add(id: string, made: MadeUp, more: Partial<FieldRecipe> = {}): void {
    madeUpFolder(this.root, id, made, more);
  }
  /** Changes a recipe, as somebody would who wants it finer. */
  change(id: string, more: Partial<FieldRecipe>): void {
    const file = join(this.root, id, 'field.json');
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), ...more }));
  }
  build(workers = 1): Promise<readonly Outcome[]> {
    const all = readFieldFolders(this.root);
    const base = all.find((f) => f.id === 'globe')!;
    const over = all.filter((f) => f.recipe.over === 'globe');
    return buildField(base, over, {
      ...{ frames: 'content/frames', out: this.out, cache: join(this.root, 'cache'), workers },
    });
  }
  lines(id = 'globe'): readonly FieldLine[] {
    return Before.lines(this.out, id);
  }
  files(): Map<string, string> {
    const all = readdirSync(this.out, { recursive: true, encoding: 'utf8' }).filter((f) =>
      f.endsWith('.tiles'),
    );
    return new Map(all.map((f) => [f, readFileSync(join(this.out, f)).toString('base64')]));
  }
  open(count = { trips: 0 }): Fields {
    const get = getWith((f) => {
      count.trips++;
      return existsSync(join(this.out, f)) ? readFileSync(join(this.out, f)) : undefined;
    });
    return new Fields(JSON.parse(readFileSync(join(this.out, 'fields.json'), 'utf8')), get);
  }
}

/** Goes to numbers of the source, and holds every tile that lies over them against what the directory promises. */
export function holdToPromise(
  lab: Lab,
  { width, height, lon = [-180, 180], lat = [90, -90], of = madeUp }: MadeUp,
  many: number,
) {
  const lines = lab.lines();
  const [disk, byName] = [new Before(lab.out, lines, 400), new Map(lines.map((l) => [cellName(l.cell), l]))];
  const finest = Math.max(...lines.map((l) => l.cell.level));
  const worst = new Map<string, number>();
  const broken: string[] = [];
  const r = chance(5);
  for (let k = 0; k < many; k++) {
    // more of them near the poles than elsewhere, because that is where it would go wrong
    const [x, y] = [Math.floor(r() * width), Math.floor(r() * height)];
    const a = ((lon[0] + ((x + 0.5) * (lon[1] - lon[0])) / width) * Math.PI) / 180;
    const b = ((lat[0] + ((y + 0.5) * (lat[1] - lat[0])) / height) * Math.PI) / 180;
    const up: Vec3 = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
    const is = Math.round(of(up) * 2) / 2;
    for (let c = cellAt(up, finest); ; c = parentOf(c)) {
      const line = byName.get(cellName(c));
      if (line) {
        const { step, bands } = disk.grid(line);
        const off = Math.abs(valueIn(bands[0]!, step, ...spot(line.cell, up)) - is);
        worst.set(cellName(c), Math.max(worst.get(cellName(c)) ?? 0, off));
        if (off > line.error) broken.push(`${cellName(c)} is ${off} off and promises ${line.error}`);
        if (is < line.least || is > line.most) broken.push(`${cellName(c)}: ${is}`);
      }
      if (!c.level) break;
    }
  }
  return { broken, worst, lines, finest };
}
/** Where a direction lies in a cell, held against the way back. */
const spot = (c: Cell, up: Vec3): readonly [number, number] => {
  const [i, j] = spotIn(c, up);
  const back = upIn(c, i / STEPS, j / STEPS);
  if (Math.hypot(...back.map((v, d) => v - up[d]!)) > 1e-9) throw new Error('It is somewhere else');
  return [i, j];
};

/** Every number that lies on the edge of a tile, by where it is, with all that is said there on the same level. */
export function edges(lab: Lab, lines: readonly FieldLine[]): Map<string, Set<number>> {
  const disk = new Before(lab.out, lines);
  const all = new Map<string, Set<number>>();
  for (const l of lines) {
    const { bands, step } = disk.grid(l);
    for (let k = 0; k <= STEPS; k++) {
      for (const [i, j] of [
        [k, 0],
        [k, STEPS],
        [0, k],
        [STEPS, k],
      ] as const) {
        const at = `${l.cell.level} ${upIn(l.cell, i / STEPS, j / STEPS).join(' ')}`;
        if (!all.has(at)) all.set(at, new Set());
        all.get(at)!.add(bands[0]![(j + MARGIN) * WIDE + i + MARGIN]! * step);
      }
    }
  }
  return all;
}

/**
 * A map of a part that lies well inside one side of the cube, as finely measured as a globe with a file 2,880 wide. A test
 * that does not need all of the globe takes this, because a globe takes ten times as long.
 */
export const PART: MadeUp = { width: 640, height: 480, lon: [-40, 40], lat: [30, -30] };
/** The same, half as fine. */
export const ROUGH: MadeUp = { ...PART, width: 320, height: 240 };
