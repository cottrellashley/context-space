import { clamp } from '@hkp/engine';
import { make, mark } from '../make.ts';

/** Places on the line are from 0 at its beginning to 1 at its end. */
export interface RailOptions {
  readonly name: string;
  /** It stands upright, and begins at the foot. */
  readonly upright?: boolean;
  /** An arrow key moves the mark by so much. */
  readonly step: number;
  /** A wheel that is turned by so many pixels takes it from one end to the other. */
  readonly wheel: number;
  /** Where there is something to be found, in order. A touch near one of these means it. */
  readonly marks: () => readonly number[];
  /** The reader has begun to do something with it, and whatever is on its way has to stop. */
  readonly onTake: () => void;
  /** The mark is to be somewhere at once. */
  readonly onMove: (to: number) => void;
  /** It is to go somewhere, and can take a moment over it. */
  readonly onGo: (to: number) => void;
  /** The finger has let go of it, after a drag or after no more than a touch. */
  readonly onDrop: (dragged: boolean) => void;
}

/** This near to the yellow mark a finger takes hold of it, and this near to another a touch means that one, in pixels. */
const NEAR = 16;
/** A finger that has moved less than this has only touched. */
const SLOP = 5;
/** Beside the line by more than this, a finger moves the mark more finely the further off it is. */
const FINE = 56;

/** The same line lying and standing: which way it runs, and which side of it a finger can be on. */
interface Reach {
  /** How far along the screen a finger is in the direction of the line, in pixels. */
  readonly far: (event: PointerEvent) => number;
  readonly from: number;
  readonly length: number;
  /** How far beside the line it is. */
  readonly beside: (event: PointerEvent) => number;
}

function reachOf(line: HTMLElement, upright: boolean): Reach {
  const { left, right, top, bottom, width, height } = line.getBoundingClientRect();
  const outside = (at: number, a: number, b: number): number => Math.max(a - at, at - b, 0);
  return upright
    ? {
        far: (e) => -e.clientY,
        from: -bottom,
        length: height,
        beside: (e) => outside(e.clientX, left, right),
      }
    : { far: (e) => e.clientX, from: left, length: width, beside: (e) => outside(e.clientY, top, bottom) };
}

/**
 * A fine line with a yellow mark on it. The mark can be dragged, sent to where the line is touched, and moved with a wheel
 * and with the keys. Time is such a line that lies, and complexity is one that stands.
 */
export class Rail {
  readonly element: HTMLElement;
  /** What is marked on it. Whoever has the line puts it there. */
  readonly ticks = make('div', { class: 'ticks', 'aria-hidden': 'true' });
  readonly #options: RailOptions;
  readonly #past = make('div', { class: 'past' });
  readonly #place = make('div', { class: 'place' }, spot());
  #at = 0;
  /** Where the keys are taking it. A key that is held down goes on from there, and not from where it has got to. */
  #goal = 0;

