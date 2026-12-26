/** Whether a page was come to from the library, kept with its entry in the history. */
interface Come {
  readonly fromLibrary?: boolean;
}

/**
 * The address and the history behind it. The reader moves by links, by the back button and by what they do on a page. The
 * first two are heard here. The last is written here, quietly, over what the address was before.
 */
export class Way {
  #at = location.hash;

  /** `go` is called when the reader has gone somewhere. It is `cut` if the browser has shown the way there itself. */
  constructor(go: (hash: string, cut: boolean) => void) {
    const heard = (cut: boolean): void => {
      if (location.hash === this.#at) return;
      this.#at = location.hash;
      go(this.#at, cut);
    };
    // both are sent for most moves, and the first to come is the one that counts
    addEventListener('popstate', (event) => heard(event.hasUAVisualTransition === true));
    addEventListener('hashchange', () => heard(false));
    // the page looks after where it has been scrolled to, because going in to an asset does not scroll it
    history.scrollRestoration = 'manual';
  }

  /** Say in the address where the reader is now. The back button does not stop at it. */
  keep(hash: string): void {
    if (hash === this.#at) return;
    this.#at = hash;
    history.replaceState(history.state, '', hash);
  }

  /** Go on to another page. */
  push(hash: string, come: Come = {}): void {
    this.#at = hash;
    history.pushState(come, '', hash);
  }

  /** Whether the back button would lead to the library. */
  get fromLibrary(): boolean {
    return (history.state as Come | null)?.fromLibrary === true;
  }

  back(): void {
    history.back();
  }
}
