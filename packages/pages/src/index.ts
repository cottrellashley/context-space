import { clamp } from '@hkp/engine';
import type { Found, Way } from './contents.ts';
import { el } from './el.ts';
import { figures } from './figures/index.ts';
import type { Shown } from './site.ts';
import { type Asks, link, written } from './text.ts';
import type { Block, Figure, Page } from './types.ts';
import { pages } from './written.ts';

export type { Found } from './contents.ts';
export { addressesIn, linksIn, read } from './markdown.ts';
export type { Block, Figure, Page, Part, Placed, Source, Stage } from './types.ts';

/** The lessons are a large part of the page, so they come when one is asked for. */
const site = () => import('./site.ts');
const about = () => import('./contents.ts');

/** What the page needs from the world. It knows nothing else about it. */
export interface SideAsks {
  /** Goes to a thing, and to a date if one is given. */
  go(id: string, ago?: number): void;
  /** Asks for another page, or for none. Whoever keeps the state of the world answers with `turn`. */
  page(id: string | null): void;
  /** A plain page for something that nobody has written about yet. */
  read?(id: string): Promise<Page | undefined> | Page | undefined;
  /** The things in the world that these words find, for the contents. Only those with a page, the best first. */
  find?(words: string): readonly Found[];
  /** What the reader is with in the world now, if there is a page about it. */
  here?(): Found | undefined;
  /** Goes across to an idea. Without it, no way across is offered. */
  cross?(idea: string): void;
}
export interface SideState {
  readonly ago: number;
  readonly dark: boolean;
  /** Seconds since the last time. */
  readonly dt: number;
}
/** Shut, only its name, beside the world, or nearly all of the screen. */
export type SideSize = 'shut' | 'small' | 'open' | 'whole';
/** What the history of the browser keeps of the page at each step. */
interface Kept {
  readonly scroll?: number;
  readonly size?: SideSize;
  /** How many steps the reader has taken since the page was opened. */
  readonly deep: number;
}
const kept = (): Kept | undefined => (history.state as { side?: Kept } | null)?.side;

/** What takes the whole page as soon as it is opened. */
const LARGE = /^(contents$|(contents|lesson|plate):)/;
/** The pages of the site itself. They are about no one thing in the world, so they stay when the reader picks one. */
const SITE = /^(contents|subject|lesson|plate)(?::(.+))?$/;

export class SidePage {
  /** How many pixels of the world it covers, now. */
  readonly room = { right: 0, bottom: 0 };
  readonly #root: HTMLElement;
  readonly #asks: SideAsks;
  readonly #page = el('section', 'side');
  readonly #head = el('header', 'side-head');
  readonly #body = el('div', 'side-body');
  /** The tab at the side, while the page is shut. */
  readonly #tab = el('button', 'side-tab', 'Library');
  readonly #back: HTMLButtonElement;
  readonly #still = matchMedia('(prefers-reduced-motion: reduce)');
  /** What is open, or on its way. */
  #open: string | undefined;
  /** How the page was before the step that is being taken, and how it should be after going back. */
  #left: Kept | undefined;
  #return: Kept | undefined;
  #size: SideSize = 'shut';
  #covers = 0;
  /** What is written on the page now. */
  #here: string | undefined;
  /** Everything on the page that moves. */
  #figures: Figure[] = [];
  #shown: Shown[] = [];
  readonly #wider: HTMLButtonElement;
  readonly #library = link('Library', 'plain', () => this.open('contents'));
  /** Where this page is among the others, under the head. It does not scroll away. */
  readonly #path = el('nav', 'side-path');
  /** What is around it, beside it when there is room. */
  readonly #rail = el('div', 'side-around');
  readonly #box = el('input', 'side-find');
  readonly #found = el('div', 'side-found');
  #marks: { at: number; el: HTMLElement }[] = [];
  #reached = -2;
  #asked = 0;
  #coming = false;
  #wish: SideSize | undefined;
  /** How many things are still on their way to the page, and where to be on it when they have come. */
  #waits = 0;
  #seek = 0;
  #from: HTMLElement | undefined;
  /** Told when it has opened, shut or turned, and when there was no such page. */
  onchange: (() => void) | undefined;

