import {
  aboutX,
  aboutY,
  aboutZ,
  add,
  after,
  cross,
  type Mat,
  STILL,
  times,
  turned,
  unit,
  type Vec,
} from '@hkp/solid';

/** Metres. */
export const AU = 1.495978707e11;
export const PARSEC = 3.0856776e16;
export const EARTH = 6.371e6;
const D = Math.PI / 180;

export type PlaceId =
  | 'universe'
  | 'galaxy'
  | 'black-hole'
  | 'sagittarius-a'
  | 'solar-system'
  | 'sun'
  | 'supergiant'
  | 'red-dwarf'
  | 'neutron-star'
  | 'white-dwarf'
  | 'earth'
  | 'venus'
  | 'mars'
  | 'mercury'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune'
  | 'exoplanet'
  | 'moon'
  | 'comet';
/** Somewhere to be. Everything that can be gone to is one of these, and nothing else is known about it by the eye. */
export interface Place {
  readonly id: PlaceId;
  readonly name: string;
  /** What it is carried by. Its own place is measured from there, so that no number is ever very long. */
  readonly within?: PlaceId;
  /** How large it is, or 0 when it has no ground. */
  readonly radius: number;
  /** The closest that the eye can come to it, and where it stands when it arrives. */
  readonly near: number;
  readonly arrive: number;
  readonly from: readonly [along: number, above: number];
  /** Which way is up there. */
  readonly frame: Mat;
}

/** How far round the Galaxy the Sun is today, from the axis that its middle is measured by. */
export const SUN_AT = 0.5;
/** The directions of the Galaxy from where the Sun is: towards its middle, the way that the Sun goes, and north. */
export function galactic(sun: Vec): Mat {
  const [x, , z] = unit(times(sun, -1));
  return [x, z, 0, 0, 0, 1, z, -x, 0];
}
/** Where the Sun stands among the stars when spring begins, and where the Earth's north pole points (J2000). */
const SPRING: Vec = [-0.0548755604, 0.4941094279, -0.867666149];
const NORTH: Vec = [-0.4838350155, 0.7469822445, 0.4559837762];
const LAST = cross(SPRING, NORTH);
const equator = after(galactic(turned(aboutY(SUN_AT), [1, 0, 0])), [
  ...[SPRING[0], NORTH[0], LAST[0]],
  ...[SPRING[1], NORTH[1], LAST[1]],
  ...[SPRING[2], NORTH[2], LAST[2]],
] as unknown as Mat);
/** The plane that the planets go round in. The Earth's pole leans to where the Sun stands in June. */
const ecliptic = after(equator, aboutX(23.4392911 * D));
/** The black hole's mass, in Suns, and how far from it we are: GRAVITY Collaboration (2020). */
export const HEAVY = 4.261e6;
export const AWAY = 8246.7 * PARSEC;
/** Half of the width of the hole: what falls nearer than this does not come back. */
export const HOLE = 2 * HEAVY * 1476.625;
/**
 * Cygnus X-1 and the star beside it, as Miller-Jones and others (2021) measured them: the weight of the hole in Suns, and
 * how far apart they are, half the width of the star, in metres, and the years they take to go round each other.
 */
export const PAIR = { heavy: 21.2, apart: 3.65e10, wide: 1.55e10, years: 5.6 / 365.25 };
/**
 * Sirius, as Bond and others (2017) measured it: how far apart the two stars are in the mean, in metres, how stretched
 * their path is, the years of one round and when they were closest, and half the width and the heat of the bright one.
 */
export const SIRIUS = {
  apart: 19.8 * AU,
  stretch: 0.59,
  years: 50.13,
  near: 1994.6,
  wide: 1.193e9,
  kelvin: 9845,
};
export const SMALL_HOLE = 2 * PAIR.heavy * 1476.625;

const star = (id: PlaceId, name: string, near: number): Place => ({
  id,
  name,
  within: 'galaxy',
  radius: 0,
  near,
  arrive: 1e10,
  from: [0.7, 0.24],
  frame: after(aboutZ(0.22), aboutX(-0.15)),
});
/** Where the other stars are from here: along the galaxy from its middle, above it, and how far. */
const SKY: readonly (readonly [PlaceId, number, number, number])[] = [
  ['supergiant', 199.79, -8.96, 168.1],
  ['red-dwarf', 313.94, -1.93, 1.301],
  ['neutron-star', 184.56, -5.78, 2000],
  ['exoplanet', 69.71, -56.64, 12.47],
  ['white-dwarf', 227.23, -8.89, 2.64],
  ['black-hole', 71.33, 3.07, 2220],
];
type Neighbour = 'black-hole' | 'supergiant' | 'red-dwarf' | 'neutron-star' | 'white-dwarf' | 'exoplanet';
export function neighbours(sun: Vec): Record<Neighbour, Vec> {
  const frame = galactic(sun);
  return Object.fromEntries(
    SKY.map(([id, l, b, far]) => {
      const [cl, sl, cb, sb] = [Math.cos(l * D), Math.sin(l * D), Math.cos(b * D), Math.sin(b * D)];
      return [id, add(sun, turned(frame, [cl * cb, sl * cb, sb]), far * PARSEC)];
    }),
  ) as Record<Neighbour, Vec>;
}

