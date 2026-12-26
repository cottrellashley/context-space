import { type Ago, clamp, ease, mix, sayAgo, type Tempo } from '@hkp/engine';
import type { Mark } from '../ages.ts';
import { make, mark, say } from '../make.ts';
import { Rail } from './rail.ts';
import { type Drawn, Run } from './run.ts';

/** What the line shows: how time runs along it, and the moments that are marked on it. */
export interface Course {
  readonly tempo: Tempo;
  readonly marks: readonly Mark[];
  /** The marks have names of their own to be set beside them. Without, their dates are. */
  readonly named?: boolean;
}

/** How far the words under the line may reach past its ends, to the margins of the page, in pixels. */
const OUT = { left: 44, right: 14 };
/** Between the words of one mark and those of the next, in pixels. */
const APART = 14;
/** How long it takes to get to where the line was touched, in seconds. */
const WAY = 0.25;

interface Tick {
  readonly at: Ago;
  readonly element: HTMLElement;
  readonly label: HTMLElement;
}

/** Where a moment is on the line, from 0 at the left to 1 at the right, and the other way round. */
const placeOf = (tempo: Tempo, ago: Ago): number => 1 - tempo.stepAt(ago) / tempo.stepAt(tempo.last);
const agoAt = (tempo: Tempo, place: number): Ago =>
  tempo.agoAt((1 - clamp(place)) * tempo.stepAt(tempo.last));

/**
 * Time as a fine line, from the oldest on the left to the youngest on the right. What has happened is drawn in ink, and what
 * has not is pale. The yellow mark is where the reader is. It can be dragged, and time can be left to run by itself.
 *
 * There is one line for the whole workbench. On the way in to an asset it is drawn out, until the life of that one thing is
 * as long as all of time was before.
 */
export class TimeLine {
  readonly element: HTMLElement;
  readonly run = new Run();
  readonly #rail: Rail;
  readonly #left = make('span', { class: 'time-name' });
  readonly #date = make('span', { class: 'mark' });
  readonly #button: HTMLButtonElement;
  #drawn: Drawn | undefined;
  #course: Course | undefined;
  /** Where the line is coming from, while it is on the way from one course to another, and how far it has got. */
  #before: Course | undefined;
  #share = 1;
  #shown: readonly Tick[] = [];
  #leaving: readonly Tick[] = [];
  #nameOf: (ago: Ago) => string = () => '';

