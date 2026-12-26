import { Cut, type Detail, ease, type Globe, type Pen, partLog, type Rings } from '@hkp/engine';
import { chance, coastline } from './land.ts';

/** How far out the two lines that follow the coast lie, in pixels. */
const LINES = [
  // the near one comes out first, as the globe grows from the first height to the second
  { far: 8.5, from: 640, to: 1000 },
  { far: 4.2, from: 420, to: 700 },
] as const;

/**
 * Lines that follow the coast on the side of the sea, as map engravers drew them. Each is the land laid a little wider in ink and
 * then wider still less a line's width in the colour of the sea, which is quicker than following every coast with a stroke.
 * `sure` is 1 where the coast is known, and where it is not there are none.
 */
export function drawWaterlines(pen: Pen, shores: readonly Cut[], sea: string, sure: number): void {
  for (const { far, from, to } of LINES) {
    const much = partLog(pen.px, from, to) * sure;
    if (much <= 0) continue;
    const line = 0.55 * much;
    for (const cut of shores) cut.each((part) => pen.fill(part), (far + line / 2) / pen.px);
    for (const cut of shores) cut.each((part) => pen.fill(part, sea), (far - line / 2) / pen.px);
  }
}

/** The lakes of today. Those of the north were dug by the ice, and come out from under it. */
export class Lakes {
  readonly #globe: Globe;
  readonly #all: Cut;
  /** Those that are large enough on the page to have a shore in ink. */
  readonly #large: Cut;
  readonly cuts: readonly Cut[];

  constructor(globe: Globe) {
    this.#globe = globe;
    this.#all = new Cut(globe);
    this.#large = new Cut(globe);
    this.cuts = [this.#all, this.#large];
  }

  /** For each lake, how broad it is in the mean, as an angle. */
  #broad: Float32Array | undefined;

  draw(pen: Pen, lakes: Detail, ago: number, sea: string): void {
    if (ago > 4e6) return;
    this.#broad ??= broadOf(lakes.all);
    const all = this.#all.clear();
    const large = this.#large.clear();
    const { eye, size } = this.#globe;
    const radius = pen.px * size;
    const level = lakes.at(0.5 / radius);
    const origin = lakes.originOf(level);
    for (let i = 0; i < level.count; i++) {
      // a lake of two pixels is a speck, and a hundred of them are dirt
      const wide = level.caps[i * 4 + 3]! * radius;
      const seen = partLog(wide, 2, 4);
      if (seen <= 0) continue;
      const north = level.caps[i * 4 + 2]! > 0.62;
      const late = 1 + 0.4 * chance(origin[i]!);
      const much = north
        ? 1 - ease(ago, 7e3 * late, 1.2e4 * late)
        : 1 - ease(ago, 1.6e6 * late, 2.8e6 * late);
      all.add(level, eye, i, i + 1, much * seen);
      // a long and narrow one would be nothing but its two shores, so it is left as a streak of blue
      const inked = partLog(this.#broad[origin[i]!]! * radius, 2, 3.4);
      if (inked > 0) large.add(level, eye, i, i + 1, much * inked);
    }
    const line = 0.7 * coastline(pen.px);
    large.each((part) => pen.fill(part), line / 2, 0.4 * line);
    all.each((part) => pen.fill(part, sea), -line / 2);
  }
}

/** Twice the area of each ring over its length: for a long lake that is its breadth, and for a round one half of it. */
function broadOf({ points, starts, caps, count }: Rings): Float32Array {
  const broad = new Float32Array(count);
  for (let ring = 0; ring < count; ring++) {
    const [x, y, z] = [caps[ring * 4]!, caps[ring * 4 + 1]!, caps[ring * 4 + 2]!];
    let area = 0;
    let long = 0;
    for (let i = starts[ring]!; i < starts[ring + 1]!; i++) {
      const p = i * 3;
      const q = (i + 1 < starts[ring + 1]! ? i + 1 : starts[ring]!) * 3;
      const [ax, ay, az] = [points[p]!, points[p + 1]!, points[p + 2]!];
      const [bx, by, bz] = [points[q]!, points[q + 1]!, points[q + 2]!];
      area += (x * (ay * bz - az * by) + y * (az * bx - ax * bz) + z * (ax * by - ay * bx)) / 2;
      long += Math.hypot(bx - ax, by - ay, bz - az);
    }
    broad[ring] = (2 * Math.abs(area)) / (long || 1);
  }
  return broad;
}
