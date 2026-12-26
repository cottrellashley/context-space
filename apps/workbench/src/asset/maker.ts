import { sources } from '@hkp/assets';
import { type AnyFacts, curvesOf, faultsOf, type Library, type Value, type Values } from '@hkp/engine';
import { make, say } from '../make.ts';
import { SMALLEST } from './fit.ts';
import type { Stopwatch } from './stopwatch.ts';

/** The heights an asset has to look right at, in pixels. */
const HEIGHTS = [SMALLEST, 80, 300, 1000] as const;

interface Row {
  readonly name: string;
  readonly value: HTMLElement;
}

const known: ReadonlySet<string> = new Set(Object.keys(sources));

const row = (name: string, value: HTMLElement): readonly HTMLElement[] => [make('dt', {}, name), value];

/** A number to four figures and always as wide, so that a column of them can be read while it runs. */
const written = (value: Value | undefined): string => {
  if (value === undefined) return '';
  if (typeof value !== 'number')
    return value.length > 4 ? `${value.length} numbers` : value.map(written).join(' ');
  const size = Math.abs(value);
  return size !== 0 && (size < 1e-3 || size >= 1e5) ? value.toExponential(2) : value.toFixed(3);
};

/**
 * What a maker needs and a reader does not: whether the asset keeps the rules, how quickly it is drawn, what every one of
 * its values is at this moment, and four heights to see it at.
 */
export class Maker {
  readonly element: HTMLElement;
  readonly close = make(
    'button',
    { class: 'reach close', type: 'button', on: { click: () => this.put(false) } },
    'Put away',
  );
  readonly #library: Library;
  readonly #stopwatch: Stopwatch;
  readonly #rules = make('ul', { class: 'rules' });
  readonly #height = make('dd');
  readonly #usual = make('dd');
  readonly #longest = make('dd');
  readonly #rate = make('dd');
  readonly #values = make('dl');
  readonly #heights: readonly HTMLButtonElement[];
  readonly #onPut: (open: boolean) => void;
  #facts: AnyFacts | undefined;
  #rows: readonly Row[] = [];
  #timer = 0;

  constructor(options: {
    library: Library;
    stopwatch: Stopwatch;
    toHeight: (px: number) => void;
    /** The sheet has been laid out, or put away. */
    onPut: (open: boolean) => void;
  }) {
    this.#library = options.library;
    this.#stopwatch = options.stopwatch;
    this.#onPut = options.onPut;
    this.#heights = HEIGHTS.map((px) =>
      make(
        'button',
        { type: 'button', 'aria-label': `${px} pixels`, on: { click: () => options.toHeight(px) } },
        String(px),
      ),
    );
    this.element = make(
      'section',
      { class: 'maker', 'aria-label': 'For the maker', hidden: true, 'data-own': true },
      this.close,
      make('h2', {}, 'For the maker'),
      make('p', { class: 'heights' }, make('i', {}, 'Pixels'), ...this.#heights),
      this.#rules,
      // each number has a line to itself and stands at its end, so that nothing moves when it changes its width
      make(
        'dl',
        {},
        ...row('height', this.#height),
        ...row('to draw it', this.#usual),
        ...row('at the longest', this.#longest),
        ...row('pictures', this.#rate),
      ),
      this.#values,
    );
  }

  get open(): boolean {
    return !this.element.hidden;
  }

  put(open: boolean): void {
    if (open === this.open) return;
    this.element.hidden = !open;
    clearInterval(this.#timer);
    // a time that is another one at every picture cannot be read
    if (open) this.#timer = window.setInterval(() => this.#time(), 400);
    this.#onPut(open);
  }

  show(facts: AnyFacts, values: Values | undefined, px: number): void {
    if (!this.open) return;
    if (facts !== this.#facts) this.#lay(facts);
    for (const { name, value } of this.#rows) say(value, written(values?.[name] as Value | undefined));
    say(this.#height, `${Math.round(px)} pixels`);
    this.#heights.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(Math.abs(px - HEIGHTS[i]!) < 0.5));
    });
  }

  #time(): void {
    const { usual, longest } = this.#stopwatch.spent;
    say(this.#usual, `${usual.toFixed(1)} ms`);
    say(this.#longest, `${longest.toFixed(1)} ms`);
    say(this.#rate, `${this.#stopwatch.aSecond} a second`);
  }

  /** The page is going. */
  end(): void {
    clearInterval(this.#timer);
  }

  #lay(facts: AnyFacts): void {
    this.#facts = facts;
    const faults = faultsOf(facts, this.#library, known);
    this.#rules.replaceChildren(
      ...(faults.length > 0
        ? faults.map((fault) => make('li', { class: 'fault' }, fault.what))
        : [make('li', {}, 'It keeps all the rules.')]),
    );
    this.#rows = curvesOf(facts).map(({ name }) => ({ name, value: make('dd') }));
    const axes = new Map(curvesOf(facts).map(({ name, axis }) => [name, axis]));
    this.#values.replaceChildren(
      ...this.#rows.flatMap(({ name, value }) => [
        make('dt', {}, `${name} `, make('i', {}, axes.get(name) ?? 'steady')),
        value,
      ]),
    );
  }
}
