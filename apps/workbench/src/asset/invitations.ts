import { type Ago, type Node, presenceOf, type State, type Tempo } from '@hkp/engine';
import { make, say } from '../make.ts';

interface Shown {
  readonly held: Node;
  readonly ago: Ago;
  readonly pace: Tempo;
  /** How tall it is on the screen, in pixels. */
  readonly px: number;
  /** What can be done with it, once its drawing has come. */
  readonly hint: string | undefined;
  /** Its drawing was asked for more than once and has not come. */
  readonly lost: boolean;
}

/** A state along scale has been reached when the thing is this much taller than the state asks for. */
const PAST = 1.15;
/** Of a thing with very many parts, so many are named. */
const NAMED = 2;
const LOST = 'The drawing could not be fetched. Load the page again.';

/** What the reader can do from here: go further in, to a part or to a closer look, and take hold of the thing. */
export class Invitations {
  readonly element: HTMLElement;
  readonly #further = make('p', { class: 'further' });
  readonly #hint = make('p', { class: 'hint' });
  readonly #goTo: (path: string, px?: number) => void;
  /** What the way in was last made for. */
  #within = '';
  /** How wide it was when it was last measured, and how tall it has been since it became so. */
  #wide = 0;
  #tall = 0;

  constructor(goTo: (path: string, px?: number) => void) {
    this.#goTo = goTo;
    this.element = make('div', { class: 'invitations' }, this.#further, this.#hint);
  }

  /**
   * The room to keep for it, in pixels, on a page so wide. It is as much as it has needed until now, so that nothing moves
   * when a part comes that can be gone to, and goes again.
   */
  tallest(width: number): number {
    if (width !== this.#wide) this.#tall = 0;
    this.#wide = width;
    this.#tall = Math.max(this.#tall, this.element.offsetHeight);
    return this.#tall;
  }

  show(shown: Shown): void {
    say(this.#hint, shown.lost ? LOST : (shown.hint ?? ''));
    this.#lead(shown);
    this.element.hidden = !this.#hint.firstChild && !this.#further.firstChild;
  }

  /** What there is further in. */
  #lead({ held, ago, pace, px }: Shown): void {
    // of parts that are alike one is enough, and what is not there at this moment cannot be gone to
    const parts = new Map<string, Node>();
    for (const part of held.parts) {
      const { id, place } = part.facts;
      if (!parts.has(id) && presenceOf(place.life, ago, pace) > 0.5) parts.set(id, part);
    }
    const states = [...((held.facts.changes?.scale ?? []) as readonly State[])].sort((a, b) => a.at - b.at);
    const closer = parts.size === 0 ? states.find((state) => state.at > px) : undefined;
    const within = `${held.path}:${[...parts.keys()].join()}:${closer?.id ?? ''}`;
    if (within === this.#within) return;
    this.#within = within;
    const ways = [...parts.values()]
      .slice(0, NAMED)
      .map((part) => this.#way(part.facts.name, () => this.#goTo(part.path)));
    if (closer) ways.push(this.#way('a closer look', () => this.#goTo(held.path, closer.at * PAST)));
    this.#further.replaceChildren(
      ...(ways.length > 0 ? [make('i', {}, 'Further in'), make('span', {}, ...ways)] : []),
    );
  }

  #way(name: string, go: () => void): HTMLButtonElement {
    return make('button', { class: 'reach', type: 'button', on: { click: go } }, name);
  }
}
