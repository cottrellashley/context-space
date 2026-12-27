/** What the pages tell about the one that is open. */
export interface View {
  /** Its address among them, such as `tangent-vectors` or `plate-geometry`. */
  readonly view: string;
  readonly title: string;
  /** The subject that it belongs to, by the name that it has in the mind as well. */
  readonly subject: string | undefined;
}
/** Something in the universe that is found by its name, beside what is found in the pages. */
export interface More {
  readonly title: string;
  readonly sub: string;
  readonly go: () => void;
}
/** The pages were there first and are a site of their own. This is the door that they leave open for the universe. */
interface Door {
  open(view: string): void;
  find(): void;
  /** Where on the page the map belongs, in its own pixels, and how wide it is there at rest. */
  /** It is there once the lessons are. */
  slot?(): { readonly right: number; readonly top: number; readonly rest: number };
  more?: (words: string) => readonly More[];
}
declare global {
  interface Window {
    pages?: Door;
  }
}
export interface SiteAsks {
  /** The reader went from the universe to a page, from one page to another, or back to the universe. */
  turned(view: View | undefined, before: View | undefined): void;
  more(words: string): readonly More[];
  surface(): void;
}
/** An address of a page, behind the one of the universe. */
const HEAD = '#pages/';
const ICONS = {
  // as they are drawn on the pages
  brand:
    '<circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" stroke-width="1.2"/><g fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 7.2C9 7.4 13.2 9 15.8 11.2"/><path d="M4.2 16.8C9 16.6 13.2 15 15.8 12.8"/><path d="M3.4 12H14.4"/><path d="M8.36 13.01L10.2 12L8.36 10.99"/></g><circle cx="17.4" cy="12" r="2.1" fill="currentColor"/>',
  find: '<circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M15 15L20.5 20.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  surface:
    '<circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 3.8A8.2 8.2 0 0 1 12 20.2Z" fill="currentColor"/>',
};
/** The bar at the top, and the pages under it. The bar is the same whether the universe or a page is open. */
export class Site {
  readonly #asks: SiteAsks;
  readonly #frame = document.createElement('iframe');
  readonly #root: HTMLElement;
  #door: Door | undefined;
  #view: View | undefined;
  #coming: Promise<Door> | undefined;

  constructor(root: HTMLElement, asks: SiteAsks) {
    this.#root = root;
    this.#asks = asks;
    for (const [id, icon] of Object.entries(ICONS))
      for (const svg of document.querySelectorAll(`.bar [data-icon="${id}"]`)) svg.innerHTML = icon;
    this.#frame.id = 'pages';
    this.#frame.title = 'The pages';
    this.#frame.inert = true;
    for (const a of document.querySelectorAll<HTMLAnchorElement>('.bar a'))
      a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (a.dataset.nav && a.dataset.nav !== 'map') this.open(a.dataset.nav);
        else this.close();
      });
    document.querySelector('#find')!.addEventListener('click', () => this.find());
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).matches?.('input, textarea')) return;
      if (e.key === '/') this.find();
      else if (e.key === 'b') asks.surface();
      else return;
      e.preventDefault();
    });
    this.#mark();
    // they are fetched once the universe has had its start, so that the first of them opens at once
    setTimeout(() => void this.#load(), 6000);
  }

  get view(): View | undefined {
    return this.#view;
  }
  /** Where the map belongs on the page that is open. */
  get slot(): ReturnType<NonNullable<Door['slot']>> | undefined {
    return this.#view && this.#door?.slot?.();
  }
  /** Which page an address leads to. */
  static read(link: string): string | undefined {
    return link.startsWith(HEAD) ? link.slice(HEAD.length) : undefined;
  }

  /** Opens a page. It is a step of its own for the browser, unless the reader came to it by one. */
  open(view: string, came = false): void {
    if (!came && this.#view?.view !== view) history.pushState(null, '', HEAD + view);
    void this.#load().then((door) => door.open(view));
  }
  close(came = false): void {
    if (!this.#view) return;
    const before = this.#view;
    this.#view = undefined;
    this.#mark();
    if (!came) history.pushState(null, '', location.pathname);
    this.#asks.turned(undefined, before);
  }
  find(): void {
    void this.#load().then((door) => {
      this.#root.dataset.find = 'true';
      this.#frame.inert = false;
      this.#frame.focus();
      door.find();
    });
  }

  #mark(): void {
    const { view } = this.#view ?? {};
    const on = !view ? 'map' : view === 'library' || view === 'books' ? view : 'plates';
    for (const a of document.querySelectorAll<HTMLElement>('.bar [data-nav]'))
      if (a.dataset.nav === on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    document.title = this.#view?.title ?? 'The Human Knowledge Project';
    this.#root.toggleAttribute('data-reads', !!view);
    this.#frame.inert = !view && !this.#root.dataset.find;
  }
  #load(): Promise<Door> {
    this.#coming ??= new Promise((ready) => {
      const f = this.#frame;
      f.src = '/?framed#none';
      f.addEventListener('load', () => {
        const inside = f.contentWindow!;
        const door = inside.pages!;
        door.more = (words) => this.#asks.more(words);
        const open = (): void => {
          this.#door = door;
          ready(door);
        };
        inside.addEventListener('pages:view', (e) => this.#came((e as CustomEvent<View | null>).detail));
        inside.addEventListener('pages:find', () => {
          delete this.#root.dataset.find;
          this.#mark();
          if (!this.#view) document.querySelector<HTMLElement>('#find')!.focus({ preventScroll: true });
        });
        inside.addEventListener('pages:surface', () => this.#asks.surface());
        this.wear();
        // the lessons are fetched after the page itself
        if (door.slot) open();
        else inside.addEventListener('pages:ready', open, { once: true });
      });
      this.#root.append(f);
    });
    return this.#coming;
  }
  /** A page is there now, by a link on another or because it was asked for. */
  #came(view: View | null): void {
    if (!view) {
      // the front page is the universe, and so is whatever no page has the name of
      if (this.#view) this.close();
      else this.#asks.turned(undefined, undefined);
      return;
    }
    const before = this.#view;
    this.#view = view;
    history.replaceState(history.state, '', HEAD + view.view);
    this.#mark();
    this.#asks.turned(view, before);
  }
  /** Paper or blackboard, as the universe has it. */
  wear(): void {
    const inside = this.#frame.contentDocument?.documentElement;
    if (inside) inside.dataset.surface = document.documentElement.dataset.surface!;
  }
}
