import { type Ago, type AnyFacts, AXES, type Axis, type From, type State, stateOf } from '@hkp/engine';
import { make, say } from '../make.ts';
import { sayAbsence, sayLife } from '../words/life.ts';
import { sayFrom } from '../words/sources.ts';

/** What is said of a thing at one moment, and who says so. */
export interface Said {
  /** The state it speaks of, for telling one from the next. */
  readonly id: string;
  readonly words: string;
  readonly from: From;
}

/** Where a thing has been put along each of the three axes. */
export type Standing = Readonly<Record<Axis, number>>;

const statesOf = (facts: AnyFacts, axis: Axis): readonly State[] => facts.changes?.[axis] ?? [];

/** Everything that could be said of a thing, for leaving enough room for the longest of it. */
export const allSaid = (facts: AnyFacts): readonly string[] => [
  sayLife(facts.place.life),
  ...AXES.flatMap((axis) => statesOf(facts, axis).map((state) => state.say)),
];

/**
 * The sentence for where a thing stands. A thing can change along more than one axis, and then it speaks of the one that
 * has brought it something new last: turn the dial and the sentence is about that, move time and it is about time.
 */
export class Teller {
  #facts: AnyFacts | undefined;
  #reached: Partial<Record<Axis, string | undefined>> = {};
  #axis: Axis | undefined;

  tell(facts: AnyFacts, at: Standing): Said {
    const absence = sayAbsence(facts, at.time);
    if (absence) return { id: 'absent', words: absence, from: facts.place.source };
    const reached = Object.fromEntries(AXES.map((axis) => [axis, stateOf(facts, axis, at[axis])?.id]));
    if (facts !== this.#facts) {
      this.#facts = facts;
      this.#axis = (['time', 'complexity', 'scale'] as const).find(
        (axis) => statesOf(facts, axis).length > 0,
      );
    } else this.#axis = AXES.find((axis) => reached[axis] !== this.#reached[axis]) ?? this.#axis;
    this.#reached = reached;
    const state = this.#axis && stateOf(facts, this.#axis, at[this.#axis]);
    if (state) return { id: `${this.#axis}:${state.id}`, words: state.say, from: state.source };
    return { id: 'life', words: sayLife(facts.place.life), from: facts.place.source };
  }
}

/** So many lines are kept free for the sentence, at the most. */
const MOST = 3;
/** Taller than this, in pixels, who says so has gone on to a second line. */
const ONE = 30;

/** The sentence under the picture, and in one line who says so. That line opens the notes, which say it in full. */
export class Caption {
  readonly element: HTMLElement;
  readonly from: HTMLButtonElement;
  readonly #say = make('p', { class: 'say', id: 'caption' });
  #said: Said | undefined;

  constructor(open: () => void) {
    this.from = make('button', {
      class: 'from reach',
      type: 'button',
      'aria-expanded': 'false',
      on: { click: open },
    });
    this.element = make('div', { class: 'caption' }, this.#say, make('p', {}, this.from));
  }

  get said(): Said | undefined {
    return this.#said;
  }

  /** Says whether it is another sentence than before. */
  show(said: Said): boolean {
    if (said.id === this.#said?.id && said.words === this.#said.words) return false;
    this.#said = said;
    say(this.#say, said.words);
    this.fit();
    return true;
  }

  /** Say who says so in the fullest way that has room on one line. */
  fit(): void {
    if (!this.#said) return;
    const { full, short } = sayFrom(this.#said.from);
    for (const words of [full, short, full]) {
      say(this.from, words);
      if (this.from.offsetHeight < ONE) return;
    }
  }

  /** How tall the longest of these sentences would be, in pixels, but never more than a few lines. */
  tallest(sentences: readonly string[]): number {
    const probe = make('p', { class: 'say probe', 'aria-hidden': 'true' });
    this.element.append(probe);
    const tallOf = (words: string): number => {
      probe.textContent = words;
      return probe.offsetHeight;
    };
    const tall = Math.min(Math.max(...sentences.map(tallOf)), tallOf('A') * MOST);
    probe.remove();
    return tall;
  }
}

/** The moment of a thing along the axis of time is an age, and the rest are as the page has them. */
export const standing = (ago: Ago, px: number, dial: number): Standing => ({
  time: ago,
  scale: px,
  complexity: dial,
});
