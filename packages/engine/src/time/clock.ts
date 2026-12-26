import { clamp, ease } from '../math/scalar.ts';
import type { Ago } from './ago.ts';
import { blend, type Tempo } from './tempo.ts';

/** How long a push takes to die away, in seconds. About what a finger expects of a phone. */
const GLIDE = 0.42;
/** Slower than this, in steps a second, a push is over. */
const STILL = 0.004;
/** Half the stretch of time that a picture stands for, in steps. */
const BLUR = 0.05;

type Motion =
  | { readonly kind: 'none' }
  | { readonly kind: 'glide'; speed: number }
  | { readonly kind: 'travel'; readonly to: Ago; readonly seconds: number; spent: number }
  | { readonly kind: 'play'; readonly speed: number; readonly until: Ago };

/**
 * The one clock. Everything on every page is drawn for the moment it shows, and for nothing else. Many stages can show
 * the time of one clock: each is told when it is set going, and it goes on once for a picture, whoever asks first.
 */
export class Clock {
  #ago: Ago;
  #pace: Tempo;
  #motion: Motion = { kind: 'none' };
  readonly #listeners = new Set<() => void>();
  /** The picture it last went on for. */
  #picture: number | undefined;
  /** The tempo of the whole, in force where the reader is close to nothing in particular. */
  readonly outer: Tempo;

  constructor(options: { tempo: Tempo; ago?: Ago }) {
    this.outer = options.tempo;
    this.#pace = options.tempo;
    this.#ago = this.#within(options.ago ?? options.tempo.first);
  }

  get ago(): Ago {
    return this.#ago;
  }

  /** The tempo in force: that of the whole, that of what the reader is close to, or some of each. */
  get pace(): Tempo {
    return this.#pace;
  }

  get moving(): boolean {
    return this.#motion.kind !== 'none';
  }

  get playing(): boolean {
    return this.#motion.kind === 'play';
  }

  /** Be told whenever it is set going, or put to another moment. */
  onMove(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** Take on the tempo of the things the reader is close to, each as far as they have gone in to it. */
  lean(towards: readonly (readonly [inner: Tempo, share: number])[]): void {
    this.#pace = towards.reduce((pace, [inner, share]) => blend(pace, inner, share), this.outer);
  }

  /** The stretch of time a picture at this moment stands for: a tenth of a step, and less where time comes to an end. */
  get span(): readonly [younger: Ago, older: Ago] {
    const step = this.#pace.stepAt(this.#ago);
    const half = Math.min(BLUR, step, this.#pace.stepAt(this.#pace.last) - step);
    return half <= 0
      ? [this.#ago, this.#ago]
      : [this.#pace.agoAt(step - half), this.#pace.agoAt(step + half)];
  }

  /** Straight to a moment. */
  set(ago: Ago): void {
    this.#motion = { kind: 'none' };
    this.#ago = this.#within(ago);
    this.#tell();
  }

  /** By a number of steps, back in time if it is more than nothing. Going back again leads to the same moment. */
  step(steps: number): void {
    this.#motion = { kind: 'none' };
    this.#move(steps);
    this.#tell();
  }

  /** Let go while moving, at this many steps a second. */
  glide(speed: number): void {
    this.#motion = Math.abs(speed) > STILL ? { kind: 'glide', speed } : { kind: 'none' };
    this.#tell();
  }

  /** Go to a moment, passing through everything between. */
  travel(to: Ago, seconds = 1.2): void {
    const goal = this.#within(to);
    this.#motion = goal === this.#ago ? { kind: 'none' } : { kind: 'travel', to: goal, seconds, spent: 0 };
    this.#tell();
  }

  /** Let time run, towards today if the speed is less than nothing. */
  play(speed = -0.35, until: Ago = speed < 0 ? this.outer.first : this.outer.last): void {
    this.#motion = { kind: 'play', speed, until: this.#within(until) };
    this.#tell();
  }

  stop(): void {
    this.#motion = { kind: 'none' };
  }

  /**
   * Let some seconds of the reader's own time pass. Says whether there is more to come. Stages that share the clock
   * name the picture they are drawing, and only the first of them moves it.
   */
  tick(seconds: number, picture?: number): boolean {
    if (picture !== undefined && picture === this.#picture) return this.moving;
    this.#picture = picture;
    const motion = this.#motion;
    switch (motion.kind) {
      case 'none':
        return false;
      case 'glide': {
        const left = Math.exp(-seconds / GLIDE);
        const before = this.#ago;
        this.#move(motion.speed * GLIDE * (1 - left));
        motion.speed *= left;
        // it is over when it has died away, or has come to an end of time
        if (Math.abs(motion.speed) < STILL || (seconds > 0 && this.#ago === before)) this.stop();
        break;
      }
      case 'travel': {
        const from = ease(motion.spent / motion.seconds);
        motion.spent += seconds;
        const to = ease(motion.spent / motion.seconds);
        if (motion.spent >= motion.seconds || from >= 1) {
          this.#ago = motion.to;
          this.stop();
          break;
        }
        // a share of what is left, so that a tempo which changes on the way does no harm
        const left = this.#pace.stepAt(motion.to) - this.#pace.stepAt(this.#ago);
        this.#move((left * (to - from)) / (1 - from));
        break;
      }
      case 'play': {
        this.#move(motion.speed * seconds);
        const arrived = motion.speed < 0 ? this.#ago <= motion.until : this.#ago >= motion.until;
        if (arrived) {
          this.#ago = motion.until;
          this.stop();
        }
        break;
      }
    }
    return this.moving;
  }

  #tell(): void {
    for (const listener of this.#listeners) listener();
  }

  #move(steps: number): void {
    if (steps !== 0) this.#ago = this.#within(this.#pace.agoAt(this.#pace.stepAt(this.#ago) + steps));
  }

  #within(ago: Ago): Ago {
    return clamp(ago, this.outer.first, this.outer.last);
  }
}
