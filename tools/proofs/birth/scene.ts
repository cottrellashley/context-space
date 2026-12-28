/**
 * All of the birth of the Solar System in one place: what there is to draw follows from the date, the view and the pace, and
 * from nothing else. Each thing keeps its own space, and the frames say where that lies.
 */
import {
  type Form,
  type Frame,
  type Keys,
  type Record as Known,
  type Moment,
  metres,
  moment,
  type Now,
  order,
  reader,
  SECONDS,
  secondsLater,
  type Track,
  type Vec3,
} from '@hkp/contract';
import { type Fields, mapsFrom } from '@hkp/data';
import {
  type Axes,
  Brush,
  cross,
  type Drawn,
  dot,
  eased,
  existed,
  Frames,
  heldNow,
  into,
  joined,
  less,
  long,
  mix,
  mix3,
  outOf,
  Painter,
  type Picture,
  type Pose,
  type Room,
  roomOf,
  type Shaded,
  STAR,
  STRAIGHT,
  seenOn,
  starlight,
  starOf,
  starState,
  times,
  turnedBack,
  unit,
} from '@hkp/engine';

const AU = metres('1 au');

/** One thing that was there, with the form that draws it. */
export interface Asset {
  readonly record: Known;
  readonly form: Form;
  readonly file: (name: string) => Promise<ArrayBuffer>;
}

/** Where the eye is: the middle of the view in a frame, how wide the view is in metres, and how it is turned. */
export interface Eye {
  readonly in: string;
  readonly at: Vec3;
  readonly across: number;
  /** What lies to the right, what is up on the screen, and the way back to the eye. */
  readonly axes: Axes;
}
export interface Look {
  readonly when: Moment;
  readonly eye: Eye;
  /** Years that go by in a second. */
  readonly pace: number;
}

/** Something that shines so much that the eye closes. How bright its face is, against white paper in the Sun. */
type Shines = (when: Moment) => number;

interface Kept {
  /** Where it stands in the list. What comes first there is drawn first. */
  readonly n: number;
  readonly in: string;
  readonly radius: number;
  readonly from: Moment;
  readonly to: Moment;
  readonly scale: readonly [number, number];
  readonly brush: Brush;
  readonly state: (now: Now) => ReturnType<Brush['state']>;
  readonly shines: Shines;
  /** The globe whose ground it draws, if it does. */
  readonly globe: { readonly id: string; readonly radii: readonly [number, number] } | undefined;
}

const spanOf = (record: Known) => record.regions[0]!.region.time.map((t) => moment(t!)) as [Moment, Moment];

