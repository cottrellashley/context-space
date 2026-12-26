import { type AnyFacts, Clock, ease, type Library, type Now, presenceOf } from '@hkp/engine';
import type { LibraryAddress } from '../address.ts';
import { AGES, WHOLE } from '../ages.ts';
import { surfaceButton } from '../controls/surface.ts';
import type { Course } from '../controls/time-line.ts';
import { make } from '../make.ts';
import { atRest, type Rest } from '../rest.ts';
import { Figure } from './figure.ts';
import { Label } from './label.ts';
import { inOrder, ORDERS, type Order } from './order.ts';
import { Press } from './press.ts';
import { type Place, type Setting, set } from './setting.ts';

/** The ten ages, as the line of time shows them on this page. */
export const AGES_COURSE: Course = { tempo: WHOLE, marks: AGES, named: true };

/** Where a drawing is on the screen: its middle, and how many pixels there are to a unit of it. */
export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly px: number;
}

interface Item {
  readonly facts: AnyFacts;
  readonly figure: Figure;
  readonly element: HTMLLIElement;
  readonly link: HTMLAnchorElement;
  readonly label: Label;
  /** How wide the room is that it has been given, in pixels. */
  room: number;
  /** How much of the name is there, in hundredths, or GONE. It is kept so that a name is only changed when it has to be. */
  much: number;
}

export interface LibraryPageOptions {
  /** Called after every picture. */
  readonly onPicture: () => void;
  /** Called when the page has come to rest somewhere else, so that the address can say so. */
  readonly onRest: () => void;
  /** The reader has chosen a drawing. */
  readonly onOpen: (id: string) => void;
}

/** Between one drawing and the next, and under them, in pixels. */
const GAP = { narrow: 18, wide: 34 };
const UNDER = { narrow: 50, wide: 58 };
/** How much more there is under them for the second line of a name. The style has the same. */
const SECOND = 18;
/** The tallest a drawing is, however few there are. */
const TALLEST = 156;
/** Neither the name nor anything of the drawing is there. */
const GONE = -1;

/**
 * Every asset there is, on one page and with one clock. Each keeps its place whatever the moment is. What was not there
 * yet goes in its own way, and leaves the paper bare.
 */
export class LibraryPage {
  readonly element: HTMLElement;
  readonly clock = new Clock({ tempo: WHOLE });
  readonly press: Press;
  /** When the page has been set, and the drawings that it begins with are here. */
  readonly ready: Promise<unknown>;
  readonly #items: Map<string, Item>;
  readonly #list: HTMLUListElement;
  readonly #title: HTMLElement;
  readonly #orders: readonly HTMLButtonElement[];
  readonly #rest: Rest;
  #order: Order = 'size';
  /** The moment the names were last set for. */
  #ago = -1;

