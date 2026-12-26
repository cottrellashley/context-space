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

const ofLife = (facts: AnyFacts): Said => ({
  id: 'life',
  words: sayLife(facts.place.life),
  from: facts.place.source,
});
const ofState = (axis: Axis, { id, say, source }: State): Said => ({
  id: `${axis}:${id}`,
  words: say,
  from: source,
});

/** Everything that could be said of a thing, for leaving enough room for the longest of it. */
export const allSaid = (facts: AnyFacts): readonly Said[] => [
  ofLife(facts),
  ...AXES.flatMap((axis) => statesOf(facts, axis).map((state) => ofState(axis, state))),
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
    return this.#axis && state ? ofState(this.#axis, state) : ofLife(facts);
  }
}

/** So many lines are kept free for the sentence, at the most. */
const MOST = 3;
/** Taller than this, in pixels, who says so has gone on to a second line. */
const ONE = 30;

/** Say who says so in the fullest way that has room on one line. */
function fit(line: HTMLElement, from: From): void {
  const { full, short } = sayFrom(from);
  for (const words of [full, short, full]) {
    say(line, words);
    if (line.offsetHeight < ONE) return;
  }
}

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

  /** The line has another width. */
  fit(): void {
    if (this.#said) fit(this.from, this.#said.from);
  }

  /** How tall the tallest of these would be, in pixels. A sentence that is too long for its room is not counted in full. */
  tallest(all: readonly Said[]): number {
    const sentence = make('p', { class: 'say' }, 'A');
    const line = make('p', { class: 'from' });
    const probe = make('div', { class: 'caption probe', 'aria-hidden': 'true' }, sentence, line);
    this.element.after(probe);
    const most = sentence.offsetHeight * MOST;
    const tallOf = ({ words, from }: Said): number => {
      say(sentence, words);
      fit(line, from);
      return probe.offsetHeight - Math.max(sentence.offsetHeight - most, 0);
    };
    const tall = Math.max(...all.map(tallOf));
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
