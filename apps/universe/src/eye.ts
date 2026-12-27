import { clamp } from '@hkp/engine';
import { add, after, cross, dot, long, type Mat, times, turned, unit, type Vec } from '@hkp/solid';
import { between, type Place, type PlaceId, places, type Whereabouts } from './places.ts';

export const smooth = (a: number, b: number, x: number): number => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const softer = (u: number): number => u * u * u * (u * (6 * u - 15) + 10);
export const back = (m: Mat): Mat => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const rows = (r: Vec, u: Vec, b: Vec): Mat => [...r, ...u, ...b] as unknown as Mat;
const about = (v: Vec, k: Vec, a: number): Vec =>
  add(add(times(v, Math.cos(a)), cross(k, v), Math.sin(a)), k, dot(k, v) * (1 - Math.cos(a)));
export const upOf = (p: Place): Vec => [p.frame[1], p.frame[4], p.frame[7]];

/** Looking at the middle of a place from `along` it and `above` it, with its own up at the top. */
export function facing(p: Place, along: number, above: number): Mat {
  const b = turned(p.frame, [
    Math.cos(above) * Math.cos(along),
    Math.sin(above),
    -Math.cos(above) * Math.sin(along),
  ]);
  const r = unit(cross(upOf(p), b));
  return rows(r, cross(b, r), b);
}
/** The shortest turn from one way of looking to another, done in part. */
function slerp(a: Mat, b: Mat, u: number): Mat {
  const m = times3(b, back(a));
  const angle = Math.acos(clamp((m[0] + m[4] + m[8] - 1) / 2, -1, 1));
  if (angle < 1e-6) return b;
  let k: Vec = [m[7] - m[5], m[2] - m[6], m[3] - m[1]];
  k = long(k) < 1e-6 ? [0, 1, 0] : unit(k);
  const t = back(a);
  const c = [0, 1, 2].map((i) => about([t[i * 3]!, t[i * 3 + 1]!, t[i * 3 + 2]!], k, angle * u));
  return back(c.flat() as unknown as Mat);
}
const times3 = (a: Mat, b: Mat): Mat =>
  [0, 3, 6].flatMap((i) =>
    [0, 1, 2].map((k) => a[i]! * b[k]! + a[i + 1]! * b[k + 3]! + a[i + 2]! * b[k + 6]!),
  ) as unknown as Mat;

export interface Trip {
  readonly from: PlaceId;
  readonly to: PlaceId;
  readonly high: readonly [number, number, number];
  readonly view: readonly [Mat, Mat];
  readonly turnAt: number;
  readonly seconds: number;
  /** On the way down to the ground it has to be over the right place long before the end. */
  readonly soon?: true;
  t: number;
}

/**
 * Below what anybody has measured there is little to tell one size from the next, so the eye goes through it in half
 * of the time, on a trip and by hand. These two turn the power of a height into how far that is to go, and back.
 */
const [UNSEEN, HURRY] = [Math.log(3e-19), 0.5];
export const tight = (h: number): number => (h < UNSEEN ? UNSEEN + (h - UNSEEN) * HURRY : h);
export const wide = (h: number): number => (h < UNSEEN ? UNSEEN + (h - UNSEEN) / HURRY : h);
/** How quickly the eye follows the hand: so many times in a second it would make up for all that is left. */
const SOFT = 9;

/**
 * The reader's eye. It looks at one place, from some way off, and that is all there is to it: the same three numbers
 * and the same hands for a galaxy, a black hole and the Earth. A trip only changes the numbers for them.
 */
