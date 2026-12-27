import {
  type Angle,
  axesAt,
  type Frame,
  onGlobe,
  onPlan,
  type Point,
  slantOf,
  TURNS_INTO_PAGE,
  type Vec3,
  type View,
  wideAt,
} from '@hkp/contract';
import {
  type Axes,
  eased,
  into,
  less,
  mix,
  mix3,
  mixed,
  type Pose,
  STRAIGHT,
  spun,
  times,
  within,
} from '../maths.ts';

/** How much the eye takes in from top to bottom while things can be turned, in radians. */
const SIGHT = (36 * Math.PI) / 180;

/**
 * The room that a picture is drawn in. Its middle is the point that the view is centred on, and 1 is the width of the
 * view. Its axes are east, north and up where it stands on a globe, and those of its frame everywhere else.
 *
 * Far out the lines of sight meet in the eye, and the room can be turned. Near the ground they run side by side, and there
 * is one angle. Between the two everything goes over from one to the other bit by bit, and it follows from the width of
 * the view alone.
 */
export interface Room {
  readonly in: string;
  /** Where the room is in its frame. `by` is how many metres 1 of it is. */
  readonly pose: Pose;
  /** 0 while a globe is a ball, and 1 when its ground is a page. */
  readonly flat: number;
  readonly right: Vec3;
  readonly up: Vec3;
  readonly toward: Vec3;
  /** 1 over the distance of the eye from the middle, and 0 when the lines of sight run side by side. */
  readonly near: number;
  /** What lies so far to the right, or up, is at the edge of the picture when it is multiplied by this. */
  readonly wide: number;
  readonly high: number;
  readonly deep: readonly [number, number];
  /** The globe that the room stands on. */
  readonly globe?: {
    readonly radii: readonly [number, number];
    readonly at: Vec3;
    readonly plan: readonly [number, number];
    readonly wide: number;
  };
}

/** How flat the ground is in a view so wide, on a globe of this radius. */
export const flatness = (across: number, radius: number): number =>
  eased(Math.log(TURNS_INTO_PAGE[0]), Math.log(TURNS_INTO_PAGE[1]), Math.log(across / radius));

/** What lies to the right, what is up on the screen, and the way the eye looks, for an angle on level ground. */
export const looking = (angle: Angle): Pick<Room, 'right' | 'up' | 'toward'> => {
  const [turn, lift] = [(angle.turn * Math.PI) / 180, (angle.lift * Math.PI) / 180];
  const [x, y] = [Math.sin(turn), Math.cos(turn)];
  return {
    right: [y, -x, 0],
    up: [x * Math.sin(lift), y * Math.sin(lift), Math.cos(lift)],
    toward: [x * Math.cos(lift), y * Math.cos(lift), -Math.sin(lift)],
  };
};

export const roomOf = (
  view: View,
  frame: Pick<Frame, 'id' | 'kind' | 'radii'>,
  angle: Angle,
  size: readonly [width: number, height: number],
): Room => {
  const globe = frame.kind === 'globe' && frame.radii ? frame.radii : undefined;
  const flat = globe ? flatness(view.across, globe[0]) : 0;
  const axes = globe ? axesAt(view.at[0], view.at[1]) : STRAIGHT;
  const at = globe ? onGlobe(axes[2], globe, view.at[2]) : view.at;

  // the way that the eye turns back to the one angle is the shorter one
  const off = ((((view.turn - angle.turn) % 360) + 540) % 360) - 180;
  const turn = angle.turn + off * (1 - flat);
  // a turn is counted from north, clockwise, on a globe, and from x, anticlockwise, everywhere else
  const way = looking({ turn: globe ? turn : 90 - turn, lift: mix(view.lift, angle.lift, flat) });

  const half = (SIGHT * (1 - flat)) / 2;
  const near = 2 * Math.sin(half);
  // a ball as wide as the view fits the shorter side
  const fit = 2 * Math.cos(half);
  const [w, h] = size;
  const [wide, high] = w > h ? [(fit * h) / w, fit] : [fit, (fit * w) / h];
  return {
    ...{ in: frame.id, pose: { at, axes, by: view.across }, flat, ...way, near, wide, high },
    deep: deepOf(near, REACH),
    ...(globe && {
      globe: {
        ...{ radii: globe, at: view.at, plan: onPlan(view.at[0], view.at[1]) },
        wide: wideAt(view.at[1], globe[0]),
      },
    }),
  };
};

/** So far before and behind the middle there is something to see, when the lines of sight run side by side. */
const REACH = 12;

/**
 * How the depth of a pixel follows from how far away it is: 1 is as near as anything can be, and 0 is endlessly far. A
 * pebble before the eye and a star behind it are then told apart equally well.
 */
export const deepOf = (near: number, reach: number): readonly [number, number] => {
  const first = near > 0 ? Math.max(-reach, -0.9995 / near) : -reach;
  const one = 1 + near * first;
  // with an eye that is close by, the last thing is endlessly far away. As it moves off, that comes nearer
  const last = near > 1e-3 ? Number.POSITIVE_INFINITY : reach;
  if (last === Number.POSITIVE_INFINITY) return [one, 0];
  const b = one / (first - last);
  return [-b * last, b];
};

/** The matrix from the room to the screen, column by column. */
export const clipOf = (r: Room): number[] => {
  const rows = [
    [...times(r.right, r.wide), 0],
    [...times(r.up, r.high), 0],
    [...times(r.toward, r.deep[1]), r.deep[0]],
    [...times(r.toward, r.near), 1],
  ];
  return [0, 1, 2, 3].flatMap((c) => rows.map((row) => row[c]!));
};

/**
 * How something lies in the room that stands on the same globe. `turn` is how far it is turned from north, clockwise as
 * seen from above, in degrees, and `metres` is how long 1 of its own space is.
 */
export const standing = (r: Room, at: Point, turn = 0, metres = 1): Pose => {
  if (!r.globe) throw new Error('There is no ground here to stand on.');
  const { radii, plan, wide } = r.globe;
  const own = within(axesAt(at[0], at[1]), spun(-turn / 360));
  const high = at[2] ?? 0;
  const ball: Pose = {
    at: times(
      into(r.pose.axes, less(onGlobe(axesAt(at[0], at[1])[2], radii, high), r.pose.at)),
      1 / r.pose.by,
    ),
    axes: own.map((a) => into(r.pose.axes, a)) as unknown as Axes,
    by: metres / r.pose.by,
  };
  if (r.flat <= 0) return ball;
  const [x, y] = onPlan(at[0], at[1]);
  // the plan goes round, so the nearer way counts
  const east = ((((x - plan[0]) % 1) + 1.5) % 1) - 0.5;
  // the plan stretches everything the more, the farther it is from the equator
  const larger = wide / wideAt(at[1], radii[0]);
  const page: Pose = {
    at: times([east * wide, (plan[1] - y) * wide, high * larger - r.globe.at[2]], 1 / r.pose.by),
    axes: spun(-turn / 360),
    by: ball.by * larger,
  };
  return {
    at: mix3(ball.at, page.at, r.flat),
    axes: mixed(ball.axes, page.axes, r.flat),
    by: mix(ball.by, page.by, r.flat),
  };
};

/** The part of the ground that a page shows, as half its width and half its depth in the room. */
export const groundSeen = (r: Room, angle: Angle): readonly [number, number] => [
  1 / r.wide,
  1 / r.high / slantOf(angle),
];
