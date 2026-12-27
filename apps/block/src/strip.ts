import { clamp, mix } from '@hkp/engine';
import { act, el, write } from './el.ts';
import type { Moment, Story } from './moments.ts';

/**
 * A story as a line of moments. Each one is a step from the last, whether it took a day or a billion years, so the dots
 * stand equally far apart. The mark is where the universe is now. A hand on it moves the date of everything on the screen.
 */
export class Strip {
  readonly root = el('div', 'strip');
  readonly #line = el('div', 'strip-line');
  readonly #mark = el('i', 'strip-mark');
  readonly #date = el('p', 'strip-date');
  readonly #name = el('h2', '');
  readonly #say = el('p', '');
  readonly #before: HTMLButtonElement;
  readonly #after: HTMLButtonElement;
  readonly #back: string;
  readonly #on: string;
  /** How near is as good as there. */
  readonly #fine: number;
  readonly #go: (m: Moment) => void;
  #story: Story | undefined;
  #dots: HTMLButtonElement[] = [];
  #at = -9;
  /** The moment that is told now, which is the last one that has happened. */
  now: Moment | undefined;

  constructor(
    date: (ago: number) => void,
    go: (m: Moment) => void,
    [back, on, fine]: readonly [back: string, on: string, fine: number] = [
      'What came before',
      'What changes next',
      0,
    ],
  ) {
    [this.#back, this.#on, this.#fine] = [back, on, fine];
    this.#go = go;
    this.#before = act('', 'strip-step', () => this.#step(-1));
    this.#after = act('', 'strip-step strip-next', () => this.#step(1));
    this.#line.append(this.#mark);
    this.root.append(
      this.#line,
      this.#date,
      this.#name,
      this.#say,
      el('div', 'strip-steps', this.#before, this.#after),
    );
    let tug = false;
    const to = (e: PointerEvent): void => {
      const box = this.#line.getBoundingClientRect();
      date(this.#ago(clamp((e.clientX - box.left) / box.width)));
    };
    this.#line.addEventListener('pointerdown', (e) => {
      if (e.target instanceof HTMLButtonElement) return;
      this.#line.setPointerCapture(e.pointerId);
      tug = true;
      to(e);
    });
    this.#line.addEventListener('pointermove', (e) => tug && to(e));
    for (const its of ['pointerup', 'pointercancel'])
      this.#line.addEventListener(its, () => {
        tug = false;
      });
  }
  #step(by: number): void {
    const m = this.#story?.list[clamp(this.#at + by, 0, this.#story.list.length - 1)];
    if (m) this.#go(m);
  }
  #ago(part: number): number {
    const { list } = this.#story!;
    const p = part * (list.length - 1);
    const i = Math.min(list.length - 2, Math.floor(p));
    return mix(list[i]!.ago, list[i + 1]!.ago, p - i);
  }
  show(story: Story | undefined, ago: number): void {
    this.root.hidden = !story;
    if (!story) {
      this.#story = undefined;
      this.now = undefined;
      return;
    }
    const { list } = story;
    if (this.#story?.of !== story.of || this.#story.list[0] !== list[0]) {
      this.#story = story;
      this.#at = -9;
      for (const d of this.#dots) d.remove();
      this.#dots = list.map((m, i) => {
        const b = act('', 'strip-dot', () => this.#go(m));
        b.title = `${m.name}, ${m.date}`;
        b.setAttribute('aria-label', b.title);
        b.style.left = `${(i / (list.length - 1)) * 100}%`;
        return b;
      });
      this.#line.append(...this.#dots);
    }
    // a moment has come when its date has, give or take how finely the date is known
    const i = list.findLastIndex((m) => m.ago >= ago - Math.max(this.#fine, 0.003, ago * 1e-6));
    const next = list[i + 1];
    const part = i < 0 ? 0 : next ? i + clamp((list[i]!.ago - ago) / (list[i]!.ago - next.ago)) : i;
    this.#mark.style.left = `${(part / (list.length - 1)) * 100}%`;
    if (i === this.#at) return;
    this.#at = i;
    const m = list[i];
    this.now = m;
    this.#dots.forEach((d, k) => {
      d.dataset.been = String(k <= i);
    });
    write(this.#date, m ? m.date : `before ${list[0]!.date}`);
    write(this.#name, m?.name ?? 'Before any of it');
    write(this.#say, m?.say ?? 'Nothing that is told here has happened yet.');
    this.#before.hidden = i < 1;
    this.#after.hidden = !next;
    if (i > 0) this.#before.replaceChildren(el('i', '', this.#back), list[i - 1]!.name);
    if (next) this.#after.replaceChildren(el('i', '', this.#on), next.name);
  }
}
