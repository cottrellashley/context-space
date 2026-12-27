import type { Globe, Vec3 } from '@hkp/contract';
import { onGlobe, upAt } from '@hkp/contract';
import { type Loaded, type Look, type Outline, whereAt } from '@hkp/data';

const PAPER = '#fbf8f1';

/** The Earth as seen from straight above a place, in fine ink. */
export class Plate {
  readonly #canvas: HTMLCanvasElement;
  readonly #ink: CanvasRenderingContext2D;
  readonly #fine = new Set<string>();
  readonly #outlines = new Map<string, readonly Float64Array[]>();

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    this.#ink = canvas.getContext('2d')!;
  }
  get size(): readonly [number, number] {
    return [this.#canvas.clientWidth, this.#canvas.clientHeight];
  }
  /** Metres for each pixel. The width of a view fits the shorter side. */
  metre(across: number): number {
    return across / Math.min(...this.size);
  }
  /** A fine outline does for a rough one as well. */
  knows(area: string, how: 'rough' | 'fine'): boolean {
    return this.#fine.has(area) || (how === 'rough' && this.#outlines.has(area));
  }
  learn(area: string, how: 'rough' | 'fine', outline: Outline, { radii }: Globe): void {
    if (how === 'fine') this.#fine.add(area);
    const rings = outline.map((ring) => {
      const out = new Float64Array((ring.length / 2) * 3);
      for (let i = 0; i < ring.length; i += 2)
        out.set(onGlobe(upAt(ring[i]!, ring[i + 1]!), radii!, 0), (i / 2) * 3);
      return out;
    });
    this.#outlines.set(area, rings);
  }

  draw(
    view: Look,
    lon: number,
    lat: number,
    ground: readonly string[],
    tiles: readonly Loaded[],
    chosen: (t: Loaded) => boolean,
  ): void {
    const [w, h] = this.size;
    const c = this.#ink;
    const sharp = devicePixelRatio;
    this.#canvas.width = w * sharp;
    this.#canvas.height = h * sharp;
    c.setTransform(sharp, 0, 0, sharp, w * sharp * 0.5, h * sharp * 0.5);
    c.lineJoin = 'round';
    const per = 1 / this.metre(view.across);
    const [a, b] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180];
    const up: Vec3 = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
    const east: Vec3 = [-Math.sin(a), Math.cos(a), 0];
    const north: Vec3 = [-Math.sin(b) * Math.cos(a), -Math.sin(b) * Math.sin(a), Math.cos(b)];
    /** Where a point is on the paper, and whether it is on this side of the Earth. */
    const lay = (x: number, y: number, z: number): readonly [number, number, boolean] => {
      const [dx, dy, dz] = [x - view.at[0], y - view.at[1], z - view.at[2]];
      return [
        (dx * east[0] + dy * east[1]) * per,
        -(dx * north[0] + dy * north[1] + dz * north[2]) * per,
        x * up[0] + y * up[1] + z * up[2] > 0,
      ];
    };
    const trace = (rings: readonly Float64Array[]): void => {
      c.beginPath();
      for (const r of rings) {
        let down = false;
        for (let i = 0; i < r.length; i += 3) {
          const [x, y, here] = lay(r[i]!, r[i + 1]!, r[i + 2]!);
          if (here) c[down ? 'lineTo' : 'moveTo'](x, y);
          down = here;
        }
      }
    };

    // the edge of the world, when it is in the picture
    const rim = 6_371_000 * per;
    if (rim < Math.hypot(w, h)) {
      c.beginPath();
      c.arc(0, 0, rim, 0, 7);
      c.strokeStyle = '#1d1b18';
      c.lineWidth = 0.8;
      c.stroke();
    }

    const there = (t: Loaded, i: number): boolean => {
      const [from, to] = [t.columns.since[i]! + t.head.epoch, t.columns.until[i]! + t.head.epoch];
      return (
        t.columns.widestOf[i]! >= view.across &&
        from - view.stretch <= view.year &&
        to + view.stretch > view.year
      );
    };
    const held = (t: Loaded, i: number): boolean => {
      const from = t.columns.since[i]! + t.head.epoch;
      return from <= view.year && t.columns.until[i]! + t.head.epoch > view.year;
    };

    // the areas of the chosen set, the darker the more they have
    let most = 0;
    const filled = new Map<string, number>();
    const seen = new Set<string>();
    for (const t of tiles) {
      if (!t.columns.area) continue;
      const areas = this.areasOf(t);
      for (let i = 0; i < t.head.count; i++) {
        const area = areas[t.columns.area[i]! - 1];
        if (!area || !this.#outlines.has(area)) continue;
        if (t.columns.widestOf[i]! >= view.across) seen.add(area);
        const v = t.columns.value?.[i];
        if (v === undefined || !chosen(t) || !held(t, i) || t.columns.radius![i]! > view.across * 3) continue;
        filled.set(area, (filled.get(area) ?? 0) + v);
      }
    }
    for (const v of filled.values()) most = Math.max(most, v);
    for (const area of ground) {
      if (!this.#outlines.has(area)) continue;
      trace(this.#outlines.get(area)!);
      c.strokeStyle = '#1d1b18';
      c.lineWidth = 0.8;
      c.stroke();
    }
    // what lies inside a country was drawn more closely than the country, so it covers it
    const close = [...seen].filter((area) => !area.startsWith('countries/'));
    for (const area of close) {
      trace(this.#outlines.get(area)!);
      c.fillStyle = c.strokeStyle = PAPER;
      c.lineWidth = 3;
      c.fill('evenodd');
      c.stroke();
    }
    for (const [area, v] of filled) {
      trace(this.#outlines.get(area)!);
      c.fillStyle = `rgba(246, 217, 76, ${0.12 + 0.88 * (v / most)})`;
      c.fill('evenodd');
    }
    for (const area of close) {
      trace(this.#outlines.get(area)!);
      c.strokeStyle = '#8d8677';
      c.lineWidth = 0.7;
      c.stroke();
    }

    // things at a point, and the ways of those that move
    for (const t of tiles) {
      const { columns: k, head } = t;
      const mine = chosen(t);
      for (let i = 0; i < head.count; i++) {
        if ((k.radius?.[i] ?? 0) > 0 || k.area?.[i] || !there(t, i)) continue;
        const [m, at] = [head.middle, i * 3];
        const [x, y, here] = lay(k.place[at]! + m[0], k.place[at + 1]! + m[1], k.place[at + 2]! + m[2]);
        if (!here || Math.abs(x) > w || Math.abs(y) > h) continue;
        const now = held(t, i);
        if (k.by) {
          const [x2, y2] = lay(k.by[at]! + m[0], k.by[at + 1]! + m[1], k.by[at + 2]! + m[2]);
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x2, y2);
          c.strokeStyle = 'rgba(29, 27, 24, 0.35)';
          c.lineWidth = 0.7;
          c.stroke();
          if (!now) continue;
          const [x3, y3] = lay(...whereAt(t, i, view.year));
          this.#dot(x3, y3, 3, mine, true);
        } else this.#dot(x, y, 2.4, mine, now || mine);
      }
    }
    // where the view is
    c.beginPath();
    for (const [x, y] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      c.moveTo(x * 5, y * 5);
      c.lineTo(x * 13, y * 13);
    }
    c.strokeStyle = '#1d1b18';
    c.lineWidth = 1.2;
    c.stroke();
  }
  /** Set by whoever fetches the words of the tiles. */
  areasOf: (t: Loaded) => readonly string[] = () => [];

  #dot(x: number, y: number, r: number, chosen: boolean, now: boolean): void {
    const c = this.#ink;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fillStyle = chosen ? '#f6d94c' : now ? '#1d1b18' : PAPER;
    c.fill();
    c.strokeStyle = now ? '#1d1b18' : '#8d8677';
    c.lineWidth = 0.8;
    c.stroke();
  }
}
