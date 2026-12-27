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
  daylight,
  Frames,
  Ground,
  groundSeen,
  heldNow,
  into,
  Page,
  type Picture,
  roomOf,
  type Shown,
  standing,
  unit,
} from '@hkp/engine';

export interface Stands {
  readonly name: string;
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
  /** When the light is from, if not from the same moment. While years go by, the hour and the season stand still. */
  readonly light?: Moment;
  readonly turn?: number;
  readonly lift?: number;
}

export interface Scene {
  readonly page: Page;
  /** What stands on the ground at a date. */
  readonly ground: (when: Moment) => Ground;
  /** `shown` says which date of the ground is shown. Without it, that is the date of the view. */
  readonly picture: (look: Look, size: readonly [number, number], shown?: Shown) => Picture;
}

export const sceneOf = (frames: readonly Frame[], angle: Angle, stands: readonly Stands[]): Scene => {
  const all = new Frames(frames);
  const earth = all.get('earth');
  const lamp = all.lampOf('earth')!;
  const page = new Page(earth.radii!, angle);
  const ground = (when: Moment): Ground => {
    const now = heldNow(when, 1, stands[0]!.at, 'earth');
    const things = stands.map(({ name, brush, record, at, turn, reach, numbers }) => ({
      ...brush.kept(now, record, 1, numbers ?? {}),
      ...{ name, brush, at, reach, pose: (r: Picture['room']) => standing(r, at, turn) },
    }));
    return new Ground(page, when, things);
  };
  const picture: Scene['picture'] = (look, size, shown) => {
    const when = moment(look.when);
    const view: View = {
      ...{ in: 'earth', at: look.at, across: look.across, when },
      ...{ turn: look.turn ?? angle.turn, lift: look.lift ?? angle.lift },
    } as View;
    const room = roomOf(view, earth, angle, size);
    const sun = into(room.pose.axes, unit(all.pose(lamp.in, 'earth', look.light ?? when).at));
    const [w, d] = groundSeen(room, angle);
    const low = -8 / look.across;
    const high = 20 / look.across;
    return {
      ...{ room, now: heldNow(when, look.across, look.at, 'earth'), light: daylight(sun), things: [] },
      shown: shown ?? { ground: ground(when) },
      shaded: { half: [w + high, d + 2 * high], low, high },
      hollow: 9 / look.across,
    };
  };
  return { page, ground, picture };
};
