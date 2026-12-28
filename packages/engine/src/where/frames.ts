import {
  between,
  DAY,
  DAYS,
  daysOf,
  type Frame,
  type LengthText,
  type Moment,
  metres,
  moment,
  type Orbit,
  order,
  type Reader,
  reader,
  sinceBang,
  type Track,
  type Vec3,
} from '@hkp/contract';
import {
  type Axes,
  axesOf,
  clamp,
  cross,
  HERE,
  joined,
  mixed,
  type Pose,
  posed,
  STRAIGHT,
  spun,
  tipped,
  turnedBack,
  unit,
  within,
} from '../maths.ts';

/**
 * Where every frame is at a moment. It is worked out in 64-bit, and from the date alone.
 *
 * Two frames are never compared through the middle of the universe. The way goes up from each to the first frame that
 * holds both, so a street is as exact beside its town as if there were nothing else.
 */
export class Frames {
  readonly #all: ReadonlyMap<string, Made>;

  constructor(frames: readonly Frame[]) {
    this.#all = new Map(frames.map((f) => [f.id, { frame: f, pose: poseOf(f) }]));
    for (const f of frames) {
      if (f.in !== null && !this.#all.has(f.in))
        throw new Error(`${f.id} lies in ${f.in}, and there is none.`);
    }
  }

  get(id: string): Frame {
    const made = this.#all.get(id);
    if (!made) throw new Error(`There is no frame ${id}.`);
    return made.frame;
  }

  /** The frames round one, from itself outwards. */
  round(id: string): readonly string[] {
    const out: string[] = [];
    for (let at: string | null = id; at !== null; at = this.get(at).in) out.push(at);
    return out;
  }

  /** How one frame lies in another, at a moment. They may be any two. */
  pose(inner: string, outer: string, when: Moment): Pose {
    if (inner === outer) return HERE;
    const [a, b] = [this.round(inner), this.round(outer)];
    const both = a.find((f) => b.includes(f));
    if (!both) throw new Error(`${inner} and ${outer} lie in no frame together.`);
    return joined(turnedBack(this.#up(b, both, when)), this.#up(a, both, when));
  }

  /** The first of these frames, as it lies in one of those round it. */
  #up(ids: readonly string[], to: string, when: Moment): Pose {
    let pose = HERE;
    for (const id of ids) {
      if (id === to) break;
      pose = joined(this.#all.get(id)!.pose(when), pose);
    }
    return pose;
  }

  /** The star that lights a frame, and the frame that it belongs to. */
  lampOf(id: string): { readonly in: string; readonly lamp: NonNullable<Frame['lamp']> } | undefined {
    for (const at of this.round(id)) {
      const { lamp } = this.get(at);
      if (lamp) return { in: at, lamp };
    }
    return undefined;
  }
}

interface Made {
  readonly frame: Frame;
  readonly pose: (when: Moment) => Pose;
}

/** How a frame lies in the one round it. What does not change is worked out once. */
const poseOf = (f: Frame): ((when: Moment) => Pose) => {
  const at = placeOf(f);
  const axes = turnOf(f);
  const by = f.stretch === undefined ? () => 1 : reader(f.stretch);
  return (when) => ({ at: at(when), axes: axes(when), by: by(when) });
};

const placeOf = ({ id, move }: Frame): ((when: Moment) => Vec3) => {
  if (!move) return () => [0, 0, 0];
  if (move.kind === 'still') {
    const at: Vec3 = [move.at[0], move.at[1], move.at[2] ?? 0];
    return () => at;
  }
  if (move.kind === 'keys') {
    const each = [0, 1, 2].map((k) => reader({ keys: move.keys.map(([m, p]) => [m, p[k]!] as const) }));
    return (when) => [each[0]!(when), each[1]!(when), each[2]!(when)];
  }
  return onOrbit(id, move);
};

const RAD = Math.PI / 180;

/**
 * Days since noon on 1 January 2000, less the whole rounds of so many days. The rounds are taken off before the seconds
 * are added, so an angle is as exact four billion years ago as it is today.
 */
const left = (when: Moment, round: number): number => ((when.day % round) + when.second / DAY - 0.5) % round;

/** The plane that something goes round in, turned so that x is the way to its nearest point. */
const planeOf = (o: Orbit): ((when: Moment) => Axes) => {
  const inclination = reader(o.inclination);
  return (when) => {
    const hundreds = daysOf(when) / 36_525;
    const node = o.node + (o.drift?.node ?? 0) * hundreds;
    const nearest = o.nearest + (o.drift?.nearest ?? 0) * hundreds;
    return within(within(spun(node / 360), tipped(inclination(when) * RAD)), spun(nearest / 360));
  };
};

/** Where something is on its way round, as Kepler has it. */
const onOrbit = (id: string, o: Orbit): ((when: Moment) => Vec3) => {
  const half = typeof o.half === 'object' ? reader(o.half) : () => metres(o.half as LengthText);
  const e = o.eccentricity;
  const plane = planeOf(o);
  const round = meanOf(id, o);
  return (when) => {
    const mean = 2 * Math.PI * round(when);
    const m = Math.atan2(Math.sin(mean), Math.cos(mean));
    let a = m + e * Math.sin(m);
    for (let i = 0; i < 12; i++) {
      const step = (a - e * Math.sin(a) - m) / (1 - e * Math.cos(a));
      a -= step;
      if (Math.abs(step) < 1e-14) break;
    }
    const long_ = half(when);
    const flat: Vec3 = [long_ * (Math.cos(a) - e), long_ * Math.sqrt(1 - e * e) * Math.sin(a), 0];
    return posed({ at: [0, 0, 0], axes: plane(when), by: 1 }, flat);
  };
};

/** How far round it is, evenly counted from its nearest point, in rounds. */
const meanOf = (id: string, { start, days }: Orbit): ((when: Moment) => number) => {
  const rounds = roundsOf(id, days);
  if (typeof start === 'number') return (when) => start / 360 + rounds(when);
  const known = start.map(([m, degrees]) => {
    const at = moment(m);
    const off = degrees / 360 - rounds(at);
    return { at, off: off - Math.round(off) };
  });
  // what is left over is taken up evenly on the way from one to the next, by the shorter side
  for (let i = known.length - 2; i >= 0; i--) {
    const [a, b] = [known[i]!, known[i + 1]!];
    a.off -= Math.round(a.off - b.off);
  }
  return (when) => {
    const i = Math.max(
      0,
      known.findLastIndex((k) => order(k.at, when) <= 0),
    );
    const [a, b] = [known[i]!, known[i + 1]];
    const late = b ? clamp(between(a.at, when) / between(a.at, b.at), 0, 1) : 0;
    return rounds(when) + a.off + (b ? (b.off - a.off) * late : 0);
  };
};

const turnOf = ({ id, turn, move }: Frame): ((when: Moment) => Axes) => {
  if (!turn) return () => STRAIGHT;
  if (turn.kind === 'still') {
    const axes = axesOf(turn.turn);
    return () => axes;
  }
  if (turn.kind === 'keys') {
    const keys = turn.keys.map(([m, q]) => [moment(m), axesOf(q)] as const);
    const t = reader({ keys: turn.keys.map(([m], i) => [m, i] as const), between: 'straight' });
    return (when) => {
      const x = t(when);
      const i = Math.min(Math.floor(x), keys.length - 2);
      return keys.length < 2 ? keys[0]![1] : mixed(keys[i]![1], keys[i + 1]![1], x - i);
    };
  }
  const north = unit(turn.north);
  if (turn.kind === 'locked') {
    if (move?.kind !== 'orbit')
      throw new Error(`${id} shows one face to what it goes round, and goes round nothing.`);
    const [plane, mean] = [planeOf(move), meanOf(id, move)];
    return (when) => {
      const out = within(plane(when), spun(mean(when)))[0];
      const y = unit(cross(out, north));
      return [cross(y, north), y, north];
    };
  }
  const rounds = roundsOf(id, turn.days);
  // where its equator rises through that of the frame round it
  const rising = unit(Math.hypot(north[0], north[1]) < 1e-12 ? [1, 0, 0] : cross([0, 0, 1], north));
  const plane: Axes = [rising, cross(north, rising), north];
  const sway = (turn.sway ?? 0) * DAYS;
  const swayed = (when: Moment) => (sway ? within(spun(left(when, sway) / sway), plane) : plane);
  return (when) => within(swayed(when), spun(turn.start / 360 + rounds(when)));
};

/**
 * How many times something has turned since noon on 1 January 2000, less than 0 before that. Only what is left of it after
 * whole turns can be trusted.
 */
const roundsOf = (id: string, days: Track): ((when: Moment) => number) => {
  if (typeof days === 'number') {
    return (when) => left(when, days) / days;
  }
  // where the length of its day changes, the turns are added up from key to key
  const once: Reader = reader(days);
  const start = moment({ day: 0, second: 43_200 });
  const marks = [...days.keys.map(([m]) => moment(m)), start].toSorted(order);
  const fine: Moment[] = [];
  for (let i = 0; i + 1 < marks.length; i++) {
    const [a, b] = [marks[i]!, marks[i + 1]!];
    for (let k = 0; k < STEPS; k++) {
      fine.push({ day: a.day + Math.round(((b.day - a.day) * k) / STEPS), second: a.second });
    }
  }
  fine.push(marks.at(-1)!);
  const all = [0];
  // whole rounds are dropped, because so many of them go by that seconds would be lost beside them
  for (let i = 1; i < fine.length; i++) all.push((all[i - 1]! + turns(once, fine[i - 1]!, fine[i]!)) % 1);
  const zero = all[fine.findIndex((m) => order(m, start) === 0)];
  if (zero === undefined) throw new Error(`The turning of ${id} has no start.`);
  return (when) => {
    let [i, end] = [0, fine.length];
    while (end - i > 1) {
      const middle = (i + end) >> 1;
      if (order(fine[middle]!, when) <= 0) i = middle;
      else end = middle;
    }
    return all[i]! - zero + turns(once, fine[i]!, when);
  };
};
const STEPS = 256;
/** The turns between two moments that are close together, by the length of the day in the middle and at both ends. */
const turns = (once: Reader, a: Moment, b: Moment): number => {
  const days = b.day - a.day + (b.second - a.second) / DAY;
  const mid: Moment = { day: a.day + Math.round((b.day - a.day) / 2), second: a.second };
  return (days / 6) * (1 / once(a) + 4 / once(mid) + 1 / once(b));
};

/** Whether there was such a place at a moment. */
export const existed = (f: Frame, when: Moment): boolean => {
  if (sinceBang(when) < 0) return false;
  const [from, to] = f.time ?? [null, null];
  return (from === null || order(moment(from), when) <= 0) && (to === null || order(when, moment(to)) < 0);
};
