import { type Ago, type Curve, clamp, curve, DEGREE, facing, type Globe, TAU } from '@hkp/engine';

/** How the Moon is being held. One plain value, so a page can set it as well as a finger can. */
export interface Held {
  /** How far it has been turned to the east of where it would be by itself, in radians. */
  readonly turn: number;
  /** How far it has been tipped towards the reader, in radians. */
  readonly tilt: number;
  /** How fast it is turning since it was thrown, in radians a second. */
  readonly speed: number;
  /** Nobody has taken hold of it yet, so it moves by itself. */
  readonly free: boolean;
}

export const START: Held = { turn: 0, tilt: 0, speed: 0, free: true };

/** What the pose of the Moon follows from, besides the hand. */
export interface When {
  readonly ago: Ago;
  readonly seconds: number;
  readonly now: { readonly circling: number };
}

/** How long it takes to go round once, in seconds. */
export const ROUND = 120;
/** The longitude that faces the reader at the start, when it goes round something. It is also where on its round it is then. */
export const FIRST = -40 * DEGREE;

/** As seen from the Earth it rocks from side to side and nods, a little out of step, by as much as it truly does. */
const ROCKS = 7.9 * DEGREE;
const NODS = 6.7 * DEGREE;
const ONCE = 44;

/**
 * The side that is shown at each age when it is seen by itself: years ago, longitude and latitude. It is the side that we know, but
 * for the time when the great basin on the far side was made.
 */
const VIEWS: readonly (readonly [ago: Ago, lon: number, lat: number])[] = [
  [0, 0, 0],
  [3.93e9, 0, 6],
  [4.1e9, -30, 0],
  [4.232e9, -150, -28],
  [4.3e9, -155, -26],
  [4.43e9, -60, 0],
  [4.499e9, 0, 6],
];
const line = (which: 1 | 2): Curve =>
  curve(VIEWS.map((view) => ({ at: view[0], value: view[which] * DEGREE })));
const lons = line(1);
const lats = line(2);

/** The place that faces the reader when nobody has turned it, less what it moves by itself. In radians. */
export function homeAt({ ago, now }: When): readonly [lon: number, lat: number] {
  const alone = 1 - now.circling;
  return [lons.at(ago) * alone, lats.at(ago) * alone + 0.1 * now.circling];
}

/** How far it has moved by itself. */
export function strayed({ seconds, now }: When): readonly [lon: number, lat: number] {
  const alone = 1 - now.circling;
  const u = (seconds / ONCE) * TAU;
  return [
    now.circling * (FIRST - (seconds / ROUND) * TAU) + alone * ROCKS * Math.sin(u),
    alone * NODS * Math.sin(u * 0.83 + 0.9) - alone * NODS * Math.sin(0.9),
  ];
}

/** Put the globe as it is held at a moment. North is up. */
export function pose(globe: Globe, held: Held, when: When, size = 0.5): Globe {
  const [lon, lat] = homeAt(when);
  const [across, up] = held.free ? strayed(when) : [0, 0];
  return globe.set(facing(lon + held.turn + across, clamp(lat + held.tilt + up, -1.5, 1.5)), 1, size);
}