  constructor(library: Library, { onPicture, onRest, onOpen }: LibraryPageOptions) {
    this.#rest = atRest(onRest);
    this.#items = new Map(
      library.ids.map((id, i) => {
        const facts = library.facts(id);
        // spread over the beat by the golden section, so that no two that are neighbours fall together
        const figure = new Figure(library, id, (i * 0.618) % 1);
        const label = new Label(facts.name);
        const open = (event: MouseEvent): void => {
          // a reader who asks for another tab gets one
          if (event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          onOpen(id);
        };
        const link = make('a', { href: `#${id}`, on: { click: open } }, figure.canvas, label.element);
        return [id, { facts, figure, element: make('li', {}, link), link, label, room: 0, much: Number.NaN }];
      }),
    );
    this.#orders = ORDERS.map((order) =>
      make('button', { type: 'button', on: { click: () => this.#reorder(order) } }, order),
    );
    this.#title = make(
      'header',
      { class: 'title' },
      surfaceButton().element,
      make('h1', {}, 'The library'),
      make('p', { class: 'lede' }, 'Everything drawn so far, at one moment of time.'),
      make(
        'p',
        { class: 'orders', role: 'group', 'aria-label': 'In order of' },
        make('i', {}, 'In order of'),
        ...this.#orders,
      ),
    );
    this.#list = make('ul', { class: 'shelf' });
    this.element = make('main', { class: 'library', id: 'library' }, this.#title, this.#list);
    const items = [...this.#items.values()];
    this.press = new Press(
      this.clock,
      items.map((item) => item.figure),
      (now) => {
        this.#turn(now);
        onPicture();
      },
    );
    for (const item of items) this.press.watch(item.element, item.figure);
    this.#arrange();
    // the drawings are set by how wide their names are, so nothing is set until there is type to measure
    const begin = (): void => {
      for (const { label } of items) label.measure();
      this.#set();
      new ResizeObserver(() => this.#set()).observe(this.element);
    };
    this.ready = document.fonts
      .load('15px "TS Caps"')
      .then(begin, begin)
      .then(() => {
        const first = items.filter(({ element }) => element.getBoundingClientRect().top < innerHeight);
        return Promise.allSettled(first.map(({ facts }) => library.load(facts.id)));
      });
  }

  /** The state of the page, for its address. */
  get address(): LibraryAddress {
    const { ago } = this.clock;
    return {
      page: 'library',
      ago: ago === 0 ? undefined : ago,
      order: this.#order === 'size' ? undefined : this.#order,
    };
  }

  /** Be as an address says. */
  go({ ago = 0, order = 'size' }: LibraryAddress): void {
    this.clock.set(ago);
    if (order !== this.#order) {
      this.#order = order;
      this.#arrange();
      this.#set();
    }
    this.press.wake();
  }

  /** Where a drawing is on the screen now, for going in to it and for coming back. */
  spotOf(id: string): Spot | undefined {
    const item = this.#items.get(id);
    if (!item || item.figure.px === 0) return undefined;
    const box = item.element.getBoundingClientRect();
    const { x, y } = middleOf(item, item.figure.px);
    return { x: box.left + x, y: box.top + y, px: item.figure.px };
  }

  /** Bring all of a drawing on to the screen, if it is not on it. */
  reveal(id: string): void {
    this.#items.get(id)?.element.scrollIntoView({ block: 'nearest' });
  }

  /**
   * Where a drawing is that the reader has chosen. Whoever has the page read out can choose one that is not on the
   * screen, and it is brought there first, because nothing that is out of sight is drawn.
   */
  chosen(id: string): Spot | undefined {
    const spot = this.spotOf(id);
    if (!spot || (spot.y > 0 && spot.y < innerHeight)) return spot;
    this.reveal(id);
    return this.spotOf(id);
  }

  linkOf(id: string): HTMLAnchorElement | undefined {
    return this.#items.get(id)?.link;
  }

  /** What has been going on in a small drawing, for it to go on from there when it is large. */
  handOf(id: string): unknown {
    const world = this.#items.get(id)?.figure.world;
    return world?.handOf(world.root);
  }

  /** While a drawing is large, it is not in its place. */
  hide(id: string, hidden: boolean): void {
    this.#items.get(id)?.element.classList.toggle('away', hidden);
  }

  // --------------------------------------------------------------------------------------------------------- setting it

  #reorder(order: Order): void {
    if (order === this.#order) return;
    this.#order = order;
    this.element.classList.add('moving');
    this.#arrange();
    this.#set();
    setTimeout(() => this.element.classList.remove('moving'), 900);
    this.#rest.stir();
  }

  /** The order on the page is the order in the document too, for whoever goes through it with the keyboard. */
  #arrange(): void {
    const all = [...this.#items.values()];
    const sorted = inOrder(
      all.map((item) => item.facts),
      this.#order,
    );
    this.#list.append(...sorted.map((facts) => this.#items.get(facts.id)!.element));
    this.#orders.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(ORDERS[i] === this.#order));
    });
  }

  #set(): void {
    const width = this.#list.clientWidth;
    if (width === 0) return;
    const wide = width >= 620;
    const beside = width >= 940;
    const items = [...this.#list.children].map((element) => this.#itemOf(element));
    const sorts = items.map(({ facts, label }) => ({ bounds: reach(facts), name: label }));
    const title = this.#title.getBoundingClientRect();
    const put = (unit: number): Setting =>
      set(sorts, {
        width,
        unit,
        gap: wide ? GAP.wide : GAP.narrow,
        under: wide ? UNDER.wide : UNDER.narrow,
        second: SECOND,
        ...(beside ? { corner: { width: title.width + 40, height: title.height - 20 } } : {}),
      });
    // as large as it can be with everything on one screen, and if there is too much for that the page is scrolled
    const foot = Number.parseFloat(getComputedStyle(this.element).paddingBottom);
    const room = innerHeight - foot - (beside ? 28 : title.height + 28);
    const usual = wide ? 92 : Math.min(Math.max(width / 4, 70), 92);
    let [low, high] = [usual, TALLEST];
    if (put(high).height <= room) low = high;
    else
      for (let i = 0; i < 12; i++) {
        const middle = (low + high) / 2;
        if (put(middle).height <= room) low = middle;
        else high = middle;
      }
    const setting = put(low);
    for (const [i, item] of items.entries()) this.#place(item, setting.places[i]!);
    this.#list.style.height = `${setting.height}px`;
    this.press.wake();
  }

  /** Put one drawing where it has been set: its room on the page, its canvas, and its name in the middle under it. */
  #place(item: Item, { x, foot, width, px, broken }: Place): void {
    const { element, figure, label } = item;
    const [, , top, bottom] = reach(item.facts);
    const height = Math.round((bottom - top) * px);
    item.room = width;
    element.style.width = `${width}px`;
    element.style.height = `${height}px`;
    element.style.transform = `translate(${x}px, ${foot - height}px)`;
    label.put(width, broken);
    const middle = middleOf(item, px);
    figure.put(px, middle.x, middle.y);
  }

  #itemOf(element: Element): Item {
    return this.#items.get(element.firstElementChild!.getAttribute('href')!.slice(1))!;
  }

  // ------------------------------------------------------------------------------------------------------ as time passes

  #turn({ ago, pace }: Now): void {
    if (ago === this.#ago) return;
    this.#ago = ago;
    this.#rest.stir();
    for (const item of this.#items.values()) {
      const presence = presenceOf(item.facts.place.life, ago, pace);
      // the name is set letter by letter once there is something to be named
      const much = presence === 0 ? GONE : Math.round(ease(presence, 0.3, 0.95) * 100);
      if (much === item.much) continue;
      item.much = much;
      item.label.show(Math.max(much, 0));
      item.element.classList.toggle('missing', much === GONE);
    }
  }
}

/** How far a drawing reaches, in its own units: left, right, top, bottom. */
const reach = (facts: AnyFacts): readonly [number, number, number, number] =>
  facts.bounds ?? [-0.5, 0.5, -0.5, 0.5];

/** Where the middle of a drawing is within its room, in pixels. */
function middleOf({ facts, room }: Item, px: number): { x: number; y: number } {
  const [left, right, top] = reach(facts);
  return { x: room / 2 - ((left + right) / 2) * px, y: -top * px };
}