  constructor() {
    this.#button = make(
      'button',
      {
        class: 'glyph run',
        type: 'button',
        'aria-label': 'Let time run',
        on: { click: () => this.run.turn() },
      },
      mark(
        'svg',
        { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
        mark('path', { d: 'M7.5 5.5v13l11-6.5z', class: 'go' }),
        mark('path', { d: 'M7 7h10v10H7z', class: 'halt' }),
      ),
    );
    this.#rail = new Rail({
      name: 'Time',
      step: 0.011,
      wheel: 2160,
      marks: () => this.#shown.map((tick) => this.#at(tick.at)).sort((a, b) => a - b),
      onTake: () => {
        this.run.stop();
        this.#drawn!.touched = true;
      },
      onMove: (to) => this.#go(to, 0),
      onGo: (to) => this.#go(to, WAY),
      onDrop: () => {
        this.#drawn!.touched = false;
      },
    });
    this.element = make(
      'div',
      { class: 'time' },
      make(
        'p',
        { class: 'time-words', 'aria-hidden': 'true' },
        this.#left,
        make('span', { class: 'date' }, this.#date),
      ),
      make('div', { class: 'time-row' }, this.#button, this.#rail.element),
    );
    new ResizeObserver(() => this.#space()).observe(this.#rail.element);
    // the words under the line have another width once their own type is there
    document.fonts.addEventListener('loadingdone', () => this.#space());
  }

  /** Take hold of a clock. `nameOf` gives the words that stand at the left while a moment is shown. */
  hold(drawn: Drawn, course: Course, nameOf: (ago: Ago) => string = () => ''): void {
    this.run.hold(drawn, course.tempo);
    this.#drawn = drawn;
    this.#nameOf = nameOf;
    if (course !== this.#course) {
      this.#before = undefined;
      this.#share = 1;
      this.#course = course;
      this.#shown = this.#ticksOf(course);
      this.#leaving = [];
      this.#rail.ticks.replaceChildren(...this.#shown.map((tick) => tick.element));
      this.#space();
    }
    this.show();
  }

  /** Begin to be drawn out into another course. `share` then says how far it has got. */
  turnTo(course: Course): void {
    if (course === this.#course) return;
    this.#before = this.#course;
    this.#leaving = this.#shown;
    this.#course = course;
    this.#shown = this.#ticksOf(course);
    this.#rail.ticks.replaceChildren(...[...this.#leaving, ...this.#shown].map((tick) => tick.element));
    this.share = 0;
  }

  set share(share: number) {
    this.#share = this.#before ? clamp(share) : 1;
    if (this.#share >= 1) {
      for (const tick of this.#leaving) tick.element.remove();
      this.#leaving = [];
      this.#before = undefined;
    }
    this.#space();
    this.show();
  }

  /** Put the mark and the words where the clock is. It is asked at every picture, and changes what is not so already. */
  show(): void {
    if (!this.#drawn) return;
    const running = this.run.look();
    const { ago } = this.#drawn.clock;
    const [date, name] = [sayAgo(ago), this.#nameOf(ago)];
    this.#rail.put(this.#at(ago), name ? `${date}, ${name}` : date);
    say(this.#date, date.charAt(0).toUpperCase() + date.slice(1));
    say(this.#left, name);
    if (this.#button.classList.contains('on') === running) return;
    this.#button.classList.toggle('on', running);
    this.#button.setAttribute('aria-label', running ? 'Stop time' : 'Let time run');
  }

  /** What a key does to it, when something else has the keys. */
  key(event: KeyboardEvent): boolean {
    return this.#rail.key(event);
  }

  #go(to: number, seconds: number): void {
    const drawn = this.#drawn!;
    // a mark is gone to exactly, for what is true from that moment on has to be true there
    const mark = this.#shown.find((tick) => Math.abs(this.#at(tick.at) - to) < 1e-6);
    const ago = mark?.at ?? agoAt(this.#course!.tempo, to);
    if (drawn.still || seconds === 0) drawn.clock.set(ago);
    else drawn.clock.travel(ago, seconds);
    drawn.wake();
  }

  #ticksOf({ marks, named }: Course): Tick[] {
    return marks.map(({ at, name }) => {
      // its words are wider than it is, and a touch on any of them means it
      const go = (event: PointerEvent): void => {
        event.stopPropagation();
        this.run.stop();
        this.#go(this.#at(at), WAY);
      };
      const label = make('span', { class: 'label', on: { pointerdown: go } }, named ? name : sayAgo(at));
      return { at, label, element: make('span', { class: 'tick' }, label) };
    });
  }

  #at(ago: Ago): number {
    const to = placeOf(this.#course!.tempo, ago);
    return this.#before ? mix(placeOf(this.#before.tempo, ago), to, this.#share) : to;
  }

  /**
   * Put the marks in their places, each with its words if there is room for them. The two ends of the line come first in
   * that, and then the older before the younger.
   */
  #space(): void {
    if (!this.#course) return;
    const width = this.#rail.element.clientWidth;
    const put = (ticks: readonly Tick[], much: number): void => {
      // everything is measured before anything is moved, or the browser would lay out the page once for each of them
      const set = [...ticks]
        .sort((a, b) => b.at - a.at)
        .map((tick) => {
          const along = this.#at(tick.at);
          const wide = tick.label.offsetWidth;
          // in the middle under its mark, unless that would lead past the margin of the page
          const left = clamp(along * width - wide / 2, -OUT.left, width + OUT.right - wide);
          return { ...tick, along, wide, left };
        });
      const last = set.at(-1);
      if (!last) return;
      let end = Number.NEGATIVE_INFINITY;
      for (const one of set) {
        const { element, label, along, wide, left } = one;
        const free = left > end + APART && (one === last || left + wide + APART < last.left);
        const fits = much === 1 && wide > 0 && free;
        element.style.left = `${(along * 100).toFixed(3)}%`;
        element.style.setProperty('--much', much.toFixed(3));
        label.style.left = `${(left - along * width).toFixed(1)}px`;
        label.classList.toggle('out', !fits);
        if (fits) end = left + wide;
      }
    };
    put(this.#leaving, 1 - ease(this.#share, 0, 0.65));
    put(this.#shown, this.#before ? ease(this.#share, 0.35, 1) : 1);
  }
}
