/** Which plates there are, and which of them are here. */
import { corner, FULL, type Place, side } from './page.ts';

export interface Level {
  x: number;
  y: number;
  wide: number;
  tall: number;
  years: number[];
  /** Between these years a coarser level is shown, because too much changes. */
  not?: [number, number][];
  /** `one` if it is always the same, `sea` if it is only deep water, or for each year the number of its plate. */
  tiles: Record<string, 'one' | 'sea' | number[]>;
}
export interface Index {
  place: Place;
  day: string;
  rise: number;
  fall: number;
  light: { from: number; to: number; step: number; rows: number[] };
  levels: Record<string, Level>;
}

/** The four pictures of a plate, unpacked but not yet on the graphics chip. */
type Pictures = ImageBitmap[];
export interface Plate {
  key: string;
  state: 'asked' | 'read' | 'here';
  pictures?: Pictures;
  /** Whether it has four stretches of light, and moments of change. */
  rich: boolean;
  layer: number;
  other: number;
  /** When it was last drawn, and how much of it is shown, 0 to 1. */
  used: number;
  shown: number;
}

/** What a square shows in a year: a plate, and the one before it while there is something to change. */
export interface State {
  key: string;
  rich: boolean;
  before?: string;
  from: number;
  until: number;
  /** The plates of the years about this one, to be fetched before they are asked for. */
  near: string[];
}

export function stateOf(level: number, l: Level, name: string, year: number): State | undefined {
  const t = l.tiles[name];
  if (!t) return;
  // deep water looks the same everywhere, so all of it is drawn from one plate
  if (t === 'sea') return { key: 'deep', rich: false, from: 0, until: 1, near: [] };
  if (t === 'one') return { key: `${level}/${name}`, rich: false, from: 0, until: 1, near: [] };
  if (l.not?.some(([from, until]) => year > from && year < until)) return;
  let i = l.years.findIndex((y) => y >= year);
  if (i < 0) i = l.years.length - 1;
  const of = (k: number) => `${level}/${name}@${t[k]}`;
  const near = [i - 2, i + 1].filter((k) => k >= 0 && k < t.length).map(of);
  if (i === 0 || t[i] === t[i - 1]) return { key: of(i), rich: true, from: 0, until: 1, near };
  return { key: of(i), rich: true, before: of(i - 1), from: l.years[i - 1]!, until: l.years[i]!, near };
}

const LOADS = 8;

/** Fetches plates, the most wanted first, and lets go of those that have not been seen for longest. */
export class Store {
  readonly plates = new Map<string, Plate>();
  /** How many bytes have come over the line. */
  bytes = 0;
  private busy = 0;
  private wanted: string[] = [];
  private free: number[];
  private freeRich: number[];
  private readonly from: string;

  constructor(from: string, layers: number, rich: number) {
    this.from = from;
    this.free = Array.from({ length: layers }, (_, i) => layers - 1 - i);
    this.freeRich = Array.from({ length: rich }, (_, i) => rich - 1 - i);
  }

  here(key: string): Plate | undefined {
    const p = this.plates.get(key);
    return p?.state === 'here' ? p : undefined;
  }

  /** Say anew what is wanted, the most important first. What is no longer wanted is not fetched. */
  want(keys: readonly string[]) {
    this.wanted = keys.filter((k) => !this.plates.has(k));
    this.fetchMore();
  }

  get waiting(): number {
    return this.busy + this.wanted.length;
  }

  private fetchMore() {
    while (this.busy < LOADS && this.wanted.length) {
      const key = this.wanted.shift()!;
      if (this.plates.has(key)) continue;
      const rich = key.includes('@');
      const p: Plate = { key, state: 'asked', rich, layer: -1, other: -1, used: performance.now(), shown: 0 };
      this.plates.set(key, p);
      this.busy++;
      this.read(key)
        .then((pictures) => {
          p.pictures = pictures;
          p.state = 'read';
        })
        .catch((e) => {
          console.error(`${key}: ${(e as Error).message}`);
          // it is asked for again after a while
          setTimeout(() => this.plates.delete(key), 3000);
        })
        .finally(() => {
          this.busy--;
          this.fetchMore();
        });
    }
  }

  private async read(key: string): Promise<Pictures> {
    const answer = await fetch(`${this.from}/${key}.plate`);
    if (!answer.ok) throw new Error(String(answer.status));
    const file = await answer.arrayBuffer();
    this.bytes += file.byteLength;
    const many = new DataView(file).getUint32(0, true);
    const sizes = [...new Uint32Array(file.slice(4, 4 + many * 4))];
    let at = 4 + many * 4;
    return Promise.all(
      sizes.map((n) => {
        const blob = new Blob([file.slice(at, at + n)], { type: 'image/webp' });
        at += n;
        return createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      }),
    );
  }

  /** Plates that are read and wait for a place on the graphics chip. `now` is the time of this picture. */
  *settle(most: number, now: number): Generator<Plate> {
    let done = 0;
    for (const p of this.plates.values()) {
      if (p.state !== 'read') continue;
      if (done++ >= most) return;
      const layer = this.place(this.free, now, (o) => o.layer);
      const other = p.rich ? this.place(this.freeRich, now, (o) => o.other, true) : 0;
      if (layer < 0 || other < 0) {
        if (layer >= 0) this.free.push(layer);
        continue;
      }
      Object.assign(p, { layer, other: p.rich ? other : -1, state: 'here', used: now });
      yield p;
      for (const b of p.pictures!) b.close();
      delete p.pictures;
    }
  }

  private place(free: number[], now: number, of: (p: Plate) => number, rich = false): number {
    if (!free.length) {
      let oldest: Plate | undefined;
      for (const p of this.plates.values())
        if (p.state === 'here' && of(p) >= 0 && (!rich || p.rich) && p.used < (oldest?.used ?? now - 200))
          oldest = p;
      if (!oldest) return -1;
      this.free.push(oldest.layer);
      if (oldest.rich) this.freeRich.push(oldest.other);
      this.plates.delete(oldest.key);
    }
    return free.pop() ?? -1;
  }
}

/** Where a square lies on the page: its west and north edge, its width and its height, in metres. */
export function boxOf(place: Place, slant: number, level: number, x: number, y: number) {
  const [west, north] = corner(place, level, x, y);
  const s = side(place, level);
  return [west, north * slant, s, s * slant] as const;
}

export const BYTES = FULL[0] * FULL[1] * 4;
