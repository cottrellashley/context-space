import { clamp, ease, mix, type State } from '@hkp/engine';
import { make, mark } from '../make.ts';

/** This near to a mark, as a share of the whole, a touch means the mark. */
const NEAR = 0.06;
/** How long it takes to get to where it was touched, in milliseconds. */
const WAY = 320;

/**
 * Complexity as a fine line that stands upright, from the simplest at the foot to the most complex at the head, which is
 * how it stands on the chart of the Space. The yellow mark is where the reader has put it.
 */
export class Dial {
  readonly element: HTMLElement;
  readonly #track: HTMLElement;
  readonly #ticks = make('div', { class: 'ticks', 'aria-hidden': 'true' });
  readonly #past = make('div', { class: 'past' });
  readonly #place = make('div', { class: 'place' });
  readonly #onTurn: (complexity: number) => void;
  readonly #quiet = matchMedia('(prefers-reduced-motion: reduce)');
  #stops: readonly number[] = [];
  #value = 0;
  #frame = 0;

  constructor(onTurn: (complexity: number) => void) {
    this.#onTurn = onTurn;
    this.#track = make(
      'div',
      {
        class: 'upright',
        role: 'slider',
        tabindex: 0,
        'aria-label': 'Complexity',
        'aria-orientation': 'vertical',
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'data-own': true,
      },
      make('div', { class: 'future' }),
      this.#past,
      this.#ticks,
      make('div', { class: 'rail' }, this.#place),
    );
    this.#place.append(
      mark(
        'svg',
        { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
        mark('circle', { cx: 12, cy: 12, r: 8.5, class: 'halo' }),
        mark('circle', { cx: 12, cy: 12, r: 2.6, class: 'solid' }),
      ),
    );
    this.element = make(
      'div',
      { class: 'dial', hidden: true },
      make('p', { 'aria-hidden': 'true' }, 'complex'),
      this.#track,
      make('p', { 'aria-hidden': 'true' }, 'simple'),
    );
    this.#listen();
  }

  /** Mark the states of a thing on it, or put it away if there are none. */
  lay(states: readonly State[]): void {
    this.element.hidden = states.length === 0;
    this.#stops = [...new Set([0, ...states.map((state) => state.at), 1])].sort((a, b) => a - b);
    this.#ticks.replaceChildren(
      ...states.map((state) => make('span', { class: 'tick', style: `bottom: ${state.at * 100}%` })),
    );
  }

  show(value: number): void {
    if (value === this.#value && this.#track.hasAttribute('aria-valuenow')) return;
    this.#value = value;
    this.#place.style.transform = `translateY(${((1 - value) * 100).toFixed(2)}%)`;
    this.#past.style.transform = `scaleY(${value.toFixed(4)})`;
    this.#track.setAttribute('aria-valuenow', String(Math.round(value * 100)));
    this.#track.setAttribute('aria-valuetext', `${Math.round(value * 100)} in a hundred`);
  }

  #turn(to: number): void {
    cancelAnimationFrame(this.#frame);
    this.#onTurn(clamp(to));
  }

  #travel(to: number): void {
    cancelAnimationFrame(this.#frame);
    if (this.#quiet.matches) {
      this.#onTurn(clamp(to));
      return;
    }
    const from = this.#value;
    const began = performance.now();
    const step = (now: number): void => {
      const u = clamp((now - began) / WAY);
      this.#onTurn(mix(from, clamp(to), ease(u)));
      if (u < 1) this.#frame = requestAnimationFrame(step);
    };
    this.#frame = requestAnimationFrame(step);
  }

  #nearest(value: number): number | undefined {
    const near = [...this.#stops].sort((a, b) => Math.abs(a - value) - Math.abs(b - value))[0];
    return near !== undefined && Math.abs(near - value) < NEAR ? near : undefined;
  }

  #listen(): void {
    const track = this.#track;
    let finger: { id: number; y: number; at: number; dragged: boolean } | undefined;
    const along = (event: PointerEvent): number => {
      const { top, height } = track.getBoundingClientRect();
      return 1 - (event.clientY - top) / height;
    };
    track.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || finger) return;
      track.setPointerCapture(event.pointerId);
      track.classList.add('held');
      const touched = along(event);
      const held = Math.abs(touched - this.#value) < NEAR * 1.5;
      finger = { id: event.pointerId, y: event.clientY, at: held ? this.#value : touched, dragged: false };
      if (!held) this.#travel(this.#nearest(touched) ?? touched);
    });
    track.addEventListener('pointermove', (event) => {
      if (event.pointerId !== finger?.id) return;
      if (!finger.dragged && Math.abs(event.clientY - finger.y) < 5) return;
      finger.dragged = true;
      finger.at = clamp(finger.at - (event.clientY - finger.y) / track.clientHeight);
      finger.y = event.clientY;
      this.#turn(finger.at);
    });
    const up = (event: PointerEvent): void => {
      if (event.pointerId !== finger?.id) return;
      const near = finger.dragged ? this.#nearest(this.#value) : undefined;
      finger = undefined;
      track.classList.remove('held');
      if (near !== undefined) this.#travel(near);
    };
    track.addEventListener('pointerup', up);
    track.addEventListener('pointercancel', up);
    track.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
    track.addEventListener(
      'wheel',
      (event) => {
        if (event.ctrlKey) return;
        event.preventDefault();
        event.stopPropagation();
        this.#turn(this.#value - event.deltaY / 900);
      },
      { passive: false },
    );
    track.addEventListener('keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const up = this.#stops.find((stop) => stop > this.#value + 0.01);
      const down = [...this.#stops].reverse().find((stop) => stop < this.#value - 0.01);
      const to: Record<string, number | undefined> = {
        ArrowUp: this.#value + 0.05,
        ArrowRight: this.#value + 0.05,
        ArrowDown: this.#value - 0.05,
        ArrowLeft: this.#value - 0.05,
        PageUp: up,
        PageDown: down,
        Home: 0,
        End: 1,
      };
      const goal = to[event.key];
      if (goal === undefined) return;
      event.preventDefault();
      if (event.key.startsWith('Arrow')) this.#turn(goal);
      else this.#travel(goal);
    });
  }
}
