/**
 * What a thing is made of, one size after another. `@hkp/nature` keeps them as data, in steps.json: a new thing that a
 * reader can go into needs a step there, and a line in looks.ts that says how it is drawn.
 */
export interface Step {
  readonly id: string;
  readonly name: string;
  readonly say: string;
  readonly sure: string;
  readonly level: string;
  /** How wide one is, in metres: the least and the most. */
  readonly across: readonly [number, number];
  readonly parts: readonly {
    readonly of: string;
    readonly many: readonly [number, number];
    /** The part that the reader comes to. */
    readonly way?: boolean;
  }[];
}