  constructor(root: HTMLElement, asks: SideAsks) {
    this.#root = root;
    this.#asks = asks;
    this.#back = link('Back', 'plain', () => this.back());
    const grip = el('button', 'side-grip');
    grip.type = 'button';
    grip.setAttribute('aria-label', 'Make the page larger or smaller');
    grip.addEventListener('click', () => this.size(this.#size === 'open' ? 'whole' : 'open'));
    this.#wider = link('Full page', 'plain', () => this.size(this.#size === 'whole' ? 'open' : 'whole'));
    this.#wider.classList.add('side-wider');
    this.#head.append(
      grip,
      this.#back,
      this.#library,
      this.#box,
      this.#wider,
      link('Close', 'plain', () => this.close()),
    );
    this.#path.setAttribute('aria-label', 'Where this page is');
    this.#found.setAttribute('aria-live', 'polite');
    this.#found.hidden = true;
    this.#page.append(this.#head, this.#path, el('div', 'side-main', this.#rail, this.#body, this.#found));
    this.#finds();
    this.#page.setAttribute('aria-label', 'Page');
    this.#page.tabIndex = -1;
    this.#page.hidden = true;
    this.#tab.type = 'button';
    this.#tab.addEventListener('click', () => this.open('contents'));
    root.append(this.#page, this.#tab);
    this.#page.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        // the first press only puts away what was found
        if (this.#box.value) this.#look('');
        else this.close();
      }
      // the world has keys of its own
      e.stopPropagation();
    });
    this.#drag();
    for (const its of ['wheel', 'pointerdown', 'keydown'])
      this.#body.addEventListener(its, () => (this.#seek = 0), { passive: true });
  }

