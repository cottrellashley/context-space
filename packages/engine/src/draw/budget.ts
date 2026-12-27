/** How often something may be laid down for a picture: for plates that are needed, and for those that may be needed next. */
export interface Pace {
  readonly most: number;
  readonly next: number;
}

/**
 * Keeps pictures on time. It sees how long the chip took, and says how much may be made for the next one. A fast chip
 * fills in what is missing in a few pictures, and a slow one takes more of them, but none of them is late.
 */
export class Budget {
  /** How long a picture may take, in milliseconds. */
  readonly ms: number;
  #most = 4;

  constructor(ms = 6) {
    this.ms = ms;
  }

  /** `ms` is how long a picture took, and `made` how often something was laid down for a plate in it. */
  took(ms: number, made: number): void {
    if (ms <= 0) return;
    if (ms > this.ms && made > 0) this.#most = Math.max(1, Math.floor(this.#most * 0.7));
    // only one that did all it was allowed to do tells whether there is time for more
    else if (made >= this.#most && ms < this.ms * 0.8) this.#most = Math.min(LIMIT, this.#most + 1);
  }

  get pace(): Pace {
    return { most: this.#most, next: Math.ceil(this.#most / 4) };
  }
}
const LIMIT = 24;
