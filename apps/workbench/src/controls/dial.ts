import { clamp, ease, mix, type State } from '@hkp/engine';
import { make } from '../make.ts';
import { Rail } from './rail.ts';

/** How long it takes to get to where it was touched, in milliseconds. */
const WAY = 320;

/**
 * Complexity as a fine line that stands upright, from the simplest at the foot to the most complex at the head, which is
 * how it stands on the chart of the Space.
 */
export class Dial {
  readonly element: HTMLElement;
  readonly #rail: Rail;
  readonly #onTurn: (complexity: number) => void;
  readonly #quiet = matchMedia('(prefers-reduced-motion: reduce)');
  /** Its two ends, and each state between them. */
  #stops: readonly number[] = [0, 1];
  #value = Number.NaN;
  #frame = 0;

  constructor(onTurn: (complexity: number) => void) {
    this.#onTurn = onTurn;
    this.#rail = new Rail({
      name: 'Complexity',
      upright: true,
      step: 0.05,
      wheel: 900,
      marks: () => this.#stops,
      onTake: () => cancelAnimationFrame(this.#frame),
      onMove: (to) => {
        cancelAnimationFrame(this.#frame);
        onTurn(to);
      },
      onGo: (to) => this.#travel(to),
      // between two states there is a little of both, and most readers will want the one or the other
      onDrop: (dragged) => {
        const near = dragged ? this.#rail.near(this.#value) : undefined;
        if (near !== undefined) this.#travel(near);
      },
    });
    this.element = make(
      'div',
      { class: 'dial', hidden: true },
      make('p', { 'aria-hidden': 'true' }, 'complex'),
      this.#rail.element,
      make('p', { 'aria-hidden': 'true' }, 'simple'),
    );
  }

  /** Mark the states of a thing on it, or put it away if there are none. */
  lay(states: readonly State[]): void {
    this.element.hidden = states.length === 0;
    this.#stops = [...new Set([0, ...states.map((state) => state.at), 1])].sort((a, b) => a - b);
    this.#rail.ticks.replaceChildren(
      ...states.map((state) => make('span', { class: 'tick', style: `bottom: ${state.at * 100}%` })),
    );
  }

  show(value: number): void {
    if (value === this.#value) return;
    this.#value = value;
    this.#rail.put(value, `${Math.round(value * 100)} in a hundred`);
  }

  #travel(to: number): void {
    cancelAnimationFrame(this.#frame);
    const from = this.#value;
    const began = performance.now();
    const step = (now: number): void => {
      const gone = this.#quiet.matches ? 1 : clamp((now - began) / WAY);
      this.#onTurn(mix(from, to, ease(gone)));
      if (gone < 1) this.#frame = requestAnimationFrame(step);
    };
    this.#frame = requestAnimationFrame(step);
  }
}
