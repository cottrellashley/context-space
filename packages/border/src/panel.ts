import './style.css';
import { el } from './el.ts';
import { hands } from './hands.ts';
import { RuleFoot } from './rule-foot.ts';
import { inCircle, isRule, ruleOf, rules } from './rules.ts';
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
  /** The way from what the mind is held on to the rule of it, or from a rule to the idea of whoever found it. */
  turn(on: string | undefined): (() => void) | undefined;
  readonly writer: (canvas: HTMLCanvasElement) => Writer;
  /** Opens the page about a field or a subject. */
  read(id: string): void;
  /** What else of the page may lie over it, for the names to leave free. */
  over(): Iterable<Element>;
  /** The reader touched it, so it is the one of the two that they are busy with. */
  touched(): void;
}

/** The world of the mind on a piece of the page, with hands of its own. Nothing done here moves the universe. */
export class MindPanel {
  readonly root = el('section', 'mind');
  readonly view: MindView;
  readonly #names: Writer;
  readonly #canvas = el('canvas', 'mind-draw');
  readonly #title = el('h2');
  readonly #say = el('p');
  readonly #read = el('button');
  readonly #rule = el('button');
  readonly #wider = el('button');
  /** From a rule to the mathematics that it is written with, and back. */
  readonly #uses = el('button');
  readonly #far = el('button');
  readonly #foot: RuleFoot;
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
    this.#read.type = this.#rule.type = this.#wider.type = this.#uses.type = this.#far.type = 'button';
    this.#read.textContent = 'Read about it';
    this.#far.textContent = 'The whole mind';
    this.#head.append(this.#title, this.#say, this.#read, this.#rule, this.#wider, this.#uses, this.#far);
    this.root.setAttribute('aria-label', 'The mind');
    this.view = new MindView(this.#canvas);
    const run = this.view.rules;
    this.#foot = new RuleFoot(
      () => run.knobs,
      (to) => {
        run.knobs = to;
      },
    );
    this.root.append(this.#canvas, names, this.#head, this.#foot.root);
    this.#wider.addEventListener('click', () => this.view.back());
    this.#uses.addEventListener('click', () => this.view.onchoose?.(this.#tied()?.id, false));
    this.#names = asks.writer(names);
    this.#read.addEventListener('click', () => this.view.on && asks.read(this.view.on));
    this.#rule.addEventListener('click', () => asks.turn(this.view.on)?.());
    this.#far.addEventListener('click', () => this.view.onchoose?.(undefined, true));
    this.root.addEventListener('pointerdown', () => asks.touched(), true);
    hands({
      root: this.root,
      canvas: this.#canvas,
      names: this.#names,
      view: this.view,
      touched: () => asks.touched(),
    });
  }
  #tied() {
    const rule = ruleOf(this.view.on);
    return rule && (ruleOf(rule.uses) ?? rules.find((r) => r.uses === rule.id));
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
    this.root.classList.toggle('mind-over', phone);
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
    const rule = ruleOf(on);
    const inside = isRule(on);
    this.#read.hidden = !on || inside || on === o.opened;
    this.#rule.hidden = !this.#asks.turn(on);
    const turn = rule ? 'Meet who found it' : 'Make it exact';
    if (this.#rule.textContent !== turn) this.#rule.textContent = turn;
    this.#wider.hidden = !inside;
    const up = ruleOf(rule?.of);
    const wider = up
      ? `The rule it follows: ${up.name}`
      : rule && inCircle(rule)
        ? 'All of these rules'
        : 'All of mathematics';
    if (this.#wider.textContent !== wider) this.#wider.textContent = wider;
    const tied = this.#tied();
    this.#uses.hidden = !tied;
    const uses = tied ? `${rule?.uses ? 'It uses' : 'What uses it'}: ${tied.name}` : '';
    if (this.#uses.textContent !== uses) this.#uses.textContent = uses;
    this.#far.hidden = inside || look.m < 1.2;
    this.#foot.show(rule);
    const here = this.root.getBoundingClientRect();
    const last = [...this.#head.children].findLast((e) => !(e as HTMLElement).hidden)!;
    this.view.room(
      last.getBoundingClientRect().bottom - here.y + 10,
      this.#foot.root.offsetHeight + 10,
      28 + (Number.parseFloat(getComputedStyle(this.root).getPropertyValue('--map-over')) || 0),
    );
    this.root.classList.toggle('mind-rule', !!rule);
    const boxes = [...this.#head.children, this.#foot.root, ...this.#asks.over()].map((e) => {
      const b = e.getBoundingClientRect();
      return { x: b.x - here.x - 6, y: b.y - here.y - 3, w: b.width + 12, h: b.height + 6 };
    });
    this.#names.draw(labels, boxes, { w: this.#w, h: this.#h, ...o });
  }
}
