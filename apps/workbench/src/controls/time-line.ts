import { type Ago, type Clock, clamp, ease, mix, sayAgo, type Tempo } from '@hkp/engine';
import type { Mark } from '../ages.ts';
import { make, mark, say } from '../make.ts';

/** What the line shows: how time runs along it, and the moments that are marked on it. */
export interface Course {
  readonly tempo: Tempo;
  readonly marks: readonly Mark[];
  /** The marks have names of their own to be set beside them. Without, their dates are. */
  readonly named?: boolean;
}

/** Whoever draws the pictures, as far as the line has to know. */
export interface Drawn {
  readonly clock: Clock;
  readonly still: boolean;
  touched: boolean;
  wake(): void;
}

/** This near to a mark a touch means the mark, in pixels. */
const NEAR = 16;
/** A finger that has moved less than this has only touched. */
const SLOP = 5;
/** Above the line by more than this, a finger moves time more finely the further off it is. */
const FINE = 56;
/** How far the words under the line may reach past its ends, to the margins of the page, in pixels. */
const OUT = { left: 44, right: 14 };
/** From one end of the line to the other in so many seconds, when time runs by itself. */
const RUN = 24;
/** How long each moment is held for a reader who has asked for less motion, in milliseconds. */
const HOLD = 1800;

interface Tick {
  readonly at: Ago;
  readonly element: HTMLElement;
  readonly label: HTMLElement;
}

/**
 * Time as a fine line, from the oldest on the left to the youngest on the right. What has happened is drawn in ink, and what
 * has not is pale. The yellow mark is where the reader is. It can be dragged, and time can be left to run by itself.
 *
 * There is one line for the whole workbench. On the way in to an asset it is drawn out, until the life of that one thing is
 * as long as all of time was before.
 */
export class TimeLine {
  readonly element: HTMLElement;
  readonly #track: HTMLElement;
  readonly #ticks = make('div', { class: 'ticks', 'aria-hidden': 'true' });
  readonly #past = make('div', { class: 'past' });
  readonly #place = make('div', { class: 'place' });
  readonly #left = make('span', { class: 'time-name' });
  readonly #date = make('span', { class: 'mark' });
  readonly #button: HTMLButtonElement;
  #drawn: Drawn | undefined;
  #course: Course | undefined;
  /** Where the line is coming from, while it is on the way from one course to another, and how far it has got. */
  #before: Course | undefined;
  #share = 1;
  #shown: Tick[] = [];
  #leaving: Tick[] = [];
  #nameOf: (ago: Ago) => string = () => '';
  /** Time is running by itself. */
  #going = false;
  /** It has been asked to run, and is still on its way back to the beginning. */
  #waiting = false;
  #timer = 0;

