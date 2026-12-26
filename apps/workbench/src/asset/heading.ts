import { type Ago, metresOf, type Node } from '@hkp/engine';
import { make, say } from '../make.ts';
import { heading } from '../words/names.ts';
import { saySize } from '../words/size.ts';

/**
 * What the camera has hold of, with its true size, and the way back out: the library, and everything that this is part of.
 * The largest comes first, and each can be gone back to.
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

  show(held: Node, ago: Ago): void {
    const metres = metresOf(held.facts, ago);
    say(this.#size, metres === null ? 'no size' : saySize(metres));
    if (held === this.#held) return;
    this.#held = held;
    const wholes = held.line
      .slice(0, -1)
      .map((whole) =>
        make(
          'button',
          { class: 'reach', type: 'button', on: { click: () => this.#goTo(whole.path) } },
          heading(whole.facts.name),
        ),
      );
    this.#way.replaceChildren(this.#out, ...wholes);
    this.#name.textContent = heading(held.facts.name);
    this.#gloss.textContent = held.facts.say;
  }
}