  constructor(options: RailOptions) {
    const { name, upright = false } = options;
    this.#options = options;
    this.element = make(
      'div',
      {
        class: upright ? 'rail upright' : 'rail',
        role: 'slider',
        tabindex: 0,
        'aria-label': name,
        'aria-orientation': upright ? 'vertical' : 'horizontal',
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'data-own': true,
      },
      make('div', { class: 'future' }),
      this.#past,
      this.ticks,
      make('div', { class: 'along' }, this.#place),
    );
    this.#listenToFingers();
    this.#listenToWheelAndKeys();
  }

  /** Put the mark somewhere, with the words that say where that is. */
  put(at: number, words: string): void {
    const { element } = this;
    this.#at = at;
    const share = (100 * at).toFixed(3);
    this.#place.style.transform = this.#options.upright ? `translateY(-${share}%)` : `translateX(${share}%)`;
    this.#past.style.transform = this.#options.upright
      ? `scaleY(${at.toFixed(5)})`
      : `scaleX(${at.toFixed(5)})`;
    if (element.getAttribute('aria-valuetext') === words) return;
    element.setAttribute('aria-valuetext', words);
    element.setAttribute('aria-valuenow', String(Math.round(at * 100)));
  }

  /** What there is to be found near a place on it, if there is anything. */
  near(at: number): number | undefined {
    const { width, height } = this.element.getBoundingClientRect();
    const length = this.#options.upright ? height : width;
    const [first] = [...this.#options.marks()].sort((a, b) => Math.abs(a - at) - Math.abs(b - at));
    return first !== undefined && Math.abs(first - at) * length < NEAR ? first : undefined;
  }

  /** What a key does to it. Says whether it did anything. */
  key(event: KeyboardEvent): boolean {
    if (event.altKey || event.ctrlKey || event.metaKey) return false;
    const { step, marks, onTake, onGo } = this.#options;
    const from = event.repeat ? this.#goal : this.#at;
    const goals: Readonly<Record<string, number | undefined>> = {
      ArrowRight: from + step,
      ArrowUp: from + step,
      ArrowLeft: from - step,
      ArrowDown: from - step,
      PageUp: marks().find((at) => at > from + 0.003),
      PageDown: marks().findLast((at) => at < from - 0.003),
      Home: 0,
      End: 1,
    };
    const goal = goals[event.key];
    if (goal === undefined) return false;
    this.#goal = clamp(goal);
    onTake();
    onGo(this.#goal);
    return true;
  }

  #listenToFingers(): void {
    const { element } = this;
    const { upright = false, onTake, onMove, onGo, onDrop } = this.#options;
    let finger: { id: number; from: number; last: number; at: number; dragged: boolean } | undefined;

    element.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || finger) return;
      element.setPointerCapture(event.pointerId);
      element.classList.add('held');
      onTake();
      const { far, from, length } = reachOf(element, upright);
      const touched = (far(event) - from) / length;
      // the mark is taken hold of where it is, and otherwise it comes to the finger
      const held = Math.abs(touched - this.#at) * length < NEAR;
      const at = held ? this.#at : touched;
      finger = { id: event.pointerId, from: far(event), last: far(event), at, dragged: false };
      if (!held) onGo(clamp(this.near(touched) ?? touched));
    });
    element.addEventListener('pointermove', (event) => {
      if (event.pointerId !== finger?.id) return;
      const { far, length, beside } = reachOf(element, upright);
      if (!finger.dragged && Math.abs(far(event) - finger.from) < SLOP) return;
      finger.dragged = true;
      const fine = 1 / (1 + Math.max(0, beside(event) - FINE) / 40);
      finger.at = clamp(finger.at + ((far(event) - finger.last) / length) * fine);
      finger.last = far(event);
      onMove(finger.at);
    });
    const up = (event: PointerEvent): void => {
      if (event.pointerId !== finger?.id) return;
      const { dragged } = finger;
      finger = undefined;
      element.classList.remove('held');
      onDrop(dragged);
    };
    element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', up);
    // A drag along the edge of the screen is not a wish to leave the page. While the page still runs on from a push of
    // the finger the browser no longer asks.
    const keep = (event: TouchEvent): void => {
      if (event.cancelable) event.preventDefault();
    };
    element.addEventListener('touchstart', keep, { passive: false });
  }

  #listenToWheelAndKeys(): void {
    const { wheel, onTake, onMove } = this.#options;
    this.element.addEventListener(
      'wheel',
      (event) => {
        if (event.ctrlKey) return;
        event.preventDefault();
        event.stopPropagation();
        const { deltaX, deltaY, deltaMode } = event;
        // away from the reader, or to the right, is further along
        const by = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : -deltaY;
        onTake();
        // some browsers count in lines of text
        onMove(clamp(this.#at + (by * (deltaMode === 0 ? 1 : 32)) / wheel));
      },
      { passive: false },
    );
    this.element.addEventListener('keydown', (event) => {
      if (!this.key(event)) return;
      event.preventDefault();
      event.stopPropagation();
    });
  }
}

/** The yellow mark. */
const spot = (): SVGSVGElement =>
  mark(
    'svg',
    { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
    mark('circle', { cx: 12, cy: 12, r: 8.5, class: 'halo' }),
    mark('circle', { cx: 12, cy: 12, r: 2.6, class: 'solid' }),
  );
