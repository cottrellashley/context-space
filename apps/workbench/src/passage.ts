import { ease } from '@hkp/engine';
import type { AssetPage } from './asset/page.ts';
import type { TimeLine } from './controls/time-line.ts';
import { AGES_COURSE, type LibraryPage, type Spot } from './library/page.ts';

/** How long it takes to go in, and to come out again, in seconds. */
const IN = 0.85;
const OUT = 0.7;

/**
 * Going in to an asset, and coming out again, as one movement. The small drawing grows until it fills the screen, the
 * library goes by on every side as it would if the reader had gone up to it, and the line of time is drawn out until the
 * life of this one thing is as long as all of time was.
 */
export class Passage {
  readonly #library: LibraryPage;
  readonly #page: AssetPage;
  readonly #line: TimeLine;
  #finish: (() => void) | undefined;

  constructor(library: LibraryPage, page: AssetPage, line: TimeLine) {
    this.#library = library;
    this.#page = page;
    this.#line = line;
  }

  /** The page has been opened with its drawing as small as it is in the library. */
  in(spot: Spot, done: () => void): void {
    const page = this.#page;
    this.#line.turnTo(page.course);
    this.#begin();
    this.#follow(spot, 1, (u) => {
      this.#line.share = ease(u);
    });
    this.#finish = () => {
      page.stage.go('', { fill: page.fill(page.fit), seconds: 0 });
      this.#clear();
      done();
    };
    page.stage.go('', { fill: page.fill(page.fit), seconds: IN });
  }

  /** Back to where it is in the library, and to the moment that the library shows. */
  out(spot: Spot, done: () => void): void {
    const page = this.#page;
    const { camera } = page.stage;
    this.#line.turnTo(AGES_COURSE);
    this.#begin();
    page.stage.go('', { fill: page.fill(spot.px), seconds: OUT });
    const far = Math.min(1, Math.log(camera.frame.px / spot.px) / Math.log(page.fit / spot.px));
    page.clock.travel(this.#library.clock.ago, OUT * 0.9);
    this.#follow(spot, far, (u) => {
      this.#line.share = ease(1 - u);
    });
    this.#finish = () => {
      this.#clear();
      done();
    };
  }

  /** Be at the end of it at once. */
  end(): void {
    const finish = this.#finish;
    this.#finish = undefined;
    finish?.();
  }

  #begin(): void {
    this.#library.element.classList.add('passed');
    this.#page.element.classList.add('arriving');
  }

  #clear(): void {
    this.#library.element.classList.remove('passed');
    this.#library.element.removeAttribute('style');
    this.#page.element.classList.remove('arriving');
    this.#page.element.style.removeProperty('--come');
    this.#page.view.style.translate = '';
  }

  /**
   * At every picture, put the library where it would be if it had grown with the drawing. `far` is how far in the reader is
   * to begin with, from 0 for the library to 1 for the page.
   */
  #follow(spot: Spot, far: number, also: (u: number) => void): void {
    const page = this.#page;
    const { camera } = page.stage;
    const { element } = this.#library;
    const box = element.getBoundingClientRect();
    const middle = page.middle;
    const most = page.fit / spot.px;
    element.style.transformOrigin = `${spot.x - box.left}px ${spot.y - box.top}px`;
    const off = page.stage.onPicture(() => {
      const by = camera.frame.px / spot.px;
      const u = Math.min(1, Math.max(0, Math.log(by) / Math.log(most) / far));
      // the point that stays where it is while everything grows is the same for the drawing and for the library
      const left = Math.min(1, Math.max(0, (most - by) / (most - 1)));
      const x = (spot.x - middle.x) * left;
      const y = (spot.y - middle.y) * left;
      page.view.style.translate = `${x}px ${y}px`;
      element.style.transform = `translate(${middle.x + x - spot.x}px, ${middle.y + y - spot.y}px) scale(${by})`;
      element.style.opacity = String(1 - ease(u, 0.05, 0.6));
      page.element.style.setProperty('--come', String(ease(u, 0.55, 1)));
      also(u);
      if (!camera.flying) {
        off();
        // the picture is still being made, so what follows waits until it is
        queueMicrotask(() => this.end());
      }
    });
  }
}