export class Eye {
  place: Place = places.earth;
  /** Looking straight down at the middle of the place. */
  base: Mat = facing(places.earth, 0.35, 0.36);
  /** How far the eye tips up from that, and how far it has gone round what it looks at. Only close to the ground. */
  tip: (high: number) => number = () => 0;
  round = 0;
  nod = 0;
  /** How the eye looks now. */
  get view(): Mat {
    const a = this.tip(this.high);
    if (!a) return this.base;
    const V = this.base;
    let [r, u, b]: [Vec, Vec, Vec] = [
      [V[0], V[1], V[2]],
      [V[3], V[4], V[5]],
      [V[6], V[7], V[8]],
    ];
    const k = Math.min(1, a / 0.5);
    r = about(r, b, this.round * k);
    u = about(u, b, this.round * k);
    // inside a leaf there is no ground to stay above
    const free = smooth(1e-3, 1e-4, this.high) * 1.5;
    const t = clamp(a + this.nod * k, -free, 1.5 + free);
    [u, b] = [add(times(u, Math.cos(t)), b, Math.sin(t)), add(times(b, Math.cos(t)), u, -Math.sin(t))];
    return rows(r, u, b);
  }
  /** How far it has been turned by hand from the way that it looks by itself. */
  get turned(): Mat {
    const now = this.view;
    const [round, nod] = [this.round, this.nod];
    this.round = this.nod = 0;
    const plain = this.view;
    [this.round, this.nod] = [round, nod];
    return after(now, back(plain));
  }
  set view(m: Mat) {
    this.base = m;
    this.round = this.nod = 0;
  }
  /** How far off, in metres: from the ground where there is ground, and otherwise from the middle. */
  high = places.earth.arrive;
  /** Where the reader has asked to be, in the same metres. */
  want = places.earth.arrive;
  /** From the place to what is looked at. Nothing, unless on the way. */
  off: Vec = [0, 0, 0];
  spin: [number, number] = [0, 0];
  trip: Trip | undefined;

  /** The closest that shows anything at this moment. */
  least = 0;
  /** How far off to stand at this moment, to see what matters about the thing that is held. It changes with the date. */
  stand = places.earth.arrive;
  /** What the reader chose last, and how far off it was right to stand at that moment. */
  #chose = places.earth.arrive;
  #then = places.earth.arrive;

  /**
   * As time goes by the thing in view grows, bursts, or was never there, and the eye goes with it. What the reader
   * chose is kept: closer than usual stays as much closer, and a wide view stays wide until it would be too close.
   */
  follow(stand: number, least: number): void {
    this.stand = stand;
    this.least = least;
    if (this.trip) return;
    const k = this.#chose / this.#then;
    this.want = clamp(
      k > 1.6 ? Math.max(stand, this.#chose) : stand * k,
      Math.max(least, this.place.near),
      this.far,
    );
  }
  #choose(): void {
    this.#chose = this.want;
    this.#then = this.stand;
  }
  settle(): void {
    this.want = this.high;
    this.#choose();
  }
  /** How many times too far or too close the eye still is, as a logarithm. Time waits for it. */
  get behind(): number {
    return this.trip ? 0 : Math.abs(Math.log(this.want / this.high));
  }

  /** The furthest that the eye can go. It is where both worlds are on the page. */
  far = 4e27;
  /** Gives the end another place, when the page has more or less room. Whoever stood there or is on the way there goes along. */
  end(far: number): void {
    const { trip: T, far: was } = this;
    this.far = far;
    if (T) {
      const [h0, top, h1] = T.high;
      if (h1 < Math.log(was * 0.98)) return;
      const more = Math.log(far) - h1;
      this.trip = { ...T, high: [h0, Math.max(top, top + more), h1 + more] };
    } else if (this.want > was * 0.98) this.want = far;
  }

