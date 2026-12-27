import { closeSync, mkdirSync, openSync, writeFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import type { Vec3 } from '@hkp/contract';
import type { FieldRecipe, Net } from './recipe.ts';

/**
 * A globe that nobody has measured, because it was made up. Its true height is known everywhere, so what the tools make of
 * it can be held against the truth. It has land with large and small shapes, a round hole, and a sea that is quite flat.
 */
export function madeUp([x, y, z]: Vec3): number {
  const land =
    2600 * Math.sin(3 * x + 1) * Math.cos(4 * y) +
    1300 * Math.sin(11 * z + 5 * x) +
    300 * Math.sin(37 * x) * Math.sin(41 * y + 9 * z) +
    60 * Math.sin(211 * x + 40 * y) * Math.sin(197 * z);
  const off = Math.hypot(x - 0.6, y - 0.64, z - 0.48);
  const hole = off < 0.05 ? -3000 * (1 - (off / 0.05) ** 2) : 0;
  return Math.max(0, land) + hole;
}

export interface MadeUp {
  readonly width: number;
  readonly height: number;
  readonly lon?: readonly [number, number];
  readonly lat?: readonly [number, number];
  readonly of?: (up: Vec3) => number;
  /** Where nothing was measured. */
  readonly none?: (up: Vec3) => boolean;
}
const NONE = -32_768;

/** Writes a made-up source as a file of plain numbers, a row at a time, and says how it is laid out. */
export function writeMadeUp(
  file: string,
  { width, height, lon = [-180, 180], lat = [90, -90], of = madeUp, none }: MadeUp,
): Net {
  const out = openSync(file, 'w');
  const row = new Int16Array(width);
  for (let r = 0; r < height; r++) {
    const b = ((lat[0] + ((r + 0.5) * (lat[1] - lat[0])) / height) * Math.PI) / 180;
    for (let c = 0; c < width; c++) {
      const a = ((lon[0] + ((c + 0.5) * (lon[1] - lon[0])) / width) * Math.PI) / 180;
      const up: Vec3 = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
      row[c] = none?.(up) ? NONE : Math.round(of(up) * 2);
    }
    writeSync(out, new Uint8Array(row.buffer));
  }
  closeSync(out);
  return { file: 'numbers.raw', numbers: 'i16', width, height, lon, lat, times: 0.5, none: NONE };
}

/** A folder with a made-up source and a recipe for it. */
export function madeUpFolder(root: string, id: string, made: MadeUp, more: Partial<FieldRecipe> = {}): void {
  const path = join(root, id);
  mkdirSync(path, { recursive: true });
  const net = writeMadeUp(join(path, 'numbers.raw'), made);
  const recipe: FieldRecipe = {
    ...{ format: 'field@1', name: 'A made-up globe', about: 'Nobody measured this.', subjects: ['earth'] },
    source: { title: 'Made up', url: 'https://example.org', licence: 'CC0-1.0', read: '2026-12-27' },
    ...{ in: 'moon', when: { from: '2009', to: '*' }, of: 'height', unit: 'm', net, off: 0.5, ...more },
  };
  writeFileSync(join(path, 'field.json'), JSON.stringify(recipe));
}
