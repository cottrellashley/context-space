import type { Vec } from './cells.ts';
import { toLonLat } from './cells.ts';
import { hills, seedOf } from './chance.ts';
import type { Shores } from './rules.ts';
import { INLAND, Shore, type Shored } from './shore.ts';
import { Smooth } from './smooth.ts';

type Maps = NonNullable<Shores['older']>;
/** A place that is known, and had land or sea whatever the map says. */
export interface Held {
  /** A ball that all of it is in. */
  readonly middle: Vec;
  readonly round: number;
  readonly sea: boolean;
  /** By how much its edge winds, in metres. */
  readonly loose: number;
  /** How far a spot is inside it, in metres, and less than nothing outside. */
  deep(p: Vec): number;
}

/** The longest bends of an old coast against how far it may lie from its line, how many finer ones it has, and how much of it each has. */
export const [BEND, FINER, LESS] = [6, 12, 0.5];
/** Where a coast is further off than so many times what a bend can move it, the bend no longer counts. */
export const [CALM, STILL] = [4, 6];
/** The edge of a known place meets the land of the map in a bow that is so many times as wide as it is loose. */
const BOW = 1.7;
/** The lines of today are followed up to so far from a shore, in metres, and further off only the map. */
const [CLOSE, OPEN] = [5e4, 9e4];
/** So many maps are kept ready. */
const READY = 4;
export const COAST = seedOf('old coast');

const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** The larger of two numbers, and a little more than that where they are nearly the same, so that there is no corner. */
function most(a: number, b: number, bow: number): number {
  const both = Math.max(0, bow - Math.abs(a - b));
  return Math.max(a, b) + (both * both) / (4 * bow);
}

/** How far each cell of a map is from the nearest shore, in metres, and less than nothing in the sea. */
export function farOf(land: ArrayLike<number>, cell: number, radius: number): Float32Array {
  const [wide, tall] = [Math.round(360 / cell), Math.round(180 / cell)];
  if (land.length !== wide * tall) throw new Error(`A map of old land with ${land.length} cells of ${cell}`);
  const ball = (x: number, y: number): Vec => {
    const [lon, lat] = [((x * cell - 180) * Math.PI) / 180, ((90 - y * cell) * Math.PI) / 180];
    return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
  };
  // the shore runs along the sides of the cells, and each cell looks for the nearest middle of such a side
  const sides: number[] = [];
  const near = new Int32Array(wide * tall).fill(-1);
  const at = new Float64Array(wide * tall * 3);
  const dots = new Float64Array(wide * tall).fill(-2);
  const tries = (k: number, side: number): void => {
    if (side < 0) return;
    const dot =
      at[k * 3]! * sides[side]! + at[k * 3 + 1]! * sides[side + 1]! + at[k * 3 + 2]! * sides[side + 2]!;
    if (dot > dots[k]!) [dots[k], near[k]] = [dot, side];
  };
  for (let y = 0; y < tall; y++)
    for (let x = 0; x < wide; x++) at.set(ball(x + 0.5, y + 0.5), (y * wide + x) * 3);
  for (let y = 0; y < tall; y++) {
    for (let x = 0; x < wide; x++) {
      const k = y * wide + x;
      const east = y * wide + ((x + 1) % wide);
      const south = k + wide;
      for (const [other, side] of [
        [east, [x + 1, y + 0.5]],
        [south, [x + 0.5, y + 1]],
      ] as const) {
        if (other >= land.length || !land[k] === !land[other]) continue;
        const n = sides.length;
        sides.push(...ball(...side));
        tries(k, n);
        tries(other, n);
      }
    }
  }
  // from cell to cell, once down and once up, and twice so that it also gets round the back of the map
  for (let turn = 0; turn < 4; turn++) {
    const on = turn % 2 ? -1 : 1;
    for (let j = 0; j < tall; j++) {
      const y = on > 0 ? j : tall - 1 - j;
      const before = y - on;
      for (const way of [1, -1]) {
        for (let i = 0; i < wide; i++) {
          const x = way > 0 ? i : wide - 1 - i;
          const k = y * wide + x;
          tries(k, near[y * wide + ((x - way + wide) % wide)]!);
          if (before < 0 || before >= tall) {
            // over the pole
            tries(k, near[y * wide + ((x + (wide >> 1)) % wide)]!);
            continue;
          }
          for (let a = -1; a <= 1; a++) tries(k, near[before * wide + ((x + a + wide) % wide)]!);
        }
      }
    }
  }
  return Float32Array.from(dots, (dot, k) => {
    const far = near[k]! < 0 ? Math.PI : Math.acos(Math.min(1, dot));
    return (land[k] ? far : -far) * radius;
  });
}

