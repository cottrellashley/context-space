import { type Inks, mixInk } from '@hkp/engine';

/** The flat colours of the ground and of what lies on it. */
export interface Colours {
  readonly sea: string;
  /** Bare rock, before there was oxygen in the air and after. */
  readonly rock: string;
  readonly rust: string;
  readonly green: string;
  /** Deserts. */
  readonly dry: string;
  /** Ice is bare paper. On the blackboard, where paper is dark, it is the side of the chalk. */
  readonly ice: string;
  /** Molten rock, and the crust that forms on it. */
  readonly hot: string;
  readonly crust: string;
  /** The air before there was oxygen in it, and after. */
  readonly haze: string;
  readonly sky: string;
}

const made = new WeakMap<Inks, Colours>();

export function coloursOf(inks: Inks): Colours {
  let colours = made.get(inks);
  if (!colours) {
    const { board, paper, tone, line } = inks;
    colours = {
      sea: tone.sea,
      rock: board
        ? mixInk(mixInk(tone.matter, tone.ochre, 0.3), line.ink, 0.12)
        : mixInk(tone.matter, tone.ochre, 0.42),
      rust: board ? mixInk(tone.ochre, line.ochre, 0.2) : mixInk(tone.ochre, line.ochre, 0.1),
      green: board ? tone.life : mixInk(tone.life, paper, 0.1),
      dry: board ? mixInk(tone.ochre, tone.warm, 0.55) : mixInk(paper, tone.ochre, 0.62),
      ice: board ? mixInk(paper, line.ink, 0.62) : paper,
      hot: board
        ? mixInk(mixInk(tone.warm, line.ochre, 0.3), line.mark, 0.12)
        : mixInk(mixInk(tone.warm, tone.ochre, 0.35), line.mark, 0.13),
      crust: board ? mixInk(tone.matter, paper, 0.35) : mixInk(tone.matter, line.ink, 0.1),
      haze: board ? mixInk(paper, line.ochre, 0.4) : mixInk(tone.ochre, paper, 0.3),
      sky: board ? mixInk(paper, line.accent, 0.4) : mixInk(tone.sea, line.accent, 0.18),
    };
    made.set(inks, colours);
  }
  return colours;
}
