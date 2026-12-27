import { clamp, mix } from '@hkp/engine';
import { drawEye, living } from '@hkp/eye';
import tokens from '@hkp/look/tokens.json';

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
/** What each of the two worlds gets of the page. One that gets nothing has no width or no height. */
export interface Shares {
  readonly universe: Box;
  readonly mind: Box;
}
/** How near to an edge the line has to be let go to stay there, as a share of the page. */
const EDGE = 0.14;
const SIZE = 84;

/**
 * The line between the universe and the mind, with an eye on it. It only says how the page is shared. The two worlds are
 * side by side on a wide page, and the mind is above the universe on a narrow one.
 */
export class Divide {
  readonly root = document.createElement('div');
  /** How much of the page is for the mind, from 0 to 1. */
  share = 0.42;
  want = 0.42;
  /** The one that the reader is busy with. The eye looks at it. */
  busy: 'universe' | 'mind' = 'universe';
  /** Told when the reader has shared the page in another way. */
  onshare: (() => void) | undefined;
  readonly #canvas = document.createElement('canvas');
  readonly #still = matchMedia('(prefers-reduced-motion: reduce)');
  #page: Box = { x: 0, y: 0, w: 1, h: 1 };
  #phone = false;
  #glance = 1;
  #sec = 0;
  #before = 0.42;

  constructor() {
    const { root } = this;
    root.className = 'divide';
    root.tabIndex = 0;
    root.setAttribute('role', 'separator');
    root.setAttribute(
      'aria-label',
      'The line between the universe and the mind. Drag it to give either one more room.',
    );
    this.#canvas.width = this.#canvas.height = SIZE * 2;
    root.append(this.#canvas);
    let held: { off: number; from: number; moved: boolean } | undefined;
    const along = (e: PointerEvent): number =>
      this.#phone ? e.clientY - this.#page.y : e.clientX - this.#page.x;
    root.addEventListener('pointerdown', (e) => {
      root.setPointerCapture(e.pointerId);
      held = { off: along(e) - this.#line, from: along(e), moved: false };
    });
    root.addEventListener('pointermove', (e) => {
      if (!held) return;
      if (Math.abs(along(e) - held.from) > 4) held.moved = true;
      if (!held.moved) return;
      const k = clamp((along(e) - held.off) / (this.#phone ? this.#page.h : this.#page.w));
      this.share = this.want = this.#phone ? k : 1 - k;
    });
    const up = (): void => {
      if (!held) return;
      if (held.moved) this.give(this.share < EDGE ? 0 : this.share > 1 - EDGE ? 1 : this.share);
      // a touch brings back the one that is away, or gives the whole page to the one the reader is busy with
      else if (this.want === 0 || this.want === 1) this.both();
      else this.give(this.busy === 'mind' ? 1 : 0);
      held = undefined;
      this.onshare?.();
    };
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    root.addEventListener('keydown', (e) => {
      const by = { ArrowLeft: 0.08, ArrowUp: -0.08, ArrowRight: -0.08, ArrowDown: 0.08 }[e.key];
      if (by) this.give(clamp(this.want + by));
      else if (e.key === 'Enter' || e.key === ' ')
        this.want % 1 ? this.give(this.busy === 'mind' ? 1 : 0) : this.both();
      else return;
      this.onshare?.();
      e.stopPropagation();
      e.preventDefault();
    });
  }
  /** Gives the mind this much of the page. */
  give(share: number): void {
    if (this.want > 0 && this.want < 1) this.#before = this.want;
    this.want = share;
    if (this.#still.matches) this.share = share;
  }
  /** Which of the two worlds are on the page, once the line has come to rest. */
  get shown(): 'universe' | 'mind' | 'both' {
    return this.want === 0 ? 'universe' : this.want === 1 ? 'mind' : 'both';
  }
  show(shown: 'universe' | 'mind' | 'both'): void {
    if (shown === this.shown) return;
    if (shown === 'both') this.both();
    else this.give(shown === 'mind' ? 1 : 0);
  }
  /** Shows both, as they were shared before. */
  both(): void {
    if (this.want === 0 || this.want === 1) this.give(this.#before);
  }
  /** Where the line is, from the left or from the top. */
  get #line(): number {
    return this.#phone ? this.#page.h * this.share : this.#page.w * (1 - this.share);
  }
  /** The part of the page that the two share. */
  set(page: Box, phone: boolean): Shares {
    this.#page = page;
    // half a phone each, and a little more for the universe on a desk, until the reader shares it in another way
    if (phone && !this.#phone && this.want === this.#before) this.share = this.want = this.#before = 0.48;
    this.#phone = phone;
    const at = Math.round(this.#line);
    const { x, y, w, h } = page;
    const { style } = this.root;
    this.root.classList.toggle('divide-flat', phone);
    this.root.setAttribute('aria-orientation', phone ? 'horizontal' : 'vertical');
    this.root.setAttribute('aria-valuenow', String(Math.round(this.share * 100)));
    // at an edge half of the eye would be off the page
    const inside = (v: number, most: number): number => clamp(v, SIZE * 0.36, most - SIZE * 0.36);
    if (phone) Object.assign(style, { left: `${x}px`, width: `${w}px`, top: `${y + at}px`, height: '0' });
    else Object.assign(style, { left: `${x + at}px`, height: `${h}px`, top: `${y}px`, width: '0' });
    const off = inside(at, phone ? h : w) - at;
    Object.assign(this.#canvas.style, {
      width: `${SIZE}px`,
      height: `${SIZE}px`,
      left: `${(phone ? w * 0.5 : off) - SIZE / 2}px`,
      // the tab of the pages is in the middle of the edge
      top: `${(phone ? off : h * 0.3) - SIZE / 2}px`,
    });
    this.root.classList.toggle('divide-edge', this.share === 0 || this.share === 1);
    return phone
      ? { mind: { x, y, w, h: at }, universe: { x, y: y + at, w, h: h - at } }
      : { universe: { x, y, w: at, h }, mind: { x: x + at, y, w: w - at, h } };
  }
  /** Moves on, and says whether the line has moved. */
  step(dt: number): boolean {
    this.#sec += dt;
    this.#glance = mix(this.#glance, this.busy === 'mind' ? -1 : 1, 1 - Math.exp(-dt * 6));
    if (this.share === this.want) return false;
    this.share = mix(this.share, this.want, 1 - Math.exp(-dt * 9));
    if (Math.abs(this.share - this.want) < 0.0015) this.share = this.want;
    return true;
  }
  draw(dark: boolean): void {
    const c = this.#canvas.getContext('2d')!;
    const t = tokens[dark ? 'board' : 'paper'];
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, SIZE, SIZE);
    const alive = this.#still.matches ? {} : living(this.#sec);
    drawEye(c, {
      ...{ x: SIZE / 2, y: SIZE / 2 + 2, r: SIZE * 0.36, turn: this.#phone ? 0 : this.#glance * 0.72 },
      ...alive,
      // above is the mind
      ...(this.#phone && { look: [0, this.#glance * -0.3] as const }),
      pens: {
        ink: t.ink,
        paper: t.paper,
        // on the blackboard the line is too pale for something so small
        iris: dark ? '#a88cf5' : t['sx-mind-line'],
        black: dark ? '#0a0d0c' : t.ink,
        light: dark ? t.ink : t.paper,
      },
    });
  }
}