  /** Whether somebody has written a page about it. A lesson and a map are asked for as `lesson:paths` and `plate:integral`. */
  has(id: string): boolean {
    return pages.has(id);
  }
  /** What is open, or nothing. */
  get opened(): string | undefined {
    return this.#open;
  }
  /** Whether the page stays as it is when the reader picks something. Then it is about no one thing in the world. */
  get stays(): boolean {
    return SITE.test(this.#open ?? '');
  }
  open(id: string): void {
    this.#leave();
    this.#asks.page(id);
  }
  close(): void {
    this.#leave();
    this.#asks.page(null);
  }
  back(): void {
    if (kept()?.deep) history.back();
  }
  /** Shows this page, or none. It is told by whoever keeps the state of the world, whatever the reason. */
  turn(id: string | null | undefined): void {
    if ((id ?? undefined) === this.#open) return;
    this.#leave();
    if (this.#size === 'shut' && !this.#coming) this.#from = document.activeElement as HTMLElement;
    this.#open = id ?? undefined;
    if (id) void this.#turnTo(id);
    else this.#shut();
  }
  /**
   * A step is being taken. It keeps where the reader was on the page with the step they leave, and gives what the next one
   * should have as its state.
   */
  step(): { readonly side: Kept } {
    this.#return = undefined;
    this.#leave();
    const { deep } = kept() ?? { deep: 0 };
    const was = this.#left!;
    this.#left = undefined;
    history.replaceState({ ...(history.state as object | null), side: { ...was, deep } }, '');
    const next = { deep: was.size === 'shut' ? 0 : deep + 1 };
    this.#back.hidden = !next.deep;
    return { side: next };
  }
  /** The reader went back, or forward, and the world has followed. The page is put as it was at that step. */
  came(): void {
    this.#left = undefined;
    const to = kept();
    this.#back.hidden = !to?.deep;
    if (this.#coming) this.#return = to;
    else if (this.#open) this.#put(to);
  }
  size(size: SideSize): void {
    // a page that is still on its way opens at the size that was asked for
    if (this.#coming) this.#wish = size;
    if (size === 'shut') this.close();
    else if (this.#size !== 'shut') this.#set(size);
  }

  #go(id: string, ago?: number): void {
    this.#leave();
    // and the reader wants to see where they went
    if (this.#size === 'whole') this.#set('open');
    this.#asks.go(id, ago);
  }
  /** Keeps how the page is, before anything of it changes. */
  #leave(): void {
    if (this.#left) return;
    this.#left = { scroll: this.#body.scrollTop, size: this.#size, deep: 0 };
    // if it is a step, it is taken at once
    queueMicrotask(() => {
      this.#left = undefined;
    });
  }
  #put(to: Kept | undefined): void {
    if (to?.size && to.size !== 'shut') this.#set(to.size);
    const scroll = to?.scroll ?? 0;
    this.#body.scrollTop = scroll;
    this.#seek = this.#waits ? scroll : 0;
  }
  #shut(): void {
    // what is still on its way does not open after this
    this.#asked++;
    this.#coming = false;
    this.#set('shut');
    if (this.#from?.isConnected) this.#from.focus({ preventScroll: true });
    this.onchange?.();
  }

  async #turnTo(id: string): Promise<void> {
    const asked = ++this.#asked;
    this.#coming = true;
    this.#wish = undefined;
    // everything that the page needs is fetched before the old one goes
    const make = await this.#make(id).catch(() => undefined);
    // another was asked for while this one was on its way
    if (asked !== this.#asked) return;
    this.#coming = false;
    const to = this.#return;
    this.#return = undefined;
    if (!make) {
      // there is no such page, so what was open stays
      this.#open = this.#size === 'shut' ? undefined : this.#here;
      this.onchange?.();
      return;
    }
    const large = LARGE.test(id);
    // a reader who goes from page to page keeps the size they chose
    const stays = this.#size === 'whole';
    this.#look('');
    this.#clear();
    this.#here = id;
    const name = make.put();
    this.#page.setAttribute('aria-label', name);
    this.#stand(id, name, make.way);
    this.#page.toggleAttribute('data-large', large);
    this.#set(this.#wish ?? (large || stays ? 'whole' : 'open'));
    this.#put(to);
    if (!to) this.#page.focus({ preventScroll: true });
    this.onchange?.();
  }
  /** Fetches what an address opens, and gives back the way to put it on the page, which tells its name. */
  async #make(id: string): Promise<{ put(): string; way: Way | undefined } | undefined> {
    const asks = this.#links();
    // a page can be read without the list of subjects, if that does not come
    const around = about()
      .then((a) => a.way(id, asks))
      .catch(() => undefined);
    const [, way, what] = SITE.exec(id) ?? [];
    if (way) {
      const it = await this.#fromSite(way, what, asks);
      return (
        it && {
          way: await around,
          put: () => {
            this.#shown = [it];
            this.#body.replaceChildren(it.el);
            return it.name;
          },
        }
      );
    }
    const own = pages.has(id);
    const page = (await pages.get(id)?.()) ?? (await this.#asks.read?.(id));
    if (!page) return undefined;
    const wanted = [
      page.figure,
      ...(page.parts ?? []).flatMap((p) =>
        p.text.map((t) => (typeof t === 'object' && 'way' in t && t.way === 'figure' ? t.id : undefined)),
      ),
    ].filter((f) => f !== undefined);
    const made = new Map(await Promise.all(wanted.map(async (f) => [f, await figures[f]?.()] as const)));
    return {
      way: await around,
      put: () => {
        this.#write(page, (f) => made.get(f)?.(), own);
        return page.name;
      },
    };
  }
  /** Says where the page is, and puts what is around it at its side. */
  #stand(id: string, name: string, way: Way | undefined): void {
    const top = id === 'contents';
    this.#library.toggleAttribute('data-here', top);
    this.#path.hidden = top;
    this.#path.replaceChildren(
      ...(way?.steps ?? []).map((s) =>
        el(
          'span',
          'side-step',
          s.open ? link(s.name, 'plain', () => this.open(s.open!)) : s.name,
          el('span', 'side-slash', ' / '),
        ),
      ),
      el('span', 'side-this', name),
    );
    this.#rail.replaceChildren(...(way?.rail ? [way.rail] : []));
    const now = this.#rail.querySelector<HTMLElement>('[aria-current]');
    this.#rail.scrollTop = 0;
    if (now)
      requestAnimationFrame(() => (this.#rail.scrollTop = now.offsetTop - this.#rail.clientHeight / 2));
  }
  /** The search is at the head of every page. What it finds lies over the page until one is chosen. */
  #finds(): void {
    this.#box.type = 'search';
    this.#box.placeholder = 'Find';
    this.#box.setAttribute('aria-label', 'Find anything in the library');
    this.#box.addEventListener('input', () => this.#look(this.#box.value));
    this.#box.addEventListener('focus', () => this.#size === 'small' && this.#set('open'));
    this.#box.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.#found.querySelector('button')?.click();
    });
  }
  #look(text: string): void {
    if (this.#box.value !== text) this.#box.value = text;
    const asked = text.trim().length > 1;
    if (!asked) {
      this.#found.hidden = true;
      this.#found.replaceChildren();
      return;
    }
    about()
      .then((a) => a.find(text, this.#links(), this.#asks.find))
      .then(
        (list) => {
          // the reader has typed on
          if (this.#box.value !== text) return;
          this.#found.replaceChildren(list);
          this.#found.hidden = false;
          this.#found.scrollTop = 0;
        },
        () => undefined,
      );
  }
  async #fromSite(way: string, what = '', asks: Asks): Promise<(Shown & { name: string }) | undefined> {
    if (way === 'contents')
      return what ? (await about()).field(what, asks) : (await about()).front(asks, this.#asks.here?.());
    if (way === 'subject') return (await about()).subject(what, asks);
    if (way === 'lesson') return (await site()).lesson(what, asks);
    const from = this.#here;
    return (await site()).plate(what, asks, from?.startsWith('lesson:') ? from.slice(7) : undefined);
  }
  #clear(): void {
    for (const it of this.#shown) it.stop?.();
    this.#shown = [];
    this.#figures = [];
    this.#waits = 0;
    this.#marks = [];
    this.#reached = -2;
    this.#here = undefined;
  }
  #links(): Asks {
    return {
      go: (id, ago) => this.#go(id, ago),
      open: (id) => this.open(id),
    };
  }
  /** A place on the page for something that comes from the site, filled when it has come. */
  #place(ask: Promise<Shown | undefined>, words = ''): HTMLElement {
    const here = el('div', 'side-place', ...(words ? [el('p', 'side-caption', words)] : []));
    this.#waits++;
    ask.then(
      (it) => {
        if (!here.isConnected) return;
        this.#waits--;
        if (!it) return;
        this.#shown.push(it);
        here.replaceWith(it.el);
        // a simulation takes its full height a moment later
        if (this.#seek) requestAnimationFrame(() => requestAnimationFrame(() => this.#reseek()));
      },
      () => words && here.append(el('p', 'side-caption', 'It did not load.')),
    );
    return here;
  }
  /** A page that the reader comes back to grows as its parts arrive, and they should end where they left it. */
  #reseek(): void {
    if (!this.#seek) return;
    this.#body.scrollTop = this.#seek;
    if (!this.#waits) this.#seek = 0;
  }
  #block(b: Block, make: (id: string) => Figure | undefined): Node {
    const asks = this.#links();
    if (typeof b === 'string') return el('p', '', written(b, asks));
    if ('list' in b) return el('ul', 'side-list', ...b.list.map((t) => el('li', '', written(t, asks))));
    if (b.way === 'sim')
      return this.#place(
        site().then((s) => s.simIn(b.id, b.words, b.how)),
        b.words,
      );
    if (b.way === 'plate')
      return this.#place(
        site().then((s) => s.plateIn(b.id, b.words, asks)),
        b.words,
      );
    const figure = make(b.id);
    if (figure) this.#figures.push(figure);
    return el('figure', '', ...(figure?.el ? [figure.el] : []), el('figcaption', '', written(b.words, asks)));
  }

  #write(page: Page, make: (id: string) => Figure | undefined, own: boolean): void {
    const main = page.figure ? make(page.figure) : undefined;
    if (main) this.#figures.push(main);
    const asks = this.#links();
    const p = (text: string, name = ''): HTMLElement => el('p', name, written(text, asks));
    const out: Node[] = [el('h1', '', page.name)];
    if (page.gloss) out.push(el('p', 'side-gloss', page.gloss));
    if (page.say) out.push(p(page.say, 'side-say'));
    const beside = main?.beside;
    if (main?.el && !beside) out.push(main.el);
    if (page.stages?.length) {
      const list = el('ol', beside ? 'side-stages side-drawn' : 'side-stages');
      page.stages.forEach((s, i) => {
        const b = el('button', '', ...(beside?.[i] ? [beside[i]] : []));
        b.type = 'button';
        const name = el('span', 'side-name', s.name);
        b.append(el('span', 'side-words', el('span', 'side-date', s.date), name, el('span', '', s.say)));
        b.addEventListener('click', () => this.#go(s.go ?? page.id, s.at));
        list.append(el('li', '', b));
        this.#marks.push({ at: s.at, el: b });
      });
      out.push(list);
      if (beside && main?.el) out.push(main.el);
    }
    for (const part of page.parts ?? []) {
      if (part.title) out.push(el('h2', '', part.title));
      out.push(...part.text.map((t) => this.#block(t, make)));
    }
    // a page about a subject goes on with what the list of subjects says of it
    if (own) out.push(this.#place(about().then((a) => a.more(page.id, asks))));
    if (page.ties?.length) {
      out.push(el('h2', '', 'Tied to'));
      out.push(
        ...page.ties.map((t) =>
          el(
            'p',
            'side-tie',
            link(t.say, 'go', () => asks.go(t.to)),
          ),
        ),
      );
    }
    if (page.minds?.length && this.#asks.cross) {
      for (const m of page.minds)
        out.push(
          el(
            'p',
            'side-cross',
            'Into the mind: ',
            link(m.name, 'mind', () => {
              if (this.#phone) this.#set('small');
              this.#asks.cross!(m.id);
            }),
          ),
        );
    }
    const foot = el('footer', 'side-foot');
    if (page.note) foot.append(p(page.note));
    if (page.sources?.length) {
      foot.append(el('h2', '', 'Sources'));
      foot.append(
        el(
          'ul',
          '',
          ...page.sources.map((s) => {
            const a = el('a', '', s.title);
            a.href = s.url;
            a.target = '_blank';
            a.rel = 'noopener';
            return el('li', '', a);
          }),
        ),
      );
    }
    if (foot.childNodes.length) out.push(foot);
    this.#body.replaceChildren(...out);
  }

  get #phone(): boolean {
    return this.#root.clientWidth <= 720 && this.#root.clientHeight > this.#root.clientWidth * 0.8;
  }
  #set(size: SideSize): void {
    this.#size = size;
    this.#page.dataset.size = size;
    // for the world around it, which has less room for its own words
    this.#root.dataset.page = size;
    this.#tab.hidden = size !== 'shut';
    this.#wider.textContent = size === 'whole' ? 'Beside the universe' : 'Full page';
    if (size !== 'shut') this.#page.hidden = false;
  }
  /** How much it should cover when it has come to rest. */
  #goal(): number {
    const [w, h] = [this.#root.clientWidth, this.#root.clientHeight];
    if (this.#size === 'shut') return 0;
    if (this.#phone)
      return this.#size === 'small' ? 92 : this.#size === 'open' ? Math.round(h * 0.56) : h - 84;
    // a strip of the world stays, wide enough for the mini-map, unless that leaves too little to read on
    if (this.#size === 'whole') return w < 960 ? w : w - 360;
    return Math.min(420, Math.round(w * 0.46));
  }
  show({ ago, dark, dt }: SideState): void {
    if (this.#page.hidden) return;
    const goal = this.#goal();
    const phone = this.#phone;
    const was = this.#covers;
    const k = this.#still.matches ? 1 : 1 - Math.exp(-dt * 9);
    this.#covers = this.#held ?? (Math.abs(goal - was) < 0.5 ? goal : was + (goal - was) * k);
    if (this.#size === 'shut' && this.#covers < 0.5) {
      this.#covers = 0;
      this.#page.hidden = true;
      this.#clear();
      this.#body.replaceChildren();
    }
    this.room.right = phone ? 0 : this.#covers;
    this.room.bottom = phone ? this.#covers : 0;
    this.#root.style.setProperty('--side-right', `${this.room.right.toFixed(1)}px`);
    this.#root.style.setProperty('--side-bottom', `${this.room.bottom.toFixed(1)}px`);
    this.#page.toggleAttribute('data-phone', phone);
    // it slides as one sheet, so that its lines are not set again in every frame
    const full = Math.max(goal, this.#covers, this.#size === 'shut' ? was : 0);
    this.#page.style.setProperty(phone ? 'height' : 'width', `${full.toFixed(0)}px`);
    this.#page.style.removeProperty(phone ? 'width' : 'height');
    const off = (full - this.#covers).toFixed(1);
    this.#page.style.transform = Number(off) ? (phone ? `translateY(${off}px)` : `translateX(${off}px)`) : '';
    let reached = -1;
    this.#marks.forEach((m, i) => {
      if (ago <= m.at * (m.at > 0 ? 1.000001 : 0.999999) + 1e-4) reached = i;
    });
    if (reached !== this.#reached) {
      this.#reached = reached;
      this.#marks.forEach((m, i) => {
        if (i === reached) m.el.setAttribute('aria-current', 'step');
        else m.el.removeAttribute('aria-current');
      });
    }
    for (const f of this.#figures) f.show?.({ ago, dark, dt: this.#still.matches ? 0 : dt });
  }

  /** On a phone the head of the page is a handle. */
  #held: number | undefined;
  #drag(): void {
    let from: { y: number; covers: number; t: number } | undefined;
    this.#head.addEventListener('pointerdown', (e) => {
      if (!this.#phone || (e.target as Element).closest('.side-link, .side-find')) return;
      from = { y: e.clientY, covers: this.#covers, t: e.timeStamp };
    });
    addEventListener('pointermove', (e) => {
      if (!from) return;
      const by = from.y - e.clientY;
      if (this.#held === undefined && Math.abs(by) < 6) return;
      this.#held = clamp(from.covers + by, 0, this.#root.clientHeight - 84);
    });
    const end = (e: PointerEvent): void => {
      if (!from) return;
      const by = from.y - e.clientY;
      const quick = by / Math.max(1, e.timeStamp - from.t);
      from = undefined;
      if (this.#held === undefined) return;
      const h = this.#root.clientHeight;
      const at = (this.#held + quick * 180) / h;
      this.#held = undefined;
      // the touch that ends a drag is not a press of the handle
      this.#head.addEventListener('click', (c) => c.stopPropagation(), { capture: true, once: true });
      setTimeout(() => this.#head.click(), 0);
      this.size(at < 0.08 ? 'shut' : at < 0.33 ? 'small' : at < 0.74 ? 'open' : 'whole');
    };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  }
}
