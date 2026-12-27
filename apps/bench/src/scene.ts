/** What the bench draws: one place on the Earth, and what stands there. */
import {
  type Angle,
  type Frame,
  type Moment,
  type MomentText,
  moment,
  type Record as Thing,
  type View,
} from '@hkp/contract';
import {
  type Brush,
  type Drawn,
  daylight,
  Frames,
  groundSeen,
  heldNow,
  into,
  type Picture,
  roomOf,
  standing,
  unit,
} from '@hkp/engine';

export interface Stands {
  readonly brush: Brush;
  readonly record: Thing;
  /** Longitude, latitude and height. */
  readonly at: readonly [number, number, number];
  readonly turn: number;
  /** How far it reaches, in metres. */
  readonly reach: number;
  readonly numbers?: Readonly<{ [name: string]: number }>;
}

/** How the bench is looked at. */
export interface Look {
  readonly at: readonly [number, number, number];
  readonly across: number;
  readonly when: Moment | MomentText;
  readonly turn?: number;
  readonly lift?: number;
}

export const sceneOf = (frames: readonly Frame[], angle: Angle, stands: readonly Stands[]) => {
  const all = new Frames(frames);
  const earth = all.get('earth');
  const lamp = all.lampOf('earth')!;
  return (look: Look, size: readonly [number, number]): Picture => {
    const when = moment(look.when);
    const view: View = {
      ...{ in: 'earth', at: look.at, across: look.across, when },
      ...{ turn: look.turn ?? angle.turn, lift: look.lift ?? angle.lift },
    } as View;
    const room = roomOf(view, earth, angle, size);
    const sun = into(room.pose.axes, unit(all.pose(lamp.in, 'earth', when).at));
    const now = heldNow(when, look.across, look.at, 'earth');
    const things = stands.map(({ brush, record, at, turn, reach, numbers }): Drawn => {
      const { state, key } = brush.kept(now, record, 1, numbers ?? {});
      return { brush, state, pose: (r) => standing(r, at, turn), still: { at, reach, key } };
    });
    const [w, d] = groundSeen(room, angle);
    const low = -8 / look.across;
    const high = 20 / look.across;
    return {
      ...{ room, now, light: daylight(sun), things },
      shaded: { half: [w + high, d + 2 * high], low, high },
      hollow: 9 / look.across,
    };
  };
};
