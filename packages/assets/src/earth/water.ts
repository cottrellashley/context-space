import { Cut, type Detail, ease, type Globe, type Pen, partLog } from '@hkp/engine';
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
  readonly #cut: Cut;
  readonly #globe: Globe;

  constructor(globe: Globe) {
    this.#globe = globe;
    this.#cut = new Cut(globe);
  }

  draw(pen: Pen, lakes: Detail, ago: number, sea: string): void {
    if (ago > 4e6) return;
    const cut = this.#cut.clear();
    const radius = pen.px * this.#globe.size;
    const level = lakes.at(0.8 / radius);
    const origin = lakes.originOf(level);
    for (let i = 0; i < level.count; i++) {
      const north = level.caps[i * 4 + 2]! > 0.62;
      const late = 1 + 0.4 * chance(origin[i]!);
      const much = north
        ? 1 - ease(ago, 7e3 * late, 1.2e4 * late)
        : 1 - ease(ago, 1.6e6 * late, 2.8e6 * late);
      cut.add(level, this.#globe.eye, i, i + 1, much);
    }
    // a shore of its own is for a globe that is large enough, because round a lake of three pixels it would be nothing but ink
    const line = 0.75 * coastline(pen.px) * partLog(pen.px, 420, 900);
    if (line > 0) cut.each((part) => pen.fill(part), line / 2, 0.4 * line);
    cut.each((part) => pen.fill(part, sea), -line / 2);
  }
}
