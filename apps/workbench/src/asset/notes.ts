import { sources } from '@hkp/assets';
import type { AnyFacts, From } from '@hkp/engine';
import { make, mark } from '../make.ts';
import { eachOf } from '../words/sources.ts';
import type { Said } from './caption.ts';

/** Two fine lines that cross. */
const cross = (): SVGSVGElement =>
  mark(
    'svg',
    { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
    mark('path', { d: 'M6 6l12 12M18 6L6 18', class: 'line' }),
  );

/**
 * Where everything on the page comes from, in full: each source with its link, and each guess with why it is drawn so. It
 * is out of the way until it is asked for, and then it lies over the foot of the picture. At the end of it is the way to
 * the maker's sheet, for whoever has no keys.
 */
export class Notes {
  readonly element: HTMLElement;
  readonly #body = make('div', { class: 'body' });
  readonly #onClose: () => void;

  constructor({ onClose, onMaker }: { onClose: () => void; onMaker: () => void }) {
    this.#onClose = onClose;
    const toMaker = (): void => {
      this.close();
      onMaker();
    };
    this.element = make(
      'section',
      { class: 'notes', 'aria-label': 'Where this comes from', hidden: true, 'data-own': true },
      make(
        'button',
        { class: 'glyph close', type: 'button', 'aria-label': 'Close', on: { click: () => this.close() } },
        cross(),
      ),
      make('h2', {}, 'Where this comes from'),
      this.#body,
      make(
        'p',
        { class: 'aside' },
        make('button', { class: 'reach', type: 'button', on: { click: toMaker } }, 'For the maker'),
      ),
    );
  }

  get open(): boolean {
    return !this.element.hidden;
  }

  /** Put in it what stands behind one sentence, and behind the size and the age of the thing. */
  show(facts: AnyFacts, said: Said): void {
    const own = said.from !== facts.place.source;
    this.#body.replaceChildren(
      make('p', { class: 'say' }, said.words),
      list(said.from),
      ...(own ? [make('h3', {}, 'Its size and its age'), list(facts.place.source)] : []),
    );
  }

  /** Lay it out, and go to it. */
  lay(): void {
    this.element.hidden = false;
    this.element.scrollTop = 0;
    this.element.querySelector<HTMLElement>('.close')!.focus({ preventScroll: true });
  }

  close(): void {
    if (!this.open) return;
    this.element.hidden = true;
    this.#onClose();
  }
}

function list(from: From): HTMLUListElement {
  return make(
    'ul',
    {},
    ...eachOf(from).map((one) => {
      if (typeof one !== 'string') return make('li', {}, make('i', {}, 'A guess.'), ` ${one.guess}`);
      const source = sources[one];
      if (!source) return make('li', {}, `${one} is not in the list of sources.`);
      const { title, by, year, url, licence } = source;
      const name = make('cite', {}, title);
      return make(
        'li',
        {},
        url ? make('a', { href: url, target: '_blank', rel: 'noopener' }, name) : name,
        make('br'),
        `${by}, ${year}.`,
        licence && ` ${licence}.`,
      );
    }),
  );
}
