import { Cut, ease, type Globe, type Pen, Rings, type Trace } from '@hkp/engine';
import { around } from '../_shared/around.ts';
import type { Colours } from './colours.ts';
import type { Seas } from './data.ts';

/** How wide the glowing edge of the lava is while it runs, as an angle. */
const EDGE = 0.022;

/** The dark plains. The lava that made them came up here and there, spread, and stopped at the high ground. */
export class Plains {
  readonly #globe: Globe;
  readonly #cut: Cut;
  readonly #run: Cut;
  readonly #edge = new Rings();
  readonly #floor = new Rings();

  constructor(globe: Globe) {
    this.#globe = globe;
    this.#cut = new Cut(globe);
    this.#run = new Cut(globe);
  }

  /** `filled` is how much of the lava has come, from 0 to 1. */
  draw(pen: Pen, seas: Seas, filled: number, colours: Colours): void {
    if (filled <= 0) return;
    const globe = this.#globe;
    const rings = seas.detail.at(0.5 / (pen.px * globe.size));
    const cut = this.#cut.clear().add(rings);
    if (cut.empty) return;
    if (filled >= 1) {
      cut.whole((all) => pen.fill(all, colours.sea));
      return;
    }
    this.#spread(seas, filled);
    const { board, line } = pen.inks;
    pen.within(cut.path, () => {
      const put = (some: Rings, ink: string, out = 0): void => {
        if (some.count > 0)
          this.#run
            .clear()
            .add(some)
            .each((part: Trace) => pen.fill(part, ink), out);
      };
      put(this.#edge, line.ochre, 0.7 / pen.px);
      put(this.#edge, board ? colours.hot : colours.hot);
      put(this.#floor, colours.sea);
    });
  }

  /** Bring every flow to where it has got to: its glowing edge, and what has gone dark behind that. */
  #spread(seas: Seas, filled: number): void {
    this.#edge.clear();
    this.#floor.clear();
    for (const { middle, reach, from, to } of seas.wells) {
      const u = ease(filled, from, to);
      if (u <= 0) continue;
      // it is uneven, so it goes a little further than it has to for all of it to be reached
      const far = reach * u * 1.22;
      around(this.#edge, middle, far, 0.2, 56);
      // the edge goes dark as well when the lava stops
      const dark = far - EDGE * Math.min(1, 6 * u) * (1 - ease(u, 0.86, 1));
      if (dark > 0.004) around(this.#floor, middle, dark, 0.2, 56);
    }
  }
}
