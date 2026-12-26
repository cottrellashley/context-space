import { make } from '../make.ts';
import { heading } from '../words/names.ts';

/** Words that belong to the one after them, so that a line does not like to end with one: "Tomb" and then "of stones". */
const SMALL = /\b(a|an|and|at|by|for|from|in|of|on|or|the|to|with)$/i;
/** How much wider a name may become, in pixels, to keep such a word where it belongs. */
const WORTH = 24;

/**
 * The name under a drawing. Where there is little room for a long one it is set in two lines. Where to break it is found
 * once, when there is type to measure, so that the wider of the two is as narrow as it can be.
 */
export class Label {
  readonly element: HTMLElement;
  /** How wide it is in pixels, in one line and in two. */
  one = 0;
  two = 0;
  readonly #text: Text;

  constructor(name: string) {
    this.#text = new Text(heading(name));
    this.element = make('span', { class: 'name' }, this.#text);
  }

  measure(): void {
    const words = this.#text.data.split(/\s/);
    const range = document.createRange();
    const width = (from: number, to: number): number => {
      range.setStart(this.#text, from);
      range.setEnd(this.#text, to);
      // a little over, so that no word goes to another line for want of a part of a pixel
      return Math.ceil(range.getBoundingClientRect().width) + 1;
    };
    this.one = width(0, this.#text.length);
    this.two = this.one;
    let [least, best] = [Number.POSITIVE_INFINITY, 0];
    for (let n = 1; n < words.length; n++) {
      const first = words.slice(0, n).join(' ');
      const wide = Math.max(width(0, first.length), width(first.length + 1, this.#text.length));
      const cost = wide + (SMALL.test(first) ? WORTH : 0);
      if (cost < least) [least, best, this.two] = [cost, n, wide];
    }
    // the end of a line in the text is a space for as long as the style does not say that it is to be kept
    if (best > 0) this.#text.data = `${words.slice(0, best).join(' ')}\n${words.slice(best).join(' ')}`;
  }

  /** Put it in the middle of a room that is so many pixels wide. */
  put(room: number, broken: boolean): void {
    const width = broken ? this.two : this.one;
    this.element.classList.toggle('two', broken);
    this.element.style.width = `${width}px`;
    this.element.style.left = `${Math.round((room - width) / 2)}px`;
  }

  /** Show so many hundredths of it, from its first letter on. */
  show(much: number): void {
    this.element.style.clipPath = much === 100 ? '' : `inset(-4px ${100 - much}% -4px 0)`;
  }
}