  constructor() {
    this.#button = make(
      'button',
      { class: 'glyph run', type: 'button', 'aria-label': 'Let time run', on: { click: () => this.turn() } },
      mark(
        'svg',
        { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
        mark('path', { d: 'M7.5 5.5v13l11-6.5z', class: 'go' }),
        mark('path', { d: 'M7 7h10v10H7z', class: 'halt' }),
      ),
    );
    this.#track = make(
      'div',
      {
        class: 'track',
        role: 'slider',
        tabindex: 0,
        'aria-label': 'Time',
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
      { class: 'time' },
      make(
        'p',
        { class: 'time-words', 'aria-hidden': 'true' },
        this.#left,
        make('span', { class: 'date' }, this.#date),
      ),
      make('div', { class: 'time-row' }, this.#button, this.#track),
    );
    this.#listen();
    new ResizeObserver(() => this.#space()).observe(this.#track);
    // the words under the line have another width once their own type is there
    document.fonts.addEventListener('loadingdone', () => this.#space());
  }

  /** Take hold of a clock. `nameOf` gives the words that stand at the left while a moment is shown. */
  hold(drawn: Drawn, course: Course, nameOf: (ago: Ago) => string = () => ''): void {
    this.stop();
    this.#drawn = drawn;
    this.#nameOf = nameOf;
    if (course !== this.#course) {
      this.#before = undefined;
      this.#share = 1;
      this.#course = course;
      this.#shown = this.#tick(course);
      this.#leaving = [];
      this.#ticks.replaceChildren(...this.#shown.map((tick) => tick.element));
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
    this.#shown = this.#tick(course);
    this.#ticks.replaceChildren(...[...this.#leaving, ...this.#shown].map((tick) => tick.element));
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
    const drawn = this.#drawn;
    if (!drawn) return;
    const { clock } = drawn;
    if (this.#waiting && !clock.moving) {
      this.#waiting = false;
      // unless somebody has stopped it on the way back
      if (clock.ago >= this.#course!.tempo.last) this.#run();
    }
    const at = this.#at(clock.ago);
    this.#place.style.transform = `translateX(${(at * 100).toFixed(3)}%)`;
    this.#past.style.transform = `scaleX(${at.toFixed(5)})`;
    const date = sayAgo(clock.ago);
    const name = this.#nameOf(clock.ago);
    say(this.#date, date.charAt(0).toUpperCase() + date.slice(1));
    say(this.#left, name);
    if (!clock.moving && !this.#waiting && !this.#timer) this.#going = false;
    if (this.#button.classList.contains('on') !== this.#going) {
      this.#button.classList.toggle('on', this.#going);
      this.#button.setAttribute('aria-label', this.#going ? 'Stop time' : 'Let time run');
    }
    const words = name ? `${date}, ${name}` : date;
    if (this.#track.getAttribute('aria-valuetext') !== words) {
      this.#track.setAttribute('aria-valuetext', words);
      this.#track.setAttribute('aria-valuenow', String(Math.round(at * 100)));
    }
  }

  /** Let time run towards today, or stop it. From the end of the line it goes back to the beginning first. */
  turn(): void {
    const drawn = this.#drawn;
    if (!drawn) return;
    const { clock } = drawn;
    const { tempo } = this.#course!;
    if (this.#going) this.stop();
    else if (tempo.stepAt(clock.ago) < 0.02) {
      if (drawn.still) clock.set(tempo.last);
      else clock.travel(tempo.last, 1.4);
      this.#going = true;
      this.#waiting = true;
    } else this.#run();
    drawn.wake();
    this.show();
  }

  /** Let time go to today in so many seconds, slowly at first and slowly at the last, when there is most to be seen. */
  sweep(seconds: number): void {
    this.#going = true;
    this.#drawn!.clock.travel(this.#course!.tempo.first, seconds);
    this.#drawn!.wake();
  }

  #run(): void {
    const { clock, still } = this.#drawn!;
    const { tempo } = this.#course!;
    this.#going = true;
    if (still) this.#next();
    else clock.play(-tempo.stepAt(tempo.last) / RUN, tempo.first);
  }

  stop(): void {
    this.#going = false;
    this.#waiting = false;
    clearTimeout(this.#timer);
    this.#timer = 0;
    this.#drawn?.clock.stop();
  }

  /** From one mark to the next, with time to look at each. */
  #next(): void {
    const { clock } = this.#drawn!;
    const { tempo } = this.#course!;
    const here = tempo.stepAt(clock.ago);
    const next = [...tempo.stops].reverse().find((stop) => tempo.stepAt(stop) < here - 0.02);
    this.#timer = 0;
    if (next === undefined) return;
    this.#timer = window.setTimeout(() => {
      clock.set(next);
      this.#next();
      this.#drawn?.wake();
    }, HOLD);
  }

  // ---------------------------------------------------------------------------------------------- where a moment is on it

  static #along(tempo: Tempo, ago: Ago): number {
    return 1 - tempo.stepAt(ago) / tempo.stepAt(tempo.last);
  }

  /** How far along the line a moment is, from 0 at the left to 1 at the right. */
  #at(ago: Ago): number {
    const to = TimeLine.#along(this.#course!.tempo, ago);
    return this.#before ? mix(TimeLine.#along(this.#before.tempo, ago), to, this.#share) : to;
  }

  #agoAt(along: number): Ago {
    const { tempo } = this.#course!;
    return tempo.agoAt((1 - clamp(along)) * tempo.stepAt(tempo.last));
  }

  #tick(course: Course): Tick[] {
    return course.marks.map(({ at, name }) => {
      const label = make('span', { class: 'label' }, course.named ? name : sayAgo(at));
      const element = make('span', { class: 'tick' }, label);
      return { at, element, label };
    });
  }

  /** Put the marks in their places, and leave out the words that would run into the ones before them. */
  #space(): void {
    if (!this.#course) return;
    const width = this.#track.clientWidth;
    const grown = ease(this.#share, 0.35, 1);
    const put = (ticks: readonly Tick[], much: number): void => {
      let end = Number.NEGATIVE_INFINITY;
      for (const { at, element, label } of [...ticks].sort((a, b) => b.at - a.at)) {
        const along = this.#at(at);
        element.style.left = `${(along * 100).toFixed(3)}%`;
        element.style.setProperty('--much', much.toFixed(3));
        const wide = label.offsetWidth;
        // in the middle under its mark, unless that would lead past the margin of the page
        const left = clamp(along * width - wide / 2, -OUT.left, width + OUT.right - wide);
        label.style.left = `${(left - along * width).toFixed(1)}px`;
        const fits = much === 1 && wide > 0 && left > end + 14;
        label.classList.toggle('out', !fits);
        if (fits) end = left + wide;
      }
    };
    put(this.#leaving, 1 - ease(this.#share, 0, 0.65));
    put(this.#shown, this.#before ? grown : 1);
  }

  // ------------------------------------------------------------------------------------------------------- the hand on it

  #listen(): void {
    const track = this.#track;
    let finger: { id: number; x: number; from: number; along: number; dragged: boolean } | undefined;
    const box = (): DOMRect => track.getBoundingClientRect();

    track.addEventListener('pointerdown', (event) => {
      const drawn = this.#drawn;
      if (!drawn || event.button !== 0 || finger) return;
      track.setPointerCapture(event.pointerId);
      this.stop();
      const { left, width } = box();
      const here = this.#at(drawn.clock.ago);
      const touched = (event.clientX - left) / width;
      // the mark is taken hold of where it is, and otherwise it comes to the finger
      const held = Math.abs(touched - here) * width < NEAR;
      finger = {
        id: event.pointerId,
        x: event.clientX,
        from: event.clientX,
        along: held ? here : touched,
        dragged: false,
      };
      if (!held) this.#travel(this.#agoAt(touched), 0.24);
      track.classList.add('held');
      drawn.touched = true;
    });

    track.addEventListener('pointermove', (event) => {
      if (!finger || event.pointerId !== finger.id || !this.#drawn) return;
      const { width, top, bottom } = box();
      if (!finger.dragged && Math.abs(event.clientX - finger.from) < SLOP) return;
      finger.dragged = true;
      const off = Math.max(top - event.clientY, event.clientY - bottom, 0);
      const fine = 1 / (1 + Math.max(0, off - FINE) / 40);
      finger.along = clamp(finger.along + ((event.clientX - finger.x) / width) * fine);
      finger.x = event.clientX;
      this.#drawn.clock.set(this.#agoAt(finger.along));
      this.#drawn.wake();
    });

    const up = (event: PointerEvent): void => {
      if (!finger || event.pointerId !== finger.id) return;
      const { dragged, from } = finger;
      finger = undefined;
      track.classList.remove('held');
      if (!this.#drawn) return;
      this.#drawn.touched = false;
      if (dragged || event.type !== 'pointerup') return;
      const { left, width } = box();
      const near = this.#shown
        .map((tick) => ({ at: tick.at, off: Math.abs(left + this.#at(tick.at) * width - from) }))
        .sort((a, b) => a.off - b.off)[0];
      if (near && near.off < NEAR) this.#travel(near.at, 0.3);
    };
    track.addEventListener('pointerup', up);
    track.addEventListener('pointercancel', up);
    // a drag along the foot of the screen is not a wish to leave the page
    track.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });

    track.addEventListener(
      'wheel',
      (event) => {
        if (!this.#drawn || event.ctrlKey) return;
        event.preventDefault();
        this.stop();
        const { clock } = this.#drawn;
        const { tempo } = this.#course!;
        const by = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? -event.deltaX : event.deltaY;
        clock.set(tempo.agoAt(tempo.stepAt(clock.ago) + by / 240));
        this.#drawn.wake();
      },
      { passive: false },
    );

    track.addEventListener('keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || !this.#drawn) return;
      const { clock } = this.#drawn;
      const { tempo } = this.#course!;
      const here = tempo.stepAt(clock.ago);
      const older = tempo.stops.find((stop) => tempo.stepAt(stop) > here + 0.02);
      const younger = [...tempo.stops].reverse().find((stop) => tempo.stepAt(stop) < here - 0.02);
      const to: Record<string, Ago | undefined> = {
        ArrowLeft: tempo.agoAt(here + 0.1),
        ArrowDown: tempo.agoAt(here + 0.1),
        ArrowRight: tempo.agoAt(here - 0.1),
        ArrowUp: tempo.agoAt(here - 0.1),
        PageDown: older,
        PageUp: younger,
        Home: tempo.last,
        End: tempo.first,
      };
      const goal = to[event.key];
      if (goal === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      this.stop();
      this.#travel(goal, 0.25);
    });
  }

  #travel(to: Ago, seconds: number): void {
    const drawn = this.#drawn!;
    if (drawn.still) drawn.clock.set(to);
    else drawn.clock.travel(to, seconds);
    drawn.wake();
  }
}
