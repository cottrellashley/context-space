/**
 * The asset format. An asset is one thing that can be drawn anywhere on the site: the Earth, a brain, a tangent
 * vector. It is written in two halves, so that the whole library can be known without loading a single drawing:
 *
 * - its **facts** say what it is, where it stands in the Space, how it changes, what it is made of, and who says so;
 * - its **form** says how it looks at a given moment, and what a reader can do to it.
 *
 * docs/assets.md explains the format with an example. This file is the format.
 */
import type { Pen } from '../draw/pen.ts';
import type { Placement } from '../space/placement.ts';
import type { Ago } from '../time/ago.ts';
import type { Between, Value } from '../time/curve.ts';

// ---------------------------------------------------------------------------------------------------------- sources

/** The key of a source in the library's list, such as `merdith-2021`. */
export type SourceId = string;

/** Nobody knows, or nobody has been asked. Says why it is drawn this way, and the page can say so too. */
export interface Guess {
  readonly guess: string;
}

export const guess = (why: string): Guess => ({ guess: why });

/**
 * Where a fact comes from. Every fact has one. When a source gives one part of it and another part is a guess, it is a
 * list of both: `['wilde-2001', guess('The size is that of a stone you could hold.')]`.
 */
export type From = SourceId | Guess | readonly (SourceId | Guess)[];

// ---------------------------------------------------------------------------------------------------- the three axes

/** Which world a thing belongs to. It decides the ink it is drawn in, and nothing else. */
export type Realm = 'matter' | 'life' | 'mind' | 'culture' | 'maths';

/** Where an asset stands in the Space: one entry for each axis. */
export interface Place {
  /** Scale. How tall it is in metres, for good or from moment to moment. An idea has no size, and says `null`. */
  readonly size: number | readonly (readonly [at: Ago, metres: number])[] | null;
  /** Complexity, from 0 for matter to 1 for culture. A judgement, and the same one on every page. */
  readonly complexity: number;
  /** Time. When it began, and when it ended if it has. What has no beginning says `always`. */
  readonly life: Life | 'always';
  readonly source: From;
}

export interface Life {
  readonly from: Ago;
  /** Left out for what is still here. */
  readonly to?: Ago;
  /** How many years it took to come about, counted from `from`. Left out, it is a hundredth of its life. */
  readonly rise?: number;
  /** How many years it took to go, counted up to `to`. */
  readonly fall?: number;
}

/** What about an asset can change: a name for each quantity, and its value when no state says otherwise. */
export type Values = { readonly [name: string]: Value };

/**
 * How an asset is at one point along an axis. Between two states every value goes from the one to the other, in the
 * way `between` says. A state names only what it settles.
 */
export interface State<V extends Values = Values> {
  /** Along time, years ago. Along scale, its height on the screen in pixels. Along complexity, from 0 to 1. */
  readonly at: number;
  readonly id: string;
  /** One plain sentence. It is the caption, and it is what a reader who cannot see the picture is told. */
  readonly say: string;
  readonly set: { readonly [K in keyof V]?: V[K] };
  readonly source: From;
}

/**
 * The three ways a thing can change, which are the three axes of the Space. The Earth changes through time, a drop
 * of water through scale, a pendulum through complexity. A value belongs to one axis only.
 */
export interface Changes<V extends Values = Values> {
  readonly time?: readonly State<V>[];
  readonly scale?: readonly State<V>[];
  readonly complexity?: readonly State<V>[];
  readonly between?: { readonly [K in keyof V]?: Between };
}

// ------------------------------------------------------------------------------------------------------------ parts

/** Another asset inside this one. It is a whole asset with a life of its own, and it does not know where it is. */
export interface Part<V extends Values = Values> {
  /** Its name in the address of a place, as in `earth/moon`. */
  readonly id: string;
  readonly asset: string;
  /** `made-of`: the whole could not be there before it. `inside`: it is only found there. The rules differ. */
  readonly is: 'made-of' | 'inside';
  /** A part is placed by the moment, and not by how tall the whole is on the screen. */
  readonly at: Placement | ((moment: Moment<V>) => Placement);
  /** Left out, it comes into view as the whole opens. Given, at heights of its own. See `Facts.opens`. */
  readonly opens?: readonly [from: number, to: number];
  /** Drawn before the whole and so behind it. What goes round the whole is behind it only some of the time. */
  readonly behind?: boolean | ((moment: Moment<V>) => boolean);
  /** Its size within the drawing is not its true size within the whole. */
  readonly loose?: boolean;
  /**
   * How much of it is there for what the reader has done to the whole, from 0 to 1. The Moon goes away while the Earth is
   * unrolled, because it has no place beside a map. The hand is `undefined` until the drawing of the whole has arrived.
   */
  readonly shown?: (hand: any) => number;
  /**
   * What is settled of it here, whatever its own story says. By itself the Moon shows the face that we know, and beside
   * the Earth it turns once each time it goes round. It never changes, so a picture of it that was kept stays true.
   */
  readonly set?: Values;
}

// ------------------------------------------------------------------------------------------------------------ facts

