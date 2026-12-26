import { type Ago, metresOf, type Node } from '@hkp/engine';
import { make, say } from '../make.ts';
import { heading } from '../words/names.ts';
import { saySize } from '../words/size.ts';

/** What the reader has come to, for the head of the page. */
interface Come {
  readonly held: Node;
  readonly ago: Ago;
  /** They are closer to it than all of it has room for. */
  readonly close: boolean;
}

/**
 * What the camera has hold of, with its true size, and the way back out: the library, everything that this is part of, and
 * all of the thing itself for a reader who is too close to see that. The largest comes first, and each can be gone back to.
 */
export class Heading {
  readonly element: HTMLElement;
  readonly #way = make('nav', { class: 'way', 'aria-label': 'The way back out' });
  readonly #name = make('h1');
  readonly #size = make('p', { class: 'size' });
  readonly #gloss = make('p', { class: 'gloss' });
  readonly #out: HTMLAnchorElement;
  readonly #goTo: (path: string) => void;
  #held: Node | undefined;
  #close = false;

  constructor({ leave, goTo }: { leave: () => void; goTo: (path: string) => void }) {
    this.#goTo = goTo;
    this.#out = make(
      'a',
      {
        class: 'reach',
        href: '#library',
        on: {
          click: (event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault();
            leave();
          },
        },
      },
      'The library',
    );
    this.element = make(
      'header',
      { class: 'head' },
      this.#way,
      make('div', { class: 'named' }, this.#name, this.#size),
      this.#gloss,
    );
  }

  show({ held, ago, close }: Come): void {
    const metres = metresOf(held.facts, ago);
    say(this.#size, metres === null ? 'no size' : saySize(metres));
    if (held === this.#held && close === this.#close) return;
    this.#held = held;
    this.#close = close;
    const wholes = held.line.slice(0, -1).map((whole) => this.#step(heading(whole.facts.name), whole));
    this.#way.replaceChildren(this.#out, ...wholes, ...(close ? [this.#step('All of it', held)] : []));
    this.#name.textContent = heading(held.facts.name);
    this.#gloss.textContent = held.facts.say;
  }

  #step(name: string, to: Node): HTMLButtonElement {
    return make('button', { class: 'reach', type: 'button', on: { click: () => this.#goTo(to.path) } }, name);
  }
}