/** Where the coasts were in older times, ready to be asked for any date. */
export class OlderShores {
  readonly #maps: Maps;
  readonly #radius: number;
  readonly #ready = new Map<number, Smooth>();
  constructor(maps: Maps, radius: number) {
    [this.#maps, this.#radius] = [maps, radius];
  }
  /** Before this year the maps hold. */
  get before(): number {
    return this.#maps.maps[0]!.year;
  }
  #map(n: number): Smooth {
    let map = this.#ready.get(n);
    // the one that was used last is the last to go
    if (map) this.#ready.delete(n);
    map ??= new Smooth(this.#maps.cell, farOf(this.#maps.maps[n]!.land, this.#maps.cell, this.#radius));
    this.#ready.set(n, map);
    for (const old of this.#ready.keys()) if (this.#ready.size > READY) this.#ready.delete(old);
    return map;
  }
  /** The shore near a round piece of ground in a year. `now` is where it runs by the lines, for as long as those still count. */
  near(middle: Vec, round: number, year: number, held: readonly Held[], now: Shored): OlderShore {
    const { maps, loose } = this.#maps;
    let n = maps.findIndex((m) => m.year <= year);
    if (n < 0) n = maps.length - 1;
    const last = Math.max(0, n - 1);
    const [a, b] = [maps[last]!.year, maps[n]!.year];
    const part = a === b ? 1 : Math.min(1, (a - year) / (a - b));
    const lines = last === 0 && part < 1 ? new Shore(now, middle, round, INLAND) : undefined;
    return new OlderShore(
      ...([middle, round, this.#radius, loose, held] as const),
      ...([this.#map(last), this.#map(n), part, lines] as const),
    );
  }
}

/** The shore near one round piece of ground, at a date for which there are only coarse maps. */
export class OlderShore {
  /** There was no lake that anybody knows of, but those of today go away bit by bit. */
  lake = false;
  level = 0;
  /** There is no shore anywhere near. */
  readonly none: boolean;
  readonly #radius: number;
  readonly #loose: number;
  readonly #held: readonly (Held & { readonly first: number })[];
  readonly #last: number;
  readonly #from: Smooth;
  readonly #to: Smooth;
  /** How far the date is on the way from the younger map to the older one. */
  readonly #part: number;
  readonly #now: Shore | undefined;
  /** How much the bends count. Near today the lines have bends of their own. */
  readonly #winds: number;

  constructor(
    middle: Vec,
    round: number,
    radius: number,
    loose: number,
    held: readonly Held[],
    from: Smooth,
    to: Smooth,
    part: number,
    now: Shore | undefined,
  ) {
    [this.#radius, this.#loose, this.#from, this.#to] = [radius, loose, from, to];
    [this.#part, this.#now, this.#winds] = [part, now, now ? Math.min(1, part * 3) : 1];
    this.#held = held
      .filter((h) => this.#far(middle, h.middle) < h.round + round)
      .map((h) => ({ ...h, first: Math.min(FINER - 1, this.#bend(h.loose)) }));
    this.#last = Math.max(-1, ...this.#held.map((h) => h.first));
    const rough = this.#mapped(middle);
    this.none =
      !this.#held.length && Math.abs(rough) > round * 2.5 + (loose * this.#winds) / (1 - LESS) + 2e4;
  }
  /** The first bend that is no larger than this, in metres. */
  #bend(size: number): number {
    return Math.max(0, Math.ceil(Math.log(size / this.#loose) / Math.log(LESS)));
  }
  #far(a: Vec, b: Vec): number {
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * this.#radius;
  }
  /** How far inland a spot is as far as the two maps go, in metres. */
  #mapped(p: Vec): number {
    const [lon, lat] = toLonLat(p);
    const part = this.#part;
    const then = part ? this.#to.at(lon, lat) : 0;
    if (part === 1) return then;
    let near = this.#from.at(lon, lat);
    if (this.#now) {
      const line = this.#now.inland(p);
      near += (line - near) * ease((OPEN - Math.abs(line)) / (OPEN - CLOSE));
    }
    return near + (then - near) * part;
  }
  /** Whether a spot is in the sea. No river is known from so long ago, so nobody has to ask. */
  wet(_: Vec): boolean {
    return false;
  }
  /** How far inland a spot is, in metres, and less than nothing in the sea. */
  inland(p: Vec): number {
    let out = this.#mapped(p);
    if (!this.none) {
      let high = this.#loose * this.#winds;
      let s = this.#radius / (this.#loose * BEND);
      for (let i = 0; i < FINER; i++) {
        for (const { first, loose, sea, deep } of this.#held) {
          if (first !== i) continue;
          out = sea ? -most(-out, deep(p), loose * BOW) : most(out, deep(p), loose * BOW);
        }
        // far from the shore the finer bends change nothing
        const counts = high && ease((STILL - Math.abs(out) / high) / (STILL - CALM));
        if (counts)
          out += counts * high * hills(p[0] * s + i * 5.7, p[1] * s - i * 3.1, p[2] * s + i * 9.3, COAST + i);
        else if (i >= this.#last) break;
        high *= LESS;
        s *= 2.03;
      }
    }
    this.lake = out < 0 && !!this.#now?.lake;
    this.level = (this.#now?.level ?? 0) * (1 - this.#part);
    return out;
  }
}