  /** How far round a turn of the hand by one pixel goes, so that the ground stays under the finger. */
  #grip(focal: number): number {
    const r = this.place.radius;
    return r ? Math.min(this.high / (focal * r), 0.0055) : 0.0055;
  }
  drag(x: number, y: number, focal: number): void {
    if (this.trip) return;
    if (this.tip(this.high) > 0.3) {
      // on the ground the hand goes round what is looked at, and not over the land
      this.round -= x * 0.0055;
      const free = smooth(1e-3, 1e-4, this.high);
      this.nod = clamp(this.nod - y * 0.004, -0.6 - free, 0.35 + free);
      return;
    }
    const k = this.#grip(focal);
    this.turn(-x * k, -y * k);
  }
  turn(along: number, over: number): void {
    const up = upOf(this.place);
    const V = this.base;
    let [r, b]: [Vec, Vec] = [
      [V[0], V[1], V[2]],
      [V[6], V[7], V[8]],
    ];
    b = about(b, up, along);
    r = about(r, up, along);
    const now = Math.acos(clamp(dot(b, up), -1, 1));
    const next = clamp(now + over, 0.06, Math.PI - 0.06);
    b = about(b, r, next - now);
    // a tilt that was left from the way here goes back to level as the place is turned
    const level = unit(cross(up, b));
    r = unit(add(times(r, 0.94), level, 0.06 * Math.sign(dot(level, r) || 1)));
    r = unit(add(r, b, -dot(r, b)));
    this.base = rows(r, cross(b, r), b);
  }
  /** Comes round to another way of looking, by a part of what is left. */
  lean(to: Mat, high: number, part: number): void {
    if (this.trip) return;
    this.base = slerp(this.base, to, part);
    this.want = Math.exp(
      Math.log(this.want) + (Math.log(clamp(high, this.place.near, this.far)) - Math.log(this.want)) * part,
    );
    this.#choose();
  }
  zoom(by: number): void {
    if (this.trip) return;
    this.want = clamp(
      Math.exp(wide(tight(Math.log(this.want)) + Math.log(by))),
      Math.max(this.least, this.place.near),
      this.far,
    );
    this.#choose();
  }
  go(
    to: PlaceId,
    at: Whereabouts,
    how: { high?: number; view?: Mat; seconds?: number; soon?: boolean } = {},
  ): number {
    const p = places[to];
    const end = clamp(how.high ?? p.arrive, p.near, this.far);
    const view = how.view ?? facing(p, ...p.from);
    const far = long(between(this.place.id, to, at));
    const top = to === this.place.id ? Math.max(this.high, end) : Math.max(this.high, end, far * 1.1);
    const [a, b] = [Math.log10(top / this.high), Math.log10(top / end)];
    const seconds = how.seconds ?? clamp(2.4 + 0.52 * (a + b), 2.4, 13);
    this.trip = {
      from: this.place.id,
      to,
      high: [Math.log(this.high), Math.log(top), Math.log(end)],
      view: [this.base, view],
      turnAt: a + b < 0.01 ? 0.5 : clamp((a + 0.4) / (a + b + 0.8), 0.12, 0.88),
      seconds,
      ...(how.soon && { soon: true }),
      t: 0,
    };
    this.spin = [0, 0];
    return seconds;
  }
  /** How fast the last step of a trip went closer or further off, in the measure of `tight`, in a second. */
  #pace = 0;
  /** Ends a trip that goes straight closer or further off. The eye comes to rest a little further on, without a jerk. */
  stay(): void {
    const T = this.trip;
    if (!T || T.from !== T.to) return;
    this.trip = undefined;
    this.want = Math.exp(wide(tight(Math.log(this.high)) + this.#pace / SOFT));
    this.#choose();
  }
  /** Moves on. `at` is where everything is at this moment. Says how far a trip has got, from 0 to 1. */
  step(dt: number, at: Whereabouts): number {
    const T = this.trip;
    if (!T) {
      const k = 1 - Math.exp(-dt * SOFT);
      const now = tight(Math.log(this.high));
      const more = (tight(Math.log(this.want)) - now) * k;
      this.high = Math.exp(wide(now + clamp(more, -5.5 * dt, 5.5 * dt)));
      if (Math.hypot(...this.spin) > 1e-5) this.turn(this.spin[0] * dt, this.spin[1] * dt);
      const slow = Math.exp(-dt * 2.6);
      this.spin = [this.spin[0] * slow, this.spin[1] * slow];
      return 1;
    }
    T.t = Math.min(1, T.t + dt / T.seconds);
    const u = T.t;
    const [h0, top, h1] = T.high;
    const h =
      u < T.turnAt
        ? wide(tight(h0) + (tight(top) - tight(h0)) * softer(u / T.turnAt))
        : wide(tight(top) + (tight(h1) - tight(top)) * softer((u - T.turnAt) / (1 - T.turnAt)));
    this.#pace = dt > 0 ? (tight(h) - tight(Math.log(this.high))) / dt : 0;
    this.high = this.want = Math.exp(h);
    this.base = slerp(T.view[0], T.view[1], softer(T.soon ? Math.min(1, u * 3.4) : u));
    if (T.from !== T.to) {
      // sideways no faster than the eye is far off, so that each end stays in the middle until it is small
      const s = smooth(T.turnAt * 0.45, T.turnAt + (1 - T.turnAt) * 0.55, u);
      const low = Math.exp(h - top);
      const D = between(T.from, T.to, at);
      const first = u < T.turnAt;
      this.place = places[first ? T.from : T.to];
      this.off = times(D, first ? s * low : -(1 - s) * low);
    } else this.place = places[T.to];
    if (u >= 1) {
      this.off = [0, 0, 0];
      this.trip = undefined;
      this.settle();
      return 1;
    }
    return u;
  }
  /** From a place to the eye. */
  from(id: PlaceId, at: Whereabouts): Vec {
    const V = this.view;
    const down: Vec = [this.base[6], this.base[7], this.base[8]];
    const mine = add(add(this.off, down, this.place.radius), [V[6], V[7], V[8]], this.high);
    return id === this.place.id ? mine : add(between(id, this.place.id, at), mine);
  }
}
