import { type PlaceId, places } from './places.ts';
import { lives } from './stars.ts';

/**
 * Where in the universe something is found: with what is held, from how far off, when, and whether the lens has to show
 * states. What is left out does not matter.
 */
export interface Fit {
  /** The things that can be held when this is seen. */
  readonly with?: readonly PlaceId[];
  /** From how near to how far off the eye may be, in metres. */
  readonly high?: readonly [near: number, far: number];
  /** From when until when, in years before 2026. */
  readonly when?: readonly [from: number, until: number];
  readonly states?: true;
}
/** The universe as the eye sees it. */
export interface Moment {
  /** The one thing that is held in the middle. */
  readonly at: PlaceId;
  /** How far off the eye is, in metres. */
  readonly high: number;
  /** Years before 2026. */
  readonly ago: number;
  /** Whether the lens shows the states of history. */
  readonly states: boolean;
}
export const fits = (f: Fit, m: Moment): boolean =>
  (!f.with || f.with.includes(m.at)) &&
  (!f.high || (m.high >= f.high[0] && m.high <= f.high[1])) &&
  (!f.when || (m.ago <= f.when[0] && m.ago >= f.when[1])) &&
  (!f.states || m.states);

/** A name in space. What lies on the ground of something comes from the records. */
export interface Label {
  readonly id: string;
  readonly name: string;
  /** It is seen when any one of these fits. */
  readonly seen: readonly Fit[];
  /** Which comes first when there is not room for every name. */
  readonly rank: number;
  /** What a touch on it holds next. Without this it is only scenery. */
  readonly holds?: PlaceId;
}

/** What was one cloud once, with the Sun. */
export const HOME: readonly PlaceId[] = ['solar-system', 'sun', 'venus', 'earth', 'moon', 'mars'];
const STARS: readonly PlaceId[] = ['sun', 'supergiant', 'red-dwarf', 'neutron-star', 'black-hole'];
const FAR = Number.POSITIVE_INFINITY;
/** A planet has its name from beside another one to well outside the Solar System, but not when it fills the page. */
const planet = (id: PlaceId | undefined): Fit[] => [
  { with: HOME.filter((h) => h !== id), high: [5.6e8, 1.3e15] },
  ...(id ? [{ with: [id], high: [5.6e8, 1.3e15] as const }] : []),
];
const chosen = (id: PlaceId, rank: number, ...seen: Fit[]): Label => ({
  id,
  name: places[id].name,
  rank,
  holds: id,
  seen,
});
const scenery = (name: string, rank: number): Label => ({ id: name, name, rank, seen: planet(undefined) });

/** Everything in space that has a name, and where in the universe it is found. */
export const labels: readonly Label[] = [
  // not from outside everything, where it would be one grain among them all
  chosen('galaxy', 9, { high: [8e22, 7e26] }),
  chosen('sagittarius-a', 9, { high: [3e19, 1e23] }, { with: ['sagittarius-a'], high: [6e13, 1e23] }),
  chosen('sun', 9, { with: HOME, high: [0, 3e22] }, { high: [3e19, 3e22], when: [4.568e9, -FAR] }),
  chosen('supergiant', 7, {
    with: [...HOME, ...STARS, 'exoplanet'],
    high: [4e17, 4e20],
    when: [lives.supergiant.born, -FAR],
  }),
  chosen('red-dwarf', 7, {
    with: [...HOME, 'red-dwarf'],
    high: [3e15, 6e18],
    when: [lives['red-dwarf'].born, -FAR],
  }),
  chosen('neutron-star', 7, {
    with: [...HOME, ...STARS, 'exoplanet'],
    high: [5e18, 8e20],
    when: [lives['neutron-star'].born, -FAR],
  }),
  chosen('black-hole', 7, {
    with: [...HOME, ...STARS, 'exoplanet'],
    high: [5e18, 8e20],
    when: [lives['black-hole'].born, -FAR],
  }),
  chosen('exoplanet', 7, { with: [...HOME, 'exoplanet'], high: [6e16, 4e19], when: [7.6e9, -FAR] }),
  chosen('earth', 8, ...planet('earth')),
  chosen('venus', 6, ...planet('venus')),
  chosen('mars', 6, ...planet('mars')),
  chosen('moon', 5, { with: ['earth', 'moon'], high: [1.7e8, 1.3e10] }),
  scenery('Mercury', 4),
  scenery('Jupiter', 6),
  scenery('Saturn', 6),
  scenery('Uranus', 4),
  scenery('Neptune', 4),
];