export const makeScene = async (
  device: GPUDevice,
  format: GPUTextureFormat,
  all: readonly Asset[],
  frames: readonly Frame[],
  fields: Fields,
  shines: { readonly [kind: string]: (asset: Asset) => Promise<Shines> },
) => {
  const painter = await Painter.make(device, format, { maps: mapsFrom(fields) });
  const where = new Frames(frames);
  const make = async (asset: Asset, n: number): Promise<Kept> => {
    const { record, form, file } = asset;
    const { region } = record.regions[0]!;
    const radii = where.get(region.in).radii;
    const ground = form.parts.some((p) => p.draw === 'ground');
    const usual = Object.fromEntries(Object.entries(form.asks ?? {}).map(([n, a]) => [n, a.usual ?? 0]));
    const told = Object.entries(record.numbers ?? {}).map(
      ([n, t]) => [n, reader(t as Track | Keys)] as const,
    );
    const radius = radii?.[0] ?? metres((region.place as { radius: string }).radius);
    const [from, to] = spanOf(record);
    const brush = await Brush.make(painter.tray, form, file, record.files);
    return {
      ...{ n, in: region.in, radius, from, to, brush },
      scale: region.scale!.map((s) => metres(s as string)) as unknown as readonly [number, number],
      state: (now) =>
        brush.state(now, record, radius, {
          ...usual,
          ...Object.fromEntries(told.map(([n, r]) => [n, r(now.when)])),
        }),
      shines: (await shines[record.kind]?.(asset)) ?? (() => 0),
      globe: ground && radii ? { id: region.in, radii: [radii[0]!, radii.at(-1)!] } : undefined,
    };
  };
  // each is drawn as soon as it has come
  const kept: Kept[] = [];
  const coming = all.map(async (asset, n) => {
    kept.push(await make(asset, n));
    kept.sort((a, b) => a.n - b.n);
  });
  const star = await Brush.make(painter.tray, STAR);

  /**
   * How one frame lies in another while time goes by at a pace. What goes round too quickly to be seen is where it is on average.
   * `much` is how far to go over to that, and `days` is how long a round takes.
   */
  const lies = (inner: string, outer: string, when: Moment, much: number, days: number): Pose => {
    const now = where.pose(inner, outer, when);
    if (much <= 0 || inner === outer) return now;
    const rounds = Array.from({ length: 8 }, (_, k) =>
      where.pose(inner, outer, secondsLater(when, ((k * days) / 8) * 86_400)),
    );
    const mean = (of: (p: Pose) => Vec3): Vec3 =>
      times(
        rounds.map(of).reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]),
        1 / rounds.length,
      );
    const z = unit(mix3(now.axes[2], unit(mean((p) => p.axes[2])), much));
    const x = unit(less(now.axes[0], times(z, dot(now.axes[0], z))));
    return {
      at: mix3(
        now.at,
        mean((p) => p.at),
        much,
      ),
      axes: [x, cross(z, x), z],
      by: now.by,
    };
  };
  /** How many days the Moon takes for a round, near enough. */
  const month = (when: Moment): number => {
    const far = long(where.pose('moon', 'earth-moon', when).at);
    return 27.55 * (far / 3.834e8) ** 1.5;
  };

  const picture = ({ when, eye, pace }: Look, w: number, h: number): Picture => {
    const { across } = eye;
    const [right, up, back] = eye.axes;
    const room: Room = {
      ...roomOf(
        { in: eye.in, at: eye.at, across, when, turn: 0, lift: 0 },
        { id: eye.in, kind: 'space' },
        { turn: 0, lift: 45 },
        [w, h],
      ),
      ...{ right, up, toward: times(back, -1) },
    };
    const now: Now = {
      ...heldNow(when, across, [0, 0, 0], eye.in),
      ...{ pace, shutter: Math.abs(pace) / 60 },
    };
    const inRoom = (p: Pose): Pose => joined(turnedBack(room.pose), p);

    // the star, and the way to it from the middle of the view
    const lamp = where.lampOf(eye.in)!;
    const its = starOf(lamp.lamp)(when);
    const wayAt = (m: Moment): Vec3 => where.pose(lamp.in, eye.in, m).at;
    const sun = inRoom(where.pose(lamp.in, eye.in, when)).at;
    const near = long(sun);
    // how far the light goes round in one picture. Once it goes round too quickly, it comes from the upper left, as on a map
    const once = near < 100 ? 0 : long(less(unit(wayAt(secondsLater(when, 60))), unit(wayAt(when)))) / 60;
    const quick = eased(0.03, 0.2, once * now.shutter * SECONDS);
    const drawn = unit([0, 1, 2].map((k) => -0.72 * right[k]! + 0.5 * up[k]! + 0.48 * back[k]!) as never);
    const toward = unit(mix3(unit(sun), drawn, quick));
    const sunlight = starlight(its, Math.max(near, 1) * across);

    const things: Drawn[] = [];
    let bright = 0;
    for (const k of kept) {
      if (order(when, k.from) < 0 || order(k.to, when) <= 0) continue;
      if (across < k.scale[0] || across > k.scale[1]) continue;
      const lying = inRoom(lies(k.in, eye.in, when, quick, k.in === 'earth' ? month(when) : 1));
      const pose = { ...lying, by: lying.by * k.radius };
      const globe = k.globe && { globe: { ...k.globe, when } };
      things.push({ brush: k.brush, state: k.state(now), pose: () => pose, ...globe });
      // what fills the view makes the eye close, and what is a dot in it does not
      bright += k.shines(when) * Math.min(1, (pose.by * 2.6) ** 2);
    }
    if (quick < 1 && existed(where.get(lamp.in), when)) {
      const s = starState(its);
      const [red, green, blue] = [s.red, s.green, s.blue].map((v) => v * (1 - quick));
      const pose = { at: sun, axes: STRAIGHT, by: its.radius / across };
      things.push({ brush: star, state: { red, green, blue } as never, pose: () => pose });
    }

    // ground throws its shade on itself, and that has to be fine. Its highest hills stand out by a hundredth
    const ground = things.find((t) => t.globe)?.pose(room);
    const shaded: Shaded = ground
      ? { spots: seenOn(room, ground.at, ground.by, 0.01 * ground.by), on: ground.at }
      : { half: [1, 1], low: -1, high: 1 };

    return {
      ...{ room, now, things },
      light: {
        ...{ sun: toward, sunlight, sky: [0, 0, 0], night: 1 },
        exposure: opens(when, across, near) * (1 + bright / 0.3) ** -0.66,
        // near by, its light is not the same everywhere
        ...(near < 100 && {
          lamp: { at: sun, radius: its.radius / across, light: starlight(its, across) },
        }),
      },
      ...{ shaded, hollow: 0 },
    };
  };
  return {
    ...{ painter, where, picture, coming },
    /** What is there at a date but has not come yet. */
    missing: (when: Moment) =>
      all.filter(({ record }, n) => {
        const [from, to] = spanOf(record);
        return order(when, from) >= 0 && order(to, when) > 0 && !kept.some((k) => k.n === n);
      }),
    bytes: () => kept.reduce((sum, k) => sum + k.brush.bytes, painter.bytes),
    draw(target: GPUTextureView, w: number, h: number, look: Look): void {
      painter.paint(target, w, h, picture(look, w, h));
    },
  };
};

