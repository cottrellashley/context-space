/**
 * A page about one thing. It is data, so that a new one needs no code. `read` makes one from Markdown.
 *
 * In any text, [words](go:guest-star) moves the universe to another thing, [words](go:supergiant@-100000) to one at a
 * date, in years before 2026. [words](page:neutron-star), [words](plate:integral) and [words](lesson:paths) open another
 * page, a map of lessons and a lesson. *Words* are in italics.
 */
export interface Page {
  readonly id: string;
  readonly name: string;
  /** What kind of thing it is, in a few words after the name. */
  readonly gloss?: string;
  readonly say?: string;
  /** The name of a picture in `figures`. */
  readonly figure?: string;
  /** Oldest first. They are the page's own line of dates. */
  readonly stages?: readonly Stage[];
  readonly parts?: readonly Part[];
  /** Things that it is tied to, for the foot of the page. */
  readonly ties?: readonly { readonly say: string; readonly to: string }[];
  /** The ideas that it is a way across to. */
  readonly minds?: readonly { readonly id: string; readonly name: string }[];
  /** What is not certain about it. */
  readonly note?: string;
  readonly sources?: readonly Source[];
}
export interface Stage {
  /** Years before 2026. */
  readonly at: number;
  readonly date: string;
  readonly name: string;
  readonly say: string;
  /** Another thing to go to for it, when it is not a moment of the thing itself. */
  readonly go?: string;
}
export interface Part {
  readonly title?: string;
  readonly text: readonly Block[];
}
/** A paragraph, a plain list, or something that has a line of its own on the page. */
export type Block = string | { readonly list: readonly string[] } | Placed;
export interface Placed {
  /** A simulation, a map of lessons, or a picture from `figures`. */
  readonly way: 'sim' | 'plate' | 'figure';
  readonly id: string;
  /** What to look for in it. */
  readonly words: string;
  /** Settings for a simulation. */
  readonly how?: Readonly<Record<string, string>>;
}
export interface Source {
  readonly title: string;
  readonly url: string;
}
/** A picture on a page. It is told the date in every frame while it can be seen. */
export interface Figure {
  /** The picture itself, or a line of words about the pictures beside the stages. */
  readonly el?: Element;
  /** Pictures that stand beside the stages, one for each. */
  readonly beside?: readonly Element[];
  show?(now: { readonly ago: number; readonly dark: boolean; readonly dt: number }): void;
}
