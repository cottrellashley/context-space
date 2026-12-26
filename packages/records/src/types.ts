import type { LonLat, Orbit, Unit } from './ground.ts';

/** How far we can trust something. Without it, the source says so plainly. */
export type Sure = 'likely' | 'guess';

/**
 * A place. A name is another record, and the place is wherever that one is: a city, a ship, or a person whose household
 * somebody belongs to.
 */
export type At =
  | string
  | {
      readonly on: string;
      readonly point: LonLat;
      /** The states in `history/data/borders` whose land this is. */
      readonly borders?: readonly string[];
    }
  | { readonly round: 'sun'; readonly orbit: Orbit }
  | { readonly from: 'sun'; readonly toward: LonLat; readonly away: readonly [number, Unit] }
  | { readonly everywhere: true };

/** Where something was for a time. Between two stays it is on the way from the one to the other. */
export interface Stay {
  readonly at: At;
  /** A date or a span, in EDTF. Left out, it is the whole life of the record. */
  readonly when?: string;
  /** Places that the way here goes through. They are for drawing it, and nobody wrote them down. */
  readonly via?: readonly LonLat[];
  readonly by?: string;
  readonly title?: string;
  readonly say?: string;
  readonly sure?: Sure;
  readonly source?: string;
}

/** A tie to another record. It is written once, on one of the two, and can be read from both. */
export interface Link {
  /** `there` means that it was present, so the other record was at this one's place and time. */
  readonly as: 'there' | 'about' | 'held by' | 'out of';
  readonly to: string;
  readonly when?: string;
  readonly sure?: Sure;
  readonly source?: string;
}

/** Anything that has a time, a place, or neither but is held by something that has. */
export interface Entry {
  readonly id: string;
  /** A word from `lenses.json`. It chooses a lens and a mark, and nothing in the reader depends on it. */
  readonly kind: string;
  readonly name: string;
  readonly say?: string;
  readonly when?: string;
  readonly where?: readonly Stay[];
  /** The dates of its stays have no year, and come round again in every one. */
  readonly repeats?: 'year';
  readonly links?: readonly Link[];
  /** How large it is, in metres across. */
  readonly size?: number;
  /** The widest view, in metres, and the longest stretch of time, in years, in which it is still worth showing. */
  readonly matters: { readonly across: number; readonly over: number };
  /** Where the map puts it. Its scale comes from `size`. */
  readonly map?: { readonly region: string; readonly complexity: number };
  /** The best date and width of view to arrive at. */
  readonly arrive?: { readonly when: string; readonly across: number };
  /** More than 1 lets time run faster past it, and less than 1 slower. */
  readonly pace?: number;
  readonly same?: Readonly<Record<string, string>>;
  readonly note?: string;
  readonly source: string;
}

export interface Lens {
  readonly id: string;
  readonly name: string;
  readonly kinds?: readonly string[];
}
export interface Source {
  readonly title: string;
  readonly url: string;
}
