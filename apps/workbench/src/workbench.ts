import type { Library } from '@hkp/engine';
import {
  type Address,
  type AssetAddress,
  type LibraryAddress,
  readAddress,
  writeAddress,
} from './address.ts';
import { sayAge } from './ages.ts';
import { AssetPage } from './asset/page.ts';
import { TimeLine } from './controls/time-line.ts';
import { AGES_COURSE, LibraryPage } from './library/page.ts';
import { make, say } from './make.ts';
import { Passage } from './passage.ts';
import { Way } from './way.ts';
import { heading } from './words/names.ts';

/** The moment that the first run through time begins at. Before the first stars there is nothing to be seen. */
const FIRST = 13.6e9;
/** How long it takes, in seconds, and how long it is put off for drawings that are late, in milliseconds. */
const BEGINNING = 8;
const PATIENCE = 2500;

/**
 * The whole of it: the library, one asset at a time over it, and the line of time that they share. It knows which page is
 * in front and how to get from the one to the other. What is on a page is the page's own business.
 */
export class Workbench {
  readonly library: Library;
  readonly shelf: LibraryPage;
  readonly line = new TimeLine();
  readonly #root: HTMLElement;
  readonly #way: Way;
  /** Read out by a screen reader when something is put in it. */
  readonly #voice = make('p', { class: 'voice', 'aria-live': 'polite' });
  readonly #quiet = matchMedia('(prefers-reduced-motion: reduce)');
  #page: AssetPage | undefined;
  #passage: Passage | undefined;

  constructor(root: HTMLElement, library: Library) {
    this.#root = root;
    this.library = library;
    this.shelf = new LibraryPage(library, {
      onPicture: () => {
        if (!this.#page) this.line.show();
      },
      onRest: () => {
        if (!this.#page) this.#way.keep(writeAddress(this.shelf.address));
      },
      onOpen: (id) => this.#enter(id),
    });
    root.append(make('div', { class: 'under' }, this.shelf.element), this.line.element, this.#voice);
    this.#way = new Way((hash, cut) => this.#to(this.#read(hash), cut));
    // heard before the picture hears it, which has a use of its own for one of these keys
    const key = (event: KeyboardEvent): void => {
      root.classList.add('keyed');
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const sideways = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
      if (event.key === ' ' && !(event.target as Element).closest('a, button')) this.line.run.turn();
      // in the library nothing else has a use for these two, and the line is a long way from the drawings by the keys
      else if (!(this.#page ? this.#page.key(event) : sideways && this.line.key(event))) return;
      event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener('keydown', key, { capture: true });
    document.addEventListener('pointerdown', () => root.classList.remove('keyed'), { capture: true });

    const address = this.#read(location.hash);
    if (address.page === 'library') {
      this.#front(undefined);
      this.shelf.go(address);
      if (!location.hash && !this.#quiet.matches) this.#begin();
    } else this.#to(address, true);
  }

  /** Whoever comes with no more than the address of the workbench is shown first how it all came to be. */
  async #begin(): Promise<void> {
    const { clock, ready } = this.shelf;
    clock.set(FIRST);
    await Promise.race([ready, new Promise((patience) => setTimeout(patience, PATIENCE))]);
    // unless they have done something themselves by now
    if (!this.#page && clock.ago === FIRST && !clock.moving) this.line.run.sweep(BEGINNING);
  }

  /** The asset that is in front, for whoever has a script that looks at it. */
  get page(): AssetPage | undefined {
    return this.#page;
  }

  #read(hash: string): Address {
    return readAddress(hash, (id) => this.library.has(id));
  }

  /** The reader has chosen a drawing in the library. */
  #enter(id: string): void {
    this.#way.keep(writeAddress(this.shelf.address));
    this.#way.push(`#${id}`, { fromLibrary: true });
    this.#to({ page: 'asset', id }, false);
  }

  /** The reader is done with an asset. The library is where they came from, or it is a page further on. */
  #leave(): void {
    if (this.#passage) return;
    if (this.#way.fromLibrary) {
      this.#way.back();
      return;
    }
    const { address } = this.shelf;
    this.#way.push(writeAddress(address));
    this.#to(address, false);
  }

  #to(address: Address, cut: boolean): void {
    this.#passage?.end();
    if (address.page === 'library') this.#toLibrary(address, cut || this.#quiet.matches);
    else if (this.#page?.id === address.id) this.#page.go(address);
    else this.#toAsset(address, cut || this.#quiet.matches);
  }

  #toLibrary(address: LibraryAddress, cut: boolean): void {
    const page = this.#page;
    this.shelf.go(address);
    if (!page) return;
    this.#root.classList.remove('within');
    this.shelf.reveal(page.id);
    this.shelf.press.calm();
    this.shelf.press.proof();
    const spot = this.shelf.spotOf(page.id);
    const done = (): void => {
      this.#passage = undefined;
      this.#page = undefined;
      page.end();
      this.shelf.hide(page.id, false);
      this.#front(undefined);
      this.shelf.linkOf(page.id)?.focus({ preventScroll: true });
    };
    if (cut || !spot) {
      done();
      return;
    }
    this.shelf.hide(page.id, true);
    this.#passage = new Passage(this.shelf, page, this.line);
    this.#passage.out(spot, done);
  }

  #toAsset(address: AssetAddress, cut: boolean): void {
    this.#page?.end();
    const spot = cut || this.#page ? undefined : this.shelf.chosen(address.id);
    const page = new AssetPage({
      library: this.library,
      address,
      ago: this.shelf.clock.ago,
      onPicture: () => {
        if (this.#page === page) this.line.show();
      },
      onRest: () => {
        if (this.#page === page && !this.#passage) this.#way.keep(writeAddress(page.address));
      },
      onLeave: () => this.#leave(),
      tell: (words) => say(this.#voice, words),
    });
    // it is read before the line of time, as the library is
    this.line.element.before(page.element);
    this.#page = page;
    if (!spot || address.at) {
      page.open();
      this.#front(page);
    } else {
      const { seconds } = this.shelf.press.now;
      // the library holds still while it goes by, so that all the time there is goes into the one drawing that is looked at
      this.shelf.press.calm();
      page.open({ px: spot.px, seconds, hand: this.shelf.handOf(address.id) });
      this.shelf.hide(address.id, true);
      this.#passage = new Passage(this.shelf, page, this.line);
      this.#passage.in(spot, () => {
        this.#passage = undefined;
        this.#front(page);
      });
      this.line.hold(page.stage, page.course);
    }
    page.view.focus({ preventScroll: true });
  }

  /** One page is in front now, and the other is put away. */
  #front(page: AssetPage | undefined): void {
    this.#root.classList.toggle('within', page !== undefined);
    if (page) {
      this.shelf.press.halt();
      this.shelf.hide(page.id, false);
      this.line.hold(page.stage, page.course);
      document.title = `${heading(page.facts.name)}, from the library`;
    } else {
      this.shelf.press.run();
      this.line.hold(this.shelf.press, AGES_COURSE, sayAge);
      document.title = 'The library';
    }
  }
}
