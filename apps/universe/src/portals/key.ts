/** One line of the key: a kind of land, or an idea, and where a touch on it leads. */
export interface Entry {
  readonly name: string;
  readonly idea: string;
  /** What fills its small square, if the land is coloured for it. */
  readonly fill?: string;
}

/** Says what the colours stand for, with only those that are on the Earth at the date. */
export class Key {
  readonly #el: HTMLElement;
  readonly #open: (idea: string) => void;
  #told = '';

  constructor(el: HTMLElement, open: (idea: string) => void) {
    this.#el = el;
    this.#open = open;
  }
  /** Is told in every frame. Without any it is not there. */
  show(entries: readonly Entry[], picked: string | undefined): void {
    const told = `${entries.map((e) => `${e.name}${e.fill ?? ''}`).join()} ${picked ?? ''}`;
    if (told === this.#told) return;
    this.#told = told;
    this.#el.hidden = !entries.length;
    // where all of them lead to one idea, none of them stands out
    const one = new Set(entries.map((e) => e.idea)).size > 1;
    this.#el.replaceChildren(
      ...entries.map((e) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = e.name;
        b.setAttribute('aria-pressed', String(one && e.idea === picked));
        if (e.fill) {
          const square = document.createElement('i');
          square.style.background = e.fill;
          b.prepend(square);
        }
        b.addEventListener('click', () => this.#open(e.idea));
        return b;
      }),
    );
  }
}
