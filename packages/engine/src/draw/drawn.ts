import type { Point, State } from '@hkp/contract';
import type { Pose } from '../maths.ts';
import type { Room } from '../where/room.ts';
import type { Brush } from './brush.ts';

/** What lays a thing down. */
export type Lays = Pick<Brush, 'draw' | 'size' | 'structs'> &
  Partial<Pick<Brush, 'over' | 'glows' | 'gas' | 'work' | 'ready'>>;

/** One thing that is there, as it is at one moment. */
export interface Drawn {
  readonly brush: Lays;
  readonly state: State;
  /** How it lies in a room. */
  readonly pose: (room: Room) => Pose;
}

/** Something that stands on the ground and keeps still. What moves by the clock is drawn anew for every picture. */
export interface Still extends Drawn {
  /** Tells it from everything else that stands there. */
  readonly name: string;
  readonly at: Point;
  /** How far it reaches from there, in metres. */
  readonly reach: number;
  /** Says what it looks like. For as long as this is the same, so is the thing. */
  readonly key: string;
  /** From when until when it looks like this, in years. Left out if nobody can say. */
  readonly holds?: readonly [from: number, until: number] | undefined;
}
