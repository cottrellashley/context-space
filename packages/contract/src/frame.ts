import type { LengthText } from './length.ts';
import type { MomentText } from './moment.ts';
import type { Point, Quat, Vec3 } from './place.ts';
import type { SourceRef } from './record.ts';
import type { Keys, Track } from './track.ts';

/**
 * A place that other places are told in: the universe, the Milky Way, the Solar System, the Earth, a plate of its
 * crust, a town, a cell. Each sits in a larger one, and moves in it. So a street keeps the same numbers while the
 * Earth goes round the Sun, and nothing has to be counted in metres from the middle of the universe.
 *
 * The axes: z is north, or straight up where a frame stands on a globe. x is the way to longitude 0, or east where it
 * stands on a globe.
 */
export interface Frame {
  readonly id: string;
  readonly name: string;
  /** The frame it sits in. Only the universe sits in none. */
  readonly in: string | null;
  /** A globe is told in longitude, latitude and height. Everything else in x, y and z. */
  readonly kind: 'space' | 'globe';
  /** For a globe: its radius at the equator and at the poles, in metres. */
  readonly radii?: readonly [equator: number, pole: number];
  /** The widest view that is still about this frame. Wider than that, the view is told in the one round it. */
  readonly across: LengthText;
  /** When there is such a place. Before that, a view of it goes to the frame round it. */
  readonly time?: readonly [from: MomentText | null, to: MomentText | null];
  /** Where its middle is in the frame round it. */
  readonly move?: Move;
  /** How it is turned there. */
  readonly turn?: Turn;
  /** Distances inside it are multiplied by this. It is how the universe grows. Things in it keep their size. */
  readonly stretch?: Track;
  /** The star that lights everything inside it. */
  readonly lamp?: Lamp;
  readonly sources?: readonly SourceRef[];
}

export type Move =
  | { readonly kind: 'still'; readonly at: Point }
  | Orbit
  /** Places at moments, worked out beforehand. Between them it goes smoothly. */
  | { readonly kind: 'keys'; readonly keys: readonly (readonly [MomentText, Vec3])[] };

/** A round about the middle of the frame outside, as Kepler has it. Angles are in degrees. */
export interface Orbit {
  readonly kind: 'orbit';
  /** Half the long axis. Where it changed through time, keys in metres. */
  readonly half: LengthText | Keys;
  readonly eccentricity: number;
  readonly inclination: Track;
  readonly node: number;
  /** From the node to the nearest point. */
  readonly nearest: number;
  /**
   * How far round it was, evenly counted from the nearest point, at noon on 1 January 2000. Where it is known at other moments
   * too, give each of them, in order. The rounds between two are then whole rounds and what is left over.
   */
  readonly start: number | readonly (readonly [MomentText, number])[];
  /** Days for one round. */
  readonly days: Track;
  /** How far the node and the nearest point go on in a hundred years, in degrees. */
  readonly drift?: { readonly node: number; readonly nearest: number };
}

export type Turn =
  | { readonly kind: 'still'; readonly turn: Quat }
  | {
      readonly kind: 'spin';
      /** The direction of its north, in the axes of the frame round it. */
      readonly north: Vec3;
      /** Days for one turn, against the stars. Less than 0 turns the other way. */
      readonly days: Track;
      /** Where longitude 0 stood at noon on 1 January 2000: degrees from where its equator rises through that of the frame. */
      readonly start: number;
      /**
       * In how many years its north goes once round that of the frame, like the tip of a spinning top. Less than 0 goes
       * round clockwise, seen from the north. The day is then counted from where its equator rises now. For the Earth this
       * keeps the seasons with the calendar: without it, the longest day of 440 BC would come a month too late.
       */
      readonly sway?: number;
    }
  /**
   * Shows the same face to the middle of the frame round it, as the Moon does. Longitude 0 looks there on average: it turns evenly,
   * and its way round is not quite even.
   */
  | { readonly kind: 'locked'; readonly north: Vec3 }
  | { readonly kind: 'keys'; readonly keys: readonly (readonly [MomentText, Quat])[] };

/** A star, as the light of everything in a frame. */
export interface Lamp {
  /** Where it is in the frame. */
  readonly at?: Vec3;
  /** How much light it gives. Today's Sun is 1. */
  readonly light: Track;
  /** Its warmth in kelvin, which gives the colour. Today's Sun is 5,772 and counts as white. */
  readonly warmth: Track;
  /** In metres. */
  readonly radius: Track;
}
