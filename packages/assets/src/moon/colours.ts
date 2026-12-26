import { type Inks, mixInk } from '@hkp/engine';

/** The flat colours of the Moon. */
export interface Colours {
  /** The bright ground, which is the first crust. */
  readonly high: string;
  /** The dark plains. */
  readonly sea: string;
  /** The dust that young craters have thrown over both. It is bare paper, and on the blackboard it is chalk. */
  readonly ray: string;
  readonly hot: string;
}

const made = new WeakMap<Inks, Colours>();

export function coloursOf(inks: Inks): Colours {
  let colours = made.get(inks);
  if (!colours) {
    const { board, paper, tone, line } = inks;
    colours = {
      high: board ? mixInk(paper, line.ink, 0.42) : mixInk(mixInk(paper, tone.matter, 0.8), tone.ochre, 0.13),
      sea: board
        ? mixInk(mixInk(paper, line.ink, 0.17), tone.sea, 0.35)
        : mixInk(mixInk(tone.matter, tone.sea, 0.22), line.ink, 0.2),
      ray: board ? mixInk(paper, line.ink, 0.74) : paper,
      hot: board
        ? mixInk(mixInk(tone.warm, line.ochre, 0.3), line.mark, 0.12)
        : mixInk(mixInk(tone.warm, tone.ochre, 0.35), line.mark, 0.13),
    };
    made.set(inks, colours);
  }
  return colours;
}
