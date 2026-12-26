import type { Eye } from './eye.ts';
import type { PlaceId } from './places.ts';

/** Which of the things on the Earth are looked at. */
export type Lens = 'all' | 'land' | 'nations';

/**
 * Where something is found in the universe: held with what, from how far off, when, and through which lens. What is
 * left out does not matter. A name, a sentence, a way into another world and a whole life all use this one form.
 */
export interface Fit {
  /** The things that can be held when this is seen. */
  readonly with?: readonly PlaceId[];
  /** From how near to how far off the eye may be, in metres. */
  readonly high?: readonly [near: number, far: number];
  /** From when until when, in years before 2026. */
  readonly when?: readonly [from: number, until: number];
  readonly lens?: readonly Lens[];
}
/** The whole state of the universe, as far as a thing in it needs to know. */
export interface State {
  /** The one thing that is held in the middle. */
  readonly at: PlaceId;
  /** How far off the eye is, in metres. */
  readonly high: number;
  /** Years before 2026. */
  readonly ago: number;
  readonly lens: Lens;
}
export const fits = (f: Fit, s: State): boolean =>
  (!f.with || f.with.includes(s.at)) &&
  (!f.high || (s.high >= f.high[0] && s.high <= f.high[1])) &&
  (!f.when || (s.ago <= f.when[0] && s.ago >= f.when[1])) &&
  (!f.lens || f.lens.includes(s.lens));

/** Anything in the universe that has a name. It is only data, and nothing else has to change when one is added. */
export interface Asset {
  readonly id: string;
  readonly name: string;
  /** It is seen when any one of these fits. */
  readonly seen: readonly Fit[];
  /** Which comes first when there is not room for every name. */
  readonly rank: number;
  /** What a touch on it holds next. Without this, and without a place on the ground, it is only scenery. */
  readonly holds?: PlaceId;
  /** Where it is, when it is on the ground of something: in degrees, and how far off to look at it from. */
  readonly on?: PlaceId;
  readonly lon?: number;
  readonly lat?: number;
  readonly close?: number;
  readonly say?: string;
  /** Which part of the world of the mind can be entered from here. */
  readonly mind?: string;
}

/**
 * The one state: how far off, when, what is held and through which lens. Everything on the page is worked out from it,
 * and whatever stands beside the universe reads it here.
 */
export class Universe implements State {
  ago: number;
  lens: Lens = 'all';
  running = false;
  /** Something small on what is held, that the reader has touched. */
  picked: Asset | undefined;
  /** Every asset that fits the state now. */
  here: readonly Asset[] = [];
  /** How much of the page is covered by whatever stands beside the universe, in pixels. The view moves over for it. */
  readonly room = { right: 0, bottom: 0 };
  #told = '';
  readonly #watching = new Set<(u: Universe) => void>();
  constructor(
    readonly eye: Eye,
    readonly assets: readonly Asset[],
    ago: number,
  ) {
    this.ago = ago;
  }
  get at(): PlaceId {
    return this.eye.place.id;
  }
  get high(): number {
    return this.eye.high;
  }
  /** What is on the way to being held, during a journey. */
  get going(): PlaceId | undefined {
    return this.eye.trip?.to;
  }
  /** The ways from here into the world of the mind. */
  get doors(): readonly Asset[] {
    return this.here.filter((a) => a.mind);
  }
  find(id: string): Asset | undefined {
    return this.assets.find((a) => a.id === id);
  }
  look(lens: Lens): void {
    this.lens = lens;
  }
  /** Told when what is held, the lens or what is here changes, and not in every frame. Gives back a way to stop. */
  watch(fn: (u: Universe) => void): () => void {
    this.#watching.add(fn);
    return () => this.#watching.delete(fn);
  }
  /** Works out what is here. Called once in every frame, before anything is drawn. */
  settle(): void {
    this.here = this.assets.filter((a) => a.seen.some((f) => fits(f, this)));
    if (this.picked && (this.picked.on !== this.at || !this.here.includes(this.picked)))
      this.picked = undefined;
    const now = [
      this.at,
      this.going,
      this.lens,
      this.running,
      this.picked?.id,
      ...this.here.map((a) => a.id),
    ].join();
    if (now === this.#told) return;
    this.#told = now;
    for (const fn of this.#watching) fn(this);
  }
}
