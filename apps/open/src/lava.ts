/**
 * The skin of the lava round the reader, worked out as it goes. Each square of the grid holds how thick its crust is.
 *
 * Heat leaves through the crust, so it freezes from below and slows down as it thickens. That is Stefan's law. The lava
 * under it turns over, tears the crust where it rises and piles it up where it sinks. Nobody draws the plates or the
 * cracks: they come out of these two rules.
 */
export const GRID = 144;
/** Metres along the side of one square. */
export const CELL = 3.2;
const MELT = 1450;
const AIR = 600;
/** Square metres a second: conductivity times the drop in heat, over density and the heat of freezing. */
const FREEZE = (2.2 * (MELT - AIR)) / (2750 * 4e5);
const SIGMA = 5.67e-8;

/** How hot the top is over a crust this thick: as much heat comes up through it as shines away. */
export function top(thick: number): number {
  let [low, high] = [AIR, MELT];
  for (let i = 0; i < 24; i++) {
    const t = (low + high) / 2;
    if ((2.2 * (MELT - t)) / Math.max(thick, 1e-4) > 0.9 * SIGMA * (t ** 4 - AIR ** 4)) low = t;
    else high = t;
  }
  return (low + high) / 2;
}
const THICK = 0.5;
const GLOW = Float32Array.from({ length: 257 }, (_, i) =>
  Math.max(0, Math.min(1, (top((i / 256) ** 2 * THICK) - 780) / 560)),
);

export class Lava {
  thick = new Float32Array(GRID * GRID).fill(0.06);
  #next = new Float32Array(GRID * GRID);
  /** Heat left by things that fell, on rock as well as on lava, and what they scorched. */
  readonly struck = new Float32Array(GRID * GRID);
  readonly scorched = new Float32Array(GRID * GRID);
  readonly picture = new Uint8Array(GRID * GRID * 4);
  #sec = 0;
  constructor() {
    for (let i = 0; i < GRID * GRID; i++)
      this.thick[i] = 0.03 + 0.05 * Math.abs(Math.sin(i * 0.37) * Math.cos((i / GRID) * 0.5));
  }

  /** `sec` seconds pass, and in the crust `hurry` times as many. `stir` is how strongly the lava turns over. */
  step(sec: number, hurry: number, stir: number): void {
    const dt = Math.min(sec, 0.05);
    this.#sec += dt;
    const s = this.#sec * 0.02;
    const n = GRID;
    const { thick } = this;
    const next = this.#next;
    const k = (Math.PI * 2) / n;
    // three slow rolls that lean on one another. How fast lava moves, and how much of it comes up
    const ax = new Float32Array(n);
    const ay = new Float32Array(n);
    const bx = new Float32Array(n);
    const by = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      ax[i] = Math.sin(i * k * 2 + s);
      ay[i] = Math.cos(i * k * 3 - s * 1.3);
      bx[i] = Math.sin(i * k * 5 + 1.7 - s * 0.8);
      by[i] = Math.cos(i * k * 4 + 0.6 + s);
    }
    const v = 0.55 * stir;
    const cool = Math.exp(-dt / 5);
    const fade = Math.exp(-dt / 70);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const q = j * n + i;
        const bend = 0.8 * by[j]!;
        const u = v * (ax[i]! + bend * bx[(i + j) % n]!);
        const w = v * (ay[j]! + 0.8 * bx[i]! * by[(j + i) % n]!);
        // where the crust that is here now has come from
        const x = i - (u * dt) / CELL;
        const y = j - (w * dt) / CELL;
        const [xi, yi] = [Math.floor(x), Math.floor(y)];
        const [fx, fy] = [x - xi, y - yi];
        const [x0, x1] = [(xi + n) % n, (xi + 1 + n) % n];
        const [y0, y1] = [((yi + n) % n) * n, ((yi + 1 + n) % n) * n];
        const h =
          (thick[y0 + x0]! * (1 - fx) + thick[y0 + x1]! * fx) * (1 - fy) +
          (thick[y1 + x0]! * (1 - fx) + thick[y1 + x1]! * fx) * fy;
        const spread = v * (2 * k * Math.cos(i * k * 2 + s) - 3 * k * Math.sin(j * k * 3 - s * 1.3)) * 9;
        const grown = h + (dt * hurry * FREEZE) / Math.max(h, 0.004) - h * spread * dt * 0.42;
        next[q] = grown < 0.004 ? 0.004 : Math.min(grown, THICK);
        this.struck[q]! *= cool;
        this.scorched[q]! *= fade;
        const p = q * 4;
        this.picture[p] = 255 * GLOW[(Math.sqrt(next[q]! / THICK) * 256) | 0]!;
        this.picture[p + 1] = 255 * Math.min(1, this.struck[q]!);
        this.picture[p + 2] = 255 * Math.min(1, this.scorched[q]!);
      }
    }
    this.#next = thick;
    this.thick = next;
  }

  /** Something falls here. Metres from the middle of the grid, and how far it breaks the crust. */
  strike(f: number, r: number, wide: number): void {
    const [x, y] = [f / CELL + GRID / 2, r / CELL + GRID / 2];
    const w = Math.ceil((wide * 2) / CELL);
    for (let j = Math.max(0, Math.floor(y - w)); j <= Math.min(GRID - 1, y + w); j++)
      for (let i = Math.max(0, Math.floor(x - w)); i <= Math.min(GRID - 1, x + w); i++) {
        const d = (Math.hypot(i - x, j - y) * CELL) / wide;
        const q = j * GRID + i;
        this.thick[q]! *= 1 - 0.95 * Math.exp(-(d ** 4));
        this.struck[q] = Math.max(this.struck[q]!, 1.25 * Math.exp(-((d * 1.3) ** 3)));
        this.scorched[q] = Math.max(this.scorched[q]!, Math.exp(-((d * 0.75) ** 4)));
      }
  }
}