/** A planet that is seen from as far off as shows it whole, with its axis leaning as it does. `room` is for its rings. */
const world = (
  id: PlaceId,
  name: string,
  radius: number,
  lean: number,
  above: number,
  room = 2.15,
): Place => ({
  id,
  name,
  within: 'sun',
  radius,
  near: radius * 0.1,
  arrive: radius * room,
  from: [0.35, above],
  frame: after(ecliptic, aboutZ(lean * D)),
});
export const places: Readonly<Record<PlaceId, Place>> = {
  universe: {
    id: 'universe',
    name: 'The universe',
    radius: 0,
    near: 4e23,
    arrive: 4e26,
    from: [0.4, 0.35],
    frame: STILL,
  },
  galaxy: {
    id: 'galaxy',
    name: 'The Milky Way',
    radius: 0,
    near: 3e19,
    arrive: 1.05e21,
    from: [0.5, 0.62],
    frame: STILL,
  },
  'sagittarius-a': {
    id: 'sagittarius-a',
    name: 'Sagittarius A*',
    radius: 0,
    near: HOLE * 5,
    arrive: HOLE * 26,
    from: [0.6, 0.2],
    frame: after(aboutZ(0.35), aboutX(-0.3)),
  },
  sun: {
    id: 'sun',
    name: 'The Sun',
    within: 'galaxy',
    radius: 0,
    near: 9e6,
    arrive: 2.3e9,
    from: [0.9, 0.2],
    frame: ecliptic,
  },
  'solar-system': {
    id: 'solar-system',
    name: 'The Solar System',
    within: 'sun',
    radius: 0,
    near: 4e11,
    arrive: 9e12,
    from: [0.9, 0.42],
    frame: ecliptic,
  },
  supergiant: star('supergiant', 'Betelgeuse', 3e4),
  'red-dwarf': star('red-dwarf', 'Proxima Centauri', 2e7),
  'neutron-star': star('neutron-star', 'The Crab pulsar', 3e4),
  'white-dwarf': star('white-dwarf', 'Sirius B', 7e6),
  'black-hole': { ...star('black-hole', 'Cygnus X-1', SMALL_HOLE * 5), arrive: SMALL_HOLE * 26 },
  earth: {
    id: 'earth',
    name: 'The Earth',
    within: 'sun',
    radius: EARTH,
    near: 2.2e-35,
    arrive: 1.3e7,
    from: [0.35, 0.36],
    frame: equator,
  },
  venus: {
    id: 'venus',
    name: 'Venus',
    within: 'sun',
    radius: 6.0518e6,
    near: 6e5,
    arrive: 1.3e7,
    from: [0.35, 0.2],
    frame: ecliptic,
  },
  mars: {
    id: 'mars',
    name: 'Mars',
    within: 'sun',
    radius: 3.3895e6,
    near: 4e5,
    arrive: 7.3e6,
    // the volcanoes and the canyon are on this side
    from: [-1.75, 0.12],
    frame: after(ecliptic, after(aboutY(-97.1 * D), aboutZ(25.19 * D))),
  },
  mercury: world('mercury', 'Mercury', 2.4397e6, 0.03, 0.2),
  jupiter: world('jupiter', 'Jupiter', 6.9911e7, 3.13, 0.12),
  saturn: world('saturn', 'Saturn', 5.8232e7, 26.73, 0.32, 4.3),
  uranus: world('uranus', 'Uranus', 2.5362e7, 97.77, 0.3, 3.4),
  neptune: world('neptune', 'Neptune', 2.4622e7, 28.32, 0.16),
  exoplanet: {
    ...star('exoplanet', 'TRAPPIST-1 e', 6e5),
    radius: 0.92 * EARTH,
    arrive: 1.35e7,
    from: [0.55, 0.2],
  },
  moon: {
    id: 'moon',
    name: 'The Moon',
    within: 'earth',
    radius: 1.7374e6,
    near: 5e5,
    arrive: 5e6,
    // from the side that the Earth sees
    from: [0.05, 0.12],
    frame: equator,
  },
  comet: {
    id: 'comet',
    name: 'Halley’s Comet',
    within: 'sun',
    radius: 0,
    near: 1.6e4,
    arrive: 5e4,
    from: [0.9, 0.5],
    frame: ecliptic,
  },
};

