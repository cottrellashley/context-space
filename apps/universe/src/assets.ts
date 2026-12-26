import { type PlaceId, places } from './places.ts';
import { lives } from './stars.ts';
import file from './things.json' with { type: 'json' };
import type { Asset, Fit } from './universe.ts';

/** What was one cloud once, with the Sun. */
export const HOME: readonly PlaceId[] = ['solar-system', 'sun', 'venus', 'earth', 'moon', 'mars'];
const STARS: readonly PlaceId[] = ['sun', 'supergiant', 'red-dwarf', 'neutron-star', 'black-hole'];
const FAR = Number.POSITIVE_INFINITY;
/** A planet has its name from beside another one to well outside the Solar System, but not when it fills the page. */
const planet = (id: PlaceId | undefined): Fit[] => [
  { with: HOME.filter((h) => h !== id), high: [5.6e8, 1.3e15] },
  ...(id ? [{ with: [id], high: [5.6e8, 1.3e15] as const }] : []),
];
const chosen = (id: PlaceId, rank: number, ...seen: Fit[]): Asset => ({
  id,
  name: places[id].name,
  rank,
  holds: id,
  seen,
});
const scenery = (name: string, rank: number): Asset => ({ id: name, name, rank, seen: planet(undefined) });

/** Everything that has a name, and where in the universe it is found. */
export const assets: readonly Asset[] = [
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
  ...(file.things as unknown as Asset[]),
];