export interface Facts<V extends Values = Values> {
  /** Lower case with hyphens. It is part of addresses, so once it is out it does not change. */
  readonly id: string;
  /** As it is said within a sentence: "the Earth", "a drop of water". */
  readonly name: string;
  /** One plain sentence saying what it is. */
  readonly say: string;
  readonly realm: Realm;
  readonly place: Place;
  /** Everything about it that can change. */
  readonly values: V;
  readonly changes?: Changes<V>;
  readonly parts?: readonly Part<V>[];
  /** It opens to show its parts while it grows from the first height to the second, in pixels. */
  readonly opens?: readonly [from: number, to: number];
  /** How far the drawing reaches, in its own units: left, right, top, bottom. Left out, it is half a unit each way. */
  readonly bounds?: readonly [left: number, right: number, top: number, bottom: number];
  /** The moments that matter in its own life. Time slows to these as the reader goes in. */
  readonly stops?: readonly Ago[];
}

// ------------------------------------------------------------------------------------------------------------- form

/** What a part may be placed by. The same as what a drawing is told, less what belongs to the reader. */
export interface Moment<V extends Values = Values> {
  /** Every value as it is at this moment. */
  readonly now: V;
  readonly ago: Ago;
  /** The stretch of time the picture stands for. From far away it is long, and quick changes run together in it. */
  readonly span: readonly [younger: Ago, older: Ago];
  /** Seconds the reader has been watching. It stands still for a reader who has asked for less motion. */
  readonly seconds: number;
}

/**
 * All that a drawing is told. The picture follows from this and from nothing else: the same view always gives the
 * same picture. That is what lets the engine hold any moment, go through it either way, and keep a drawing for later.
 */
export interface View<V extends Values = Values, H = undefined, D extends Data = Data> extends Moment<V> {
  /** Its height on the screen, in CSS pixels. Say more when there is more room. */
  readonly px: number;
  /**
   * How much of it there is yet, from 0 to 1. It grows as the thing comes about, and also as the whole it is part of
   * opens to show it. A drawing answers in a way of its own: a tree branches, a city goes up house by house.
   */
  readonly presence: number;
  /** How far it has opened to show its parts, from 0 to 1. */
  readonly open: number;
  /** Where the reader has put it along the axis of complexity, from 0 to 1. */
  readonly complexity: number;
  /** What the reader has done to it. */
  readonly hand: H;
  /** Its larger data. Each is undefined until it has arrived, and the drawing has to manage without. */
  readonly data: { readonly [K in keyof D]: D[K] extends Supply<infer T> ? T | undefined : never };
}

/** Something that is fetched when it is needed. `get` gives it once it is there, and asks for it if it is not. */
export interface Supply<T = unknown> {
  get(need: { readonly ago: Ago; readonly px: number }): T | undefined;
}

export type Data = { readonly [name: string]: Supply };

/** Something a reader did to an asset, in its own units. */
export type Gesture =
  | { readonly kind: 'grab'; readonly x: number; readonly y: number }
  | {
      readonly kind: 'drag';
      readonly x: number;
      readonly y: number;
      readonly dx: number;
      readonly dy: number;
    }
  | {
      readonly kind: 'release';
      readonly x: number;
      readonly y: number;
      readonly vx: number;
      readonly vy: number;
    }
  | { readonly kind: 'tap'; readonly x: number; readonly y: number }
  | { readonly kind: 'key'; readonly key: 'left' | 'right' | 'up' | 'down' | 'enter' };

/**
 * What a reader can do to an asset. What they have done is kept in one plain value, and it changes in two ways only:
 * by a gesture, and by the passing of time in equal small steps. So it can be saved, sent on, and played again.
 */
export interface Hand<V extends Values = Values, H = unknown> {
  /** What it says beside the drawing: "Drag to turn it." */
  readonly hint: string;
  /** Before anybody has touched it. */
  readonly start: H;
  on(state: H, gesture: Gesture, moment: Moment<V>): H;
  /** What goes on by itself after a gesture, `STEP` seconds at a time. Gives back the same state when it is at rest. */
  step?(state: H, moment: Moment<V>): H;
  /** It goes on by itself from the start, before anybody has touched it. */
  readonly runs?: boolean;
  /** Whether a point is on something that can be taken hold of. Left out, all of it can. */
  over?(state: H, x: number, y: number, moment: Moment<V>): boolean;
}

/** The length of one step of `Hand.step`, in seconds. */
export const STEP = 1 / 120;

export interface Form<V extends Values = Values, H = undefined, D extends Data = Data> {
  /** Draw it, one unit tall with its middle at 0, 0. */
  draw(pen: Pen, view: View<V, H, D>): void;
  readonly hand?: Hand<V, H>;
  readonly data?: D;
  /**
   * How many drawings a second its own movement needs, while nothing else changes. 0 if it is at rest. It can depend
   * on its height on the screen, because a small thing that turns slowly needs fewer.
   */
  readonly rate?: number | ((px: number) => number);
}

export interface Asset<V extends Values = Values, H = any, D extends Data = Data> {
  readonly facts: Facts<V>;
  readonly form: Form<V, H, D>;
}

export type AnyFacts = Facts<any>;
export type AnyAsset = Asset<any, any, any>;
