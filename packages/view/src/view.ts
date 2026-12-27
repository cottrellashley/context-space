import { aboutX, aboutY, after, type Mat, turned, type Vec } from '@hkp/solid';
import {
  type Form,
  fit,
  isLife,
  type Life,
  type Living,
  type Measure,
  type Numbers,
  plain,
  roundLength,
  sayMeasure,
  type Told,
} from './form.ts';
import { formOf } from './forms/index.ts';
import { type Picture, type Scene, theStage } from './stage.ts';

/** From how many times its height a thing is looked at. The engraver uses the same. */
const FAR = 5;
/** How many pixels are kept free under a thing for the line that says how large it is. The style knows it too. */
const STRIP = 26;
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  name = '',
  ...inside: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (name) e.className = name;
  e.append(...inside);
  return e;
}
const write = (e: HTMLElement, text: string): void => {
  if (e.textContent !== text) e.textContent = text;
};
let made = 0;

/** A line with a mark on it that a reader can move. */
class Slide {
  readonly el: HTMLElement;
  readonly #line = el('input', 'view-line');
  readonly #value = el('output');
  readonly #measure: Measure;
  constructor(measure: Measure, change: (value: number) => void) {
    this.#measure = measure;
    this.#line.type = 'range';
    const name = el('span');
    // *n* is set as the letter that it is in a formula
    measure.name.split('*').forEach((part, i) => {
      if (part) name.append(i % 2 ? el('i', '', part) : part);
    });
    this.el = el('label', 'view-number', name, this.#value, this.#line);
    this.#line.addEventListener('input', () => change(this.#back(Number(this.#line.value))));
  }
  #back(v: number): number {
    const { log } = this.#measure;
    // a little of a turn is worth more signs than a reader would ever want
    return log ? Number((10 ** v).toPrecision(3)) : this.#measure.step ? v : Number(v.toPrecision(3));
  }
  show(value: number, [from, to]: readonly [number, number]): void {
    const { log, step } = this.#measure;
    const f = log ? Math.log10 : (x: number): number => x;
    const steps = step ? Math.round((to - from) / step) : 0;
    Object.assign(this.#line, {
      min: String(f(from)),
      max: String(f(to)),
      step: step ? String(step) : 'any',
    });
    this.#line.style.setProperty('--steps', String(Math.max(1, steps)));
    this.#line.toggleAttribute('data-steps', steps > 0);
    this.#line.disabled = from === to;
    if (Math.abs(Number(this.#line.value) - f(value)) > 1e-9) this.#line.value = String(f(value));
    write(this.#value, sayMeasure(this.#measure, value));
    this.#line.setAttribute('aria-valuetext', this.#value.textContent ?? '');
  }
}

class View implements Picture {
  readonly key = `view${++made}`;
  readonly el: HTMLElement;
  readonly canvas = el('canvas', 'view-picture');
  width = 0;
  height = 0;
  readonly #form: Form;
  readonly #living: Living;
  readonly #life: Life | undefined;
  #numbers: Numbers;
  readonly #slides = new Map<string, Slide>();
  readonly #words = el('p', 'view-words');
  readonly #when = el('span', 'view-when');
  readonly #run = el('button', 'view-run');
  readonly #time = el('input', 'view-line');
  /** Its own clock, the seconds that have been watched, and what both have gone since the last picture. */
  #t = 0;
  /** How far along its life it is, in seconds of watching. */
  #at = 0;
  #sec = 0;
  #dt = 0;
  #went = 0;
  #held: boolean;
  #stale = true;
  #still = 0;
  #dark: boolean | undefined;
  #yaw: number;
  #tip: number;
  #push = 0;
  /** It turns by itself until a reader has turned it. */
  #spin: number;
  #zoom = 1;
  #tall = 0;
  readonly #hands = new Map<number, { x: number; y: number }>();
  #grip: { way: Vec; at: Vec; when: number } | undefined;
  #tap: { x: number; y: number; when: number } | undefined;
  readonly #ends: (() => void)[] = [];

  constructor(form: Form, how: Readonly<Record<string, string>>) {
    this.#form = form;
    const given = Object.entries(how)
      .filter(([k, v]) => k in form.numbers && v.trim() !== '' && Number.isFinite(Number(v)))
      .map(([k, v]) => [k, Number(v)] as const);
    this.#numbers = fit(form, { ...plain(form), ...Object.fromEntries(given) });
    this.#living = form.begin(this.#numbers);
    const { clock } = form;
    this.#life = isLife(clock) ? clock : undefined;
    const ago = how.ago === undefined ? Number.NaN : Number(how.ago);
    if (this.#life) this.#along(Number.isFinite(ago) ? this.#life.of(ago) : 0);
    [this.#yaw, this.#tip] = form.stand ?? [0, 0.1];
    this.#spin = form.spin ?? 0;
    this.#held = how.hold === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.#tall = form.tall?.(this.#numbers, this.#t) ?? 0;
    const scale = Number(how.scale);
    if (scale > 0 && this.#tall) this.#zoom = clamp(this.#tall / scale, 0.3, 8);

    this.#run.type = 'button';
    this.#run.addEventListener('click', () => this.#hold(!this.#held && !this.#over));
    const bar = el('div', 'view-clock', this.#run, this.#when);
    const table = el('div', 'view-numbers');
    for (const [key, m] of Object.entries(form.numbers)) {
      if (m.rare && !(key in how)) continue;
      const slide = new Slide(m, (value) => this.#set(key, value));
      this.#slides.set(key, slide);
      table.append(slide.el);
    }
    if (this.#life) {
      Object.assign(this.#time, { type: 'range', min: '0', max: String(this.#life.long), step: 'any' });
      this.#time.setAttribute('aria-label', 'Its time');
      this.#time.addEventListener('input', () => {
        this.#along(Number(this.#time.value));
        this.#stale = true;
      });
      // while a hand is on the line, time does not run away under it
      for (const [name, on] of [
        ['pointerdown', true],
        ['pointerup', false],
        ['pointercancel', false],
      ] as const)
        this.#time.addEventListener(name, () => {
          this.#drawn = on;
        });
    }
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', `${form.name}. ${form.say}`);
    this.el = el('div', 'view', this.canvas, this.#words, bar);
    this.el.dataset.form = form.id;
    if (form.tall) this.canvas.dataset.measured = '';
    if (this.#life) this.el.append(this.#time);
    if (table.childElementCount) this.el.append(table);
    this.#words.hidden = !this.#living.words;
    this.#listen();
    this.#say();
  }
  #drawn = false;

  /** Goes to a moment of its life. */
  #along(at: number): void {
    this.#at = clamp(at, 0, this.#life!.long);
    this.#t = this.#life!.at(this.#at);
  }
  /** A life has come to its end. */
  get #over(): boolean {
    return !!this.#life && this.#at >= this.#life.long;
  }
  #hold(held: boolean): void {
    if (!held && this.#over) this.#along(0);
    this.#held = held;
    this.#stale = true;
    this.#say();
  }
  #set(key: string, value: number): void {
    this.#numbers = fit(this.#form, { ...this.#numbers, [key]: value });
    this.#stale = true;
    this.#say();
  }
  get #turn(): Mat {
    return after(aboutX(this.#tip), aboutY(this.#yaw));
  }
  /** The height that is left for it. */
  get #room(): number {
    return this.height - (this.#form.tall ? STRIP : 0);
  }
  /** How many pixels stand for its height. */
  get #px(): number {
    return Math.min(this.#room * 0.96, (this.width * 0.95) / (this.#form.wide ?? 1)) * this.#zoom;
  }
  get #told(): Told {
    return {
      numbers: this.#numbers,
      t: this.#t,
      dt: this.#dt,
      sec: this.#sec,
      went: this.#went,
      px: this.#px,
      tall: this.#tall || 1,
      turn: this.#turn,
    };
  }

  #listen(): void {
    const c = this.canvas;
    const on = <K extends keyof HTMLElementEventMap>(
      name: K,
      run: (e: HTMLElementEventMap[K]) => void,
      options?: AddEventListenerOptions,
    ): void => c.addEventListener(name, run, options);
    const spot = (e: PointerEvent): { x: number; y: number } => {
      const box = c.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    on('pointerdown', (e) => {
      if (e.button) return;
      const p = spot(e);
      this.#hands.set(e.pointerId, p);
      c.setPointerCapture(e.pointerId);
      this.#push = 0;
      this.#tap = this.#hands.size === 1 ? { ...p, when: e.timeStamp } : undefined;
      const { handle } = this.#living;
      if (!handle || this.#hands.size > 1) return;
      const at = handle.at(this.#told);
      const [x, y] = this.#seen(at);
      if (Math.hypot(x - p.x, y - p.y) > (e.pointerType === 'mouse' ? 26 : 40)) return;
      this.#grip = { way: [0, 0, 0], at, when: e.timeStamp };
      c.dataset.held = '';
    });
    on('pointermove', (e) => {
      const was = this.#hands.get(e.pointerId);
      if (!was) return this.#near(spot(e));
      const p = spot(e);
      if (this.#tap && Math.hypot(p.x - this.#tap.x, p.y - this.#tap.y) > 6) this.#tap = undefined;
      const other = [...this.#hands].find(([id]) => id !== e.pointerId)?.[1];
      this.#hands.set(e.pointerId, p);
      this.#stale = true;
      if (other) {
        const [a, b] = [
          Math.hypot(was.x - other.x, was.y - other.y),
          Math.hypot(p.x - other.x, p.y - other.y),
        ];
        if (a > 8) this.#zoom = clamp((this.#zoom * b) / a, 0.3, 8);
      } else if (this.#grip) this.#pull(p, e.timeStamp);
      else {
        this.#spin = 0;
        this.#yaw += (p.x - was.x) * 0.009;
        this.#tip = clamp(this.#tip + (p.y - was.y) * 0.007, -1.5, 1.5);
        this.#push = (p.x - was.x) * 0.009 * 60;
      }
    });
    const end = (e: PointerEvent): void => {
      if (!this.#hands.delete(e.pointerId)) return;
      const { handle } = this.#living;
      if (this.#grip && handle) {
        // a hand that has come to rest gives it no push
        const way: Vec = e.timeStamp - this.#grip.when > 90 ? [0, 0, 0] : this.#grip.way;
        const other = handle.let(way, this.#told);
        if (other) this.#numbers = other;
        this.#grip = undefined;
        delete c.dataset.held;
        this.#say();
      } else if (this.#tap && e.type === 'pointerup' && e.timeStamp - this.#tap.when < 350)
        this.#living.touch?.();
      this.#tap = undefined;
      this.#stale = true;
    };
    on('pointerup', end);
    on('pointercancel', end);
    on('dblclick', () => {
      [this.#yaw, this.#tip] = this.#form.stand ?? [0, 0.1];
      [this.#zoom, this.#push, this.#stale] = [1, 0, true];
    });
    on(
      'wheel',
      (e) => {
        // the page keeps the wheel, unless two fingers on a pad are drawn apart
        if (!e.ctrlKey) return;
        e.preventDefault();
        this.#zoom = clamp(this.#zoom * Math.exp(-e.deltaY * 0.01), 0.3, 8);
        this.#stale = true;
      },
      { passive: false },
    );
    on('keydown', (e) => {
      const turns: Readonly<Record<string, () => void>> = {
        ArrowLeft: () => (this.#yaw -= 0.12),
        ArrowRight: () => (this.#yaw += 0.12),
        ArrowUp: () => (this.#tip = clamp(this.#tip - 0.1, -1.5, 1.5)),
        ArrowDown: () => (this.#tip = clamp(this.#tip + 0.1, -1.5, 1.5)),
        '+': () => (this.#zoom = clamp(this.#zoom * 1.15, 0.3, 8)),
        '=': () => (this.#zoom = clamp(this.#zoom * 1.15, 0.3, 8)),
        '-': () => (this.#zoom = clamp(this.#zoom / 1.15, 0.3, 8)),
        ' ': () => this.#hold(!this.#held),
        Enter: () => this.#living.touch?.(),
      };
      const run =
        e.metaKey || e.altKey || (e.ctrlKey && e.key !== '+' && e.key !== '-') ? undefined : turns[e.key];
      if (!run) return;
      e.preventDefault();
      // it is in the hands of the reader now, and not of the world around the page
      e.stopPropagation();
      if (e.key.startsWith('Arrow')) this.#spin = 0;
      run();
      this.#stale = true;
    });
    const size = new ResizeObserver(() => {
      [this.width, this.height, this.#stale] = [c.clientWidth, c.clientHeight, true];
    });
    size.observe(c);
    const seen = new IntersectionObserver(
      (all) => {
        if (all.at(-1)!.isIntersecting) theStage().show(this);
        else theStage().hide(this);
      },
      { rootMargin: '60px' },
    );
    seen.observe(c);
    this.#ends.push(
      () => size.disconnect(),
      () => seen.disconnect(),
      () => theStage().drop(this),
    );
  }
  stop(): void {
    for (const end of this.#ends.splice(0)) end();
  }

  /** Where a place in the thing is seen on the picture. */
  #seen(v: Vec): readonly [x: number, y: number] {
    const [x, y, z] = turned(this.#turn, v);
    const f = FAR / Math.max(0.6, FAR - z);
    return [this.width / 2 + x * f * this.#px, this.#room / 2 - y * f * this.#px];
  }
  /** A pointer over something that can be taken hold of shows it. */
  #near(p: { x: number; y: number }): void {
    const { handle } = this.#living;
    if (!handle) return;
    const [x, y] = this.#seen(handle.at(this.#told));
    this.canvas.toggleAttribute('data-near', Math.hypot(x - p.x, y - p.y) < 26);
  }
  /** A hand draws at a part of it. The part stays in the upright sheet that it moves in. */
  #pull(p: { x: number; y: number }, now: number): void {
    const grip = this.#grip!;
    const [X, Y] = [(p.x - this.width / 2) / this.#px, (this.#room / 2 - p.y) / this.#px];
    const turn = this.#turn;
    const n: Vec = turned(turn, [0, 0, 1]);
    const off = grip.at[2];
    const across = n[0] * X + n[1] * Y;
    const z = (off - across) / (n[2] - across / FAR || 1e-6);
    const k = (FAR - z) / FAR;
    const back: Mat = [turn[0], turn[3], turn[6], turn[1], turn[4], turn[7], turn[2], turn[5], turn[8]];
    const to = turned(back, [X * k, Y * k, z]);
    const dt = Math.max(0.004, (now - grip.when) / 1000);
    const u = 1 - Math.exp(-dt / 0.05);
    const way = [0, 1, 2].map((i) => grip.way[i]! + ((to[i]! - grip.at[i]!) / dt - grip.way[i]!) * u);
    this.#grip = { way: way as unknown as Vec, at: to, when: now };
    this.#living.handle!.pull(to, this.#told);
  }

  step(dt: number, dark: boolean): boolean {
    const moves = !this.#held;
    const { clock } = this.#form;
    [this.#went, this.#dt] = [0, 0];
    if (moves) {
      this.#went = dt;
      this.#sec += dt;
      if (this.#life) {
        if (!this.#drawn) this.#along(this.#at + dt);
      } else if (clock && !isLife(clock) && !this.#grip) {
        this.#dt = dt * (this.#living.pace?.() ?? clock.pace(this.#numbers));
        this.#t += this.#dt;
      }
      this.#yaw += this.#spin * dt;
    }
    if (Math.abs(this.#push) > 0.01 && !this.#hands.size) {
      this.#yaw += this.#push * dt;
      this.#push *= Math.exp(-dt * 3.2);
      this.#stale = true;
    }
    const tall = this.#living.tall?.() ?? this.#form.tall?.(this.#numbers, this.#t);
    if (tall) {
      const off = Math.log(tall / (this.#tall || tall));
      if (Math.abs(off) > 1e-3) this.#stale = true;
      this.#tall = tall * Math.exp(-off * Math.exp(-dt * 3.4));
    }
    if (dark !== this.#dark) [this.#dark, this.#stale] = [dark, true];
    // what stands still is drawn again now and then, because its land or its letters may have come later
    this.#still += dt;
    const draws = moves || this.#stale || this.#still > 1;
    if (draws) [this.#stale, this.#still] = [false, 0];
    return draws;
  }
  scene(): Scene {
    const told = this.#told;
    const pieces = this.#living.pieces(told);
    this.#say();
    return { pieces, at: [this.width / 2, this.#room / 2], px: told.px, turn: told.turn, sec: this.#sec };
  }
  /** Everything that is said beside the picture. */
  #say(): void {
    const { clock } = this.#form;
    write(this.#run, this.#over ? 'Begin again' : this.#held ? 'Let time run' : 'Hold time');
    if (clock && isLife(clock)) {
      // the years that go by in a second or so
      const fine = this.#held ? 0 : Math.abs(clock.at(this.#at + 0.5) - clock.at(this.#at - 0.5));
      write(this.#when, clock.say(this.#t, fine));
    } else if (clock) write(this.#when, clock.say(this.#t, this.#numbers));
    if (this.#life && !this.#drawn) this.#time.value = String(this.#at);
    if (this.#life) this.#time.setAttribute('aria-valuetext', this.#when.textContent ?? '');
    if (this.#living.words) write(this.#words, this.#living.words(this.#told));
    for (const [key, slide] of this.#slides) {
      const m = this.#form.numbers[key]!;
      slide.show(this.#numbers[key]!, this.#form.limits?.(key, this.#numbers) ?? [m.from, m.to]);
    }
  }
  /** How large it is: a line of a round length, with that length beside it. */
  over(c: CanvasRenderingContext2D): void {
    if (!this.#tall || !this.#form.tall) return;
    const metre = this.#px / this.#tall;
    const [long, said] = roundLength(Math.min(150, this.width * 0.3) / metre);
    const [x, y] = [1, this.height - 7];
    const style = getComputedStyle(this.canvas);
    c.strokeStyle = c.fillStyle = style.color;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x, y - 4);
    c.lineTo(x, y);
    c.lineTo(x + long * metre, y);
    c.lineTo(x + long * metre, y - 4);
    c.stroke();
    c.font = 'italic 400 15px "TS Small", serif';
    const text = this.#form.scaleOf ? `${said} ${this.#form.scaleOf}` : said;
    // it is read over whatever is drawn behind it
    c.strokeStyle = style.getPropertyValue('--paper') || '#fff';
    c.lineWidth = 4;
    c.lineJoin = 'round';
    c.strokeText(text, x, y - 9);
    c.fillText(text, x, y - 9);
  }
}

/** Something that is set in a page and has to be told when the page goes. */
export interface Shown {
  readonly el: HTMLElement;
  stop(): void;
}
/**
 * One thing of the engine, to be set in a page. `how` has its numbers as text, and can also have `ago` for the date to
 * begin at, `scale` for how many metres tall the picture is, and `hold=1` to stand still at first. Nothing comes back for
 * a thing that is not known.
 */
export function view(id: string, how: Readonly<Record<string, string>> = {}): Shown | undefined {
  const form = formOf(id);
  if (!form) return undefined;
  if (!theStage().can) {
    // without a graphics chip there is no picture, but there are still words
    return { el: el('div', 'view', el('p', 'view-words', `${form.name}. ${form.say}`)), stop: () => {} };
  }
  const v = new View(form, how);
  return { el: v.el, stop: () => v.stop() };
}