const GAS_GONE = [moment('4564.6 Ma'), moment('4563.5 Ma')] as const;
const STRUCK = [moment('4519 Ma + 14 hours'), moment('4519 Ma + 100 years')] as const;
const passed = ([a, b]: readonly [Moment, Moment], when: Moment): number =>
  eased(0, 1, order(when, a) <= 0 ? 0 : order(when, b) >= 0 ? 1 : (when.day - a.day) / (b.day - a.day));

/** How far the eye opens. In the disc it follows from how wide the view is, because the light falls off with the distance. */
const opens = (when: Moment, across: number, near: number): number => {
  if (near > 100) return mix(1.15, 2.4, passed(STRUCK, when));
  const wide = across / AU / 12.7;
  const disc = 20 * Math.min(wide, 1) ** 0.8 * Math.max(wide, 1) ** 0.55;
  return Math.exp(mix(Math.log(disc), 0, passed(GAS_GONE, when)));
};

/** Where an eye is that is so many degrees round and up. */
export const eyeAt = (frame: string, at: Vec3, across: number, turn: number, lift: number): Eye => {
  const [a, b] = [(turn * Math.PI) / 180, (lift * Math.PI) / 180];
  // the eye looks along x from the other side of it when both are 0
  const back: Vec3 = [-Math.cos(b) * Math.cos(a), -Math.cos(b) * Math.sin(a), Math.sin(b)];
  const right: Vec3 = [Math.sin(a), -Math.cos(a), 0];
  return { in: frame, at, across, axes: [right, cross(back, right), back] };
};

/** The same eye, gone round what it looks at by so many degrees, and up. */
export const goneRound = (eye: Eye, turn: number, lift: number): Eye => {
  const [right, , back] = eye.axes;
  const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  const round = ([x, y, z]: Vec3): Vec3 => [c * x - s * y, s * x + c * y, z];
  const [side, out] = [round(right), round(back)];
  // it never goes over the top
  const high = Math.asin(Math.min(1, Math.max(-1, out[2])));
  const b = Math.min(1.5, Math.max(-1.5, high + (lift * Math.PI) / 180)) - high;
  const up = cross(out, side);
  const to = unit(mix3(times(out, Math.cos(b)), times(up, Math.sin(b)), 0.5));
  return { ...eye, axes: [side, cross(to, side), to] };
};

/** Part of the way from one eye to another. Going closer, it keeps what it goes to in the same place of the picture. */
export const between = (where: Frames, a: Eye, b: Eye, when: Moment, part: number): Eye => {
  if (part <= 0) return a;
  if (part >= 1) return b;
  // told in the frame of the one that is closer
  const to = a.across < b.across ? a.in : b.in;
  const told = (e: Eye) => {
    const p = where.pose(e.in, to, when);
    return {
      at: [0, 1, 2].map((k) => p.at[k]! + p.by * outOf(p.axes, e.at)[k]!) as unknown as Vec3,
      axes: e.axes.map((v) => outOf(p.axes, v)) as unknown as Axes,
    };
  };
  const [p, q] = [told(a), told(b)];
  const ratio = b.across / a.across;
  const across = a.across * ratio ** part;
  const far = Math.abs(Math.log(ratio)) < 0.05 ? part : (a.across - across) / (a.across - b.across);
  return { in: to, at: mix3(p.at, q.at, far), across, axes: turning(p.axes, q.axes, part) };
};

/** Part of the way from one turn to another, evenly and by the shortest way. */
const turning = (a: Axes, b: Axes, part: number): Axes => {
  // the turn that takes a to b, told in the axes of a
  const m = b.map((v) => into(a, v)) as unknown as Axes;
  const c = Math.min(1, Math.max(-1, (m[0][0] + m[1][1] + m[2][2] - 1) / 2));
  const angle = Math.acos(c);
  if (angle < 1e-6) return b;
  const about = unit([m[1][2] - m[2][1], m[2][0] - m[0][2], m[0][1] - m[1][0]]);
  const [s, k] = [Math.sin(angle * part), 1 - Math.cos(angle * part)];
  const turn = (v: Vec3): Vec3 => {
    const x = cross(about, v);
    const d = dot(about, v);
    return [0, 1, 2].map((i) => v[i]! * (1 - k) + x[i]! * s + about[i]! * d * k) as unknown as Vec3;
  };
  return a.map((_, i) => outOf(a, turn(STRAIGHT[i]!))) as unknown as Axes;
};
