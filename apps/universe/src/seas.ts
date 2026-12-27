import { farOf } from '@hkp/grow';
import { type Ages, landIn, OLD_LOOSE, OLDER } from '@hkp/nature';
import type { Chip, Values } from './gl.ts';
import type { Ask } from './worker.ts';

/** How far each spot lay from the shore in one of the older ages, in kilometres, row after row from the north. */
export interface Shore {
  readonly n: number;
  readonly wide: number;
  readonly far: Float32Array;
}
/** How wide the cells are that today's land is told in, in degrees. The older maps have their own. */
export const FINE = 0.25;
const KM = 1000;

/** Which cells of a map have their middle on land. The rings are flat lists of degrees, and one within another is a hole in it. */
export function landOf(rings: readonly (readonly number[])[], cell: number): Uint8Array {
  const [wide, tall] = [Math.round(360 / cell), Math.round(180 / cell)];
  const across: number[][] = Array.from({ length: tall }, () => []);
  for (const r of rings)
    for (let i = 0; i < r.length; i += 2) {
      const k = (i + 2) % r.length;
      const [a, b] = r[i + 1]! < r[k + 1]! ? [i, k] : [k, i];
      const [x, y, u, v] = [r[a]!, r[a + 1]!, r[b]!, r[b + 1]!];
      // the middles of the rows that this side goes across, from the south to the north of it
      for (let j = Math.ceil((90 - v) / cell - 0.5); j < (90 - y) / cell - 0.5; j++)
        across[j]?.push(x + ((90 - (j + 0.5) * cell - y) / (v - y)) * (u - x));
    }
  const land = new Uint8Array(wide * tall);
  across.forEach((row, j) => {
    row.sort((a, b) => a - b);
    for (let i = 0; i + 1 < row.length; i += 2)
      for (let x = Math.ceil((row[i]! + 180) / cell - 0.5); x < (row[i + 1]! + 180) / cell - 0.5; x++)
        land[j * wide + (((x % wide) + wide) % wide)] = 1;
  });
  return land;
}
/** The first of the shores is today's, and then there is one for each age. */
export function shoreOf(n: number, ages: Ages, today: () => Uint8Array): Shore {
  const cell = n ? ages.cell : FINE;
  const far = farOf(n ? landIn(ages, n - 1) : today(), cell, 6.371e6 / KM);
  return { n, wide: Math.round(360 / cell), far };
}

/**
 * The seas that came and went over the lands, for the globe. Their maps come one by one from the worker, always the nearest to
 * the date first, and until the right ones are there the nearest of those that are will do.
 */
export class Seas {
  readonly #chip: Chip;
  readonly #ask: (q: Ask) => void;
  readonly #urls: readonly [ages: string, today: string];
  #dates: readonly number[] = [];
  readonly #maps: (WebGLTexture | undefined)[] = [];
  #asked = false;
  #busy = false;
  /** The date that was asked about last. */
  #ago = 0;

  constructor(chip: Chip, ask: (q: Ask) => void, urls: readonly [ages: string, today: string]) {
    [this.#chip, this.#ask, this.#urls] = [chip, ask, urls];
  }
  /** How long ago each of the maps is for, once that has been read. */
  dated(dates: readonly number[]): void {
    this.#dates = [-OLDER, ...dates];
    this.#next();
  }
  got({ n, wide, far }: Shore): void {
    this.#busy = false;
    this.#maps[n] = this.#chip.map(wide, far.length / wide, far);
    this.#next();
  }
  /** Which two maps a date lies between, and how far it is on the way from the younger one to the older one. */
  #between(ago: number, there: (n: number) => boolean): [number, number, number] | undefined {
    const all = this.#dates.map((_, n) => n).filter(there);
    const younger = all.findLast((n) => this.#dates[n]! <= ago) ?? all[0];
    const older = all.find((n) => this.#dates[n]! > ago) ?? younger;
    if (younger === undefined || older === undefined) return undefined;
    const [a, b] = [this.#dates[younger]!, this.#dates[older]!];
    return [younger, older, a === b ? 0 : Math.min(1, Math.max(0, (ago - a) / (b - a)))];
  }
  /** Whether the maps for a date are there, so that nothing about them will change any more. */
  ready(ago: number): boolean {
    if (ago < -OLDER) return true;
    const [a, b] = this.#between(ago, () => true) ?? [];
    return a !== undefined && !!this.#maps[a] && !!this.#maps[b!];
  }
  /** What the shaders have to know about a date, or nothing if the coasts were much as they are, or none is known yet. */
  at(ago: number): Values | undefined {
    this.#ago = ago;
    if (ago < -OLDER / 2) return undefined;
    // a little before they are needed
    if (!this.#asked) this.#ask({ want: 'ages', url: this.#urls[0] });
    this.#asked = true;
    if (ago < -OLDER) return undefined;
    const pair = this.#between(ago, (n) => !!this.#maps[n]);
    if (!pair) return undefined;
    const [younger, older, part] = pair;
    // today's coasts have bends of their own
    const winds = younger ? 1 : Math.min(1, part * 3);
    return {
      ...{ seas: 1, younger: this.#maps[younger]!, older: this.#maps[older]!, part, winds },
      loose: OLD_LOOSE / KM,
    };
  }
  /** Asks for one more of them. */
  #next(): void {
    if (this.#busy) return;
    const off = (n: number): number => Math.abs(this.#dates[n]! - this.#ago);
    const [n] = this.#dates
      .map((_, k) => k)
      .filter((k) => !this.#maps[k])
      .sort((a, b) => off(a) - off(b));
    if (n === undefined) return;
    this.#busy = true;
    this.#ask({ want: 'shore', url: this.#urls[0], today: this.#urls[1], n });
  }
}
