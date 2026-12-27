import type { Lens } from '@hkp/core';

/** One word says what the reader looks for, and a touch on it shows what else there is to look for. */
export class LensList {
  readonly #el: HTMLElement;
  readonly #choose: (id: string) => void;
  readonly #now = button('');
  readonly #all = document.createElement('div');
  #told = '';

  constructor(el: HTMLElement, choose: (id: string) => void) {
    this.#el = el;
    this.#choose = choose;
    this.#now.className = 'now';
    this.#all.className = 'all';
    el.append(this.#now, this.#all);
    this.#open(false);
    this.#now.addEventListener('click', () => this.#open(!!this.#all.hidden));
    addEventListener('pointerdown', (e) => {
      if (!el.contains(e.target as Node)) this.#open(false);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      this.#open(false);
      this.#now.focus();
    });
  }
  #open(on: boolean): void {
    this.#all.hidden = !on;
    this.#now.setAttribute('aria-expanded', String(on));
  }
  /** Is told in every frame which lenses there are here and which one is chosen. Without any it is not there. */
  show(offered: readonly Lens[], chosen: string): void {
    const told = `${offered.map((l) => l.id).join()} ${chosen}`;
    if (told === this.#told) return;
    this.#told = told;
    this.#el.hidden = offered.length < 2;
    // a tag can be a lens as well, and then it has no name of its own here
    this.#now.textContent = offered.find((l) => l.id === chosen)?.name ?? chosen;
    this.#all.replaceChildren(
      ...offered
        .filter((l) => l.id !== chosen)
        .map((l) => {
          const b = button(l.name);
          b.addEventListener('click', () => {
            this.#open(false);
            this.#choose(l.id);
          });
          return b;
        }),
    );
  }
}
function button(text: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = text;
  return b;
}
