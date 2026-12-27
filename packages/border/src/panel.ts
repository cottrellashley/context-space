import './style.css';
import { type Label, MindView, type Note } from './view.ts';

/** Whoever draws the names of the universe draws these as well, so that all names look alike. */
export interface Writer {
  draw(
    names: readonly Label[],
    keep: readonly { x: number; y: number; w: number; h: number }[],
    o: { w: number; h: number; dpr: number; ink: string; paper: string; dt: number },
  ): void;
  at(x: number, y: number): (() => void) | undefined;
}
export interface PanelAsks {
  readonly writer: (canvas: HTMLCanvasElement) => Writer;
  /** Opens the page about a field or a subject. */
  read(id: string): void;
  /** What else of the page may lie over it, for the names to leave free. */
  over(): Iterable<Element>;
  /** The reader touched it, so it is the one of the two that they are busy with. */
  touched(): void;
}
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, name = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.className = name;
  return e;
};

/** The world of the mind on a piece of the page, with hands of its own. Nothing done here moves the universe. */
export class MindPanel {
  readonly root = el('section', 'mind');
  readonly view: MindView;
  readonly #names: Writer;
  readonly #canvas = el('canvas', 'mind-draw');
  readonly #title = el('h2');
  readonly #say = el('p');
  readonly #read = el('button');
  readonly #far = el('button');
  readonly #head = el('div', 'mind-head');
  readonly #asks: PanelAsks;
  #w = 0;
  #h = 0;

  constructor(asks: PanelAsks) {
    this.#asks = asks;
    const names = el('canvas', 'mind-names');
    names.setAttribute('aria-hidden', 'true');
    this.#canvas.tabIndex = 0;
    this.#canvas.setAttribute(
      'aria-label',
      'The mind. Drag to move over it, and pinch or scroll to come closer or go further away.',
    );
    this.#read.type = this.#far.type = 'button';
    this.#read.textContent = 'Read about it';
    this.#far.textContent = 'The whole mind';
    this.#head.append(this.#title, this.#say, this.#read, this.#far);
    this.root.setAttribute('aria-label', 'The mind');
    this.root.append(this.#canvas, names, this.#head);
    this.view = new MindView(this.#canvas);
    this.#names = asks.writer(names);
    this.#read.addEventListener('click', () => this.view.on && asks.read(this.view.on));
    this.#far.addEventListener('click', () => this.view.onchoose?.(undefined, true));
    this.root.addEventListener('pointerdown', () => asks.touched(), true);
    this.#hands();
  }
  /** Where it lies on the page, in pixels. */
  place(
    b: { readonly x: number; readonly y: number; readonly w: number; readonly h: number },
    phone: boolean,
  ): void {
    this.root.hidden = b.w < 2 || b.h < 2;
    if (this.root.hidden) return;
    [this.#w, this.#h] = [b.w, b.h];
    Object.assign(this.root.style, {
      left: `${b.x}px`,
      top: `${b.y}px`,
      width: `${b.w}px`,
      height: `${b.h}px`,
    });
    this.root.classList.toggle('mind-small', b.w < 480);
    this.view.set({ w: b.w, h: b.h, phone });
  }
  step(dt: number): void {
    this.view.step(dt);
  }
  /** `opened` is the field or subject that a page is open about. */
  draw(o: {
    dark: boolean;
    dpr: number;
    dt: number;
    ink: string;
    paper: string;
    opened: string | undefined;
    notes: readonly Note[];
  }): void {
    if (this.root.hidden) return;
    const labels = this.view.draw(o);
    const { name, say } = this.view.words;
    if (this.#title.textContent !== name) this.#title.textContent = name;
    if (this.#say.textContent !== say) this.#say.textContent = say;
    const { on, look } = this.view;
    this.#read.hidden = !on || on === o.opened;
    this.#far.hidden = look.m < 1.2;
    const here = this.root.getBoundingClientRect();
    const boxes = [...this.#head.children, ...this.#asks.over()].map((e) => {
      const b = e.getBoundingClientRect();
      return { x: b.x - here.x - 6, y: b.y - here.y - 3, w: b.width + 12, h: b.height + 6 };
    });
    this.#names.draw(labels, boxes, { w: this.#w, h: this.#h, ...o });
  }

  #hands(): void {
    const on = this.#canvas;
    const points = new Map<number, { x: number; y: number; sx: number; sy: number; moved: boolean }>();
    let pinch = 0;
    const at = (e: MouseEvent): [number, number] => {
      const b = this.root.getBoundingClientRect();
      return [e.clientX - b.x, e.clientY - b.y];
    };
    on.addEventListener('pointerdown', (e) => {
      on.setPointerCapture(e.pointerId);
      const [x, y] = at(e);
      points.set(e.pointerId, { x, y, sx: x, sy: y, moved: false });
      pinch = 0;
    });
    on.addEventListener('pointermove', (e) => {
      const p = points.get(e.pointerId);
      if (!p) return;
      const [x, y] = at(e);
      const [dx, dy] = [x - p.x, y - p.y];
      if (Math.hypot(x - p.sx, y - p.sy) > 5) p.moved = true;
      [p.x, p.y] = [x, y];
      if (points.size === 1) {
        if (p.moved) this.view.drag(dx, dy);
        return;
      }
      const [a, b] = [...points.values()] as [typeof p, typeof p];
      a.moved = b.moved = true;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      this.view.drag(dx / 2, dy / 2);
      if (pinch) this.view.zoom(pinch / d, (a.x + b.x) / 2, (a.y + b.y) / 2);
      pinch = d;
    });
    const up = (e: PointerEvent): void => {
      const p = points.get(e.pointerId);
      points.delete(e.pointerId);
      pinch = 0;
      if (!p || p.moved || e.type !== 'pointerup' || points.size) return;
      const to = this.#names.at(p.x, p.y);
      if (to) to();
      else this.view.tap(p.x, p.y);
    };
    on.addEventListener('pointerup', up);
    on.addEventListener('pointercancel', up);
    on.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.#asks.touched();
        const by = Math.max(-140, Math.min(140, e.deltaY * (e.deltaMode ? 24 : 1)));
        this.view.zoom(Math.exp(by * (e.ctrlKey ? 0.012 : 0.0028)), ...at(e));
      },
      { passive: false },
    );
    on.addEventListener('keydown', (e) => {
      const by = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
      if (by) this.view.drag(by[0]!, by[1]!);
      else if (e.key === '+' || e.key === '=') this.view.zoom(0.75, this.#w / 2, this.#h / 2);
      else if (e.key === '-') this.view.zoom(1.33, this.#w / 2, this.#h / 2);
      else if (e.key === 'Escape') this.view.back();
      else return;
      // the universe has the same keys, and they were meant for this
      e.stopPropagation();
      e.preventDefault();
    });
  }
}