/** Mean distance, stretch, where the near point is and where it was at the start of 2000, and the years it takes. */
export const PLANETS = [
  ['Mercury', 0.3871, 0.2056, 77.46, 252.25, 0.2408, 2.44e6, 'matter', 4.52e9],
  ['Venus', 0.7233, 0.0068, 131.53, 181.98, 0.6152, 6.052e6, 'ochre', 4.55e9],
  ['The Earth', 1, 0.0167, 102.95, 100.46, 1, 6.371e6, 'sea', 4.5e9],
  ['Mars', 1.5237, 0.0934, 336.04, 355.45, 1.8808, 3.39e6, 'ochre', 4.55e9],
  ['Jupiter', 5.2034, 0.0484, 14.75, 34.4, 11.862, 6.991e7, 'ochre', 4.564e9],
  ['Saturn', 9.5371, 0.0542, 92.43, 49.94, 29.457, 5.823e7, 'warm', 4.563e9],
  ['Uranus', 19.191, 0.0472, 170.96, 313.23, 84.02, 2.536e7, 'sea', 4.5625e9],
  ['Neptune', 30.069, 0.0086, 44.97, 304.88, 164.79, 2.462e7, 'sea', 4.562e9],
] as const;

/** The planets by the names that the rest of the universe knows them by, from the Sun outwards. */
export const PLANET_IDS = [
  'mercury',
  'venus',
  'earth',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
] as const satisfies readonly PlaceId[];
/** Kepler's equation: how far round something is, seen from the middle of its path. */
export function anomaly(mean: number, e: number): number {
  const m = Math.atan2(Math.sin(mean), Math.cos(mean));
  let E = e > 0.8 ? Math.PI * Math.sign(m || 1) : m;
  for (let i = 0; i < 12; i++) {
    const d = (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-9) break;
  }
  return E;
}
/** Where a planet is, `turns` times round since the start of 2000, measured in the plane that they share. */
export function planetAt(i: number, turns: number, size = 1): Vec {
  const [, a, e, near, start] = PLANETS[i]!;
  const E = anomaly((start - near) * D + turns * 2 * Math.PI, e);
  const [x, z] = [a * (Math.cos(E) - e), a * Math.sqrt(1 - e * e) * Math.sin(E)];
  const w = near * D;
  const k = AU * size;
  return [(x * Math.cos(w) - z * Math.sin(w)) * k, 0, -(x * Math.sin(w) + z * Math.cos(w)) * k];
}

/** Where each place is inside the one that carries it, now. The rest of the world is worked out from this. */
export type Whereabouts = Readonly<Record<PlaceId, Vec>>;
const chain = (id: PlaceId): PlaceId[] => {
  const out: PlaceId[] = [id];
  for (let p = places[id].within; p; p = places[p].within) out.push(p);
  return out;
};
/** From one place to another. Only what the two do not share is added up, so near things stay exact. */
export function between(a: PlaceId, b: PlaceId, at: Whereabouts): Vec {
  const [up, down] = [chain(a), chain(b)];
  while (up.length && down.length && up.at(-1) === down.at(-1)) {
    up.pop();
    down.pop();
  }
  let v: Vec = [0, 0, 0];
  for (const p of down.reverse()) v = add(v, at[p]);
  for (const p of up) v = add(v, at[p], -1);
  return v;
}
export const local = (lon: number, lat: number): Vec => [
  Math.cos(lat * D) * Math.cos(lon * D),
  Math.sin(lat * D),
  -Math.cos(lat * D) * Math.sin(lon * D),
];
/** East and south at a place, in the frame of its ball. */
export function waysAt(lon: number, lat: number): [east: Vec, south: Vec] {
  const [a, b] = [lon * D, lat * D];
  return [
    [-Math.sin(a), 0, -Math.cos(a)],
    [Math.sin(b) * Math.cos(a), -Math.cos(b), -Math.sin(b) * Math.sin(a)],
  ];
}
export const ofSun = (turn: number): Vec => times(turned(aboutY(turn), [1, 0, 0]), AWAY);
