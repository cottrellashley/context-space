import type { PlaceId } from './places.ts';

/** Which subject of the mind studies a thing in the universe, by what is known of it. The first that fits is taken. */
const BY_TAG: readonly (readonly [tag: string, subject: string])[] = [
  ['electricity', 'em'],
  ['quantum-mechanics', 'quantum'],
  ['black-hole', 'relativity'],
  ['star', 'stars'],
  ['galaxy', 'stars'],
  ['supernova-remnant', 'stars'],
  ['nebula', 'stars'],
  ['planet', 'planets'],
  ['ice-giant', 'planets'],
  ['system', 'planets'],
  ['comet', 'planets'],
  ['landing', 'planets'],
  ['particle', 'atoms'],
  ['eruption', 'rocks'],
  ['volcano', 'rocks'],
  ['canyon', 'rocks'],
  ['basin', 'rocks'],
  ['continent', 'deeptime'],
  ['geology', 'rocks'],
  ['astronomy', 'stars'],
  ['chemistry', 'inorganic'],
  ['philosophy', 'thinkers'],
  ['war', 'ir'],
  ['battle', 'ir'],
  ['treaty', 'ir'],
  ['warfare', 'ir'],
  ['politics', 'politics'],
  ['state', 'politics'],
  ['animal', 'behaviour'],
  ['bird', 'behaviour'],
  ['car', 'mechanics'],
  ['machine', 'mechanics'],
];
const BY_PLACE: Readonly<Partial<Record<PlaceId, string>>> = {
  universe: 'cosmology',
  galaxy: 'stars',
  'solar-system': 'planets',
  sun: 'stars',
  earth: 'deeptime',
  moon: 'planets',
  mars: 'planets',
  venus: 'planets',
  mercury: 'planets',
  jupiter: 'planets',
  saturn: 'planets',
  uranus: 'planets',
  neptune: 'planets',
  exoplanet: 'planets',
  supergiant: 'stars',
  'red-dwarf': 'stars',
  'neutron-star': 'stars',
  'black-hole': 'relativity',
  'sagittarius-a': 'relativity',
};
/** Where in the universe a subject can be seen at work, for those that have such a place here. */
const PLACES: Readonly<Record<string, string>> = {
  em: 'kite-experiment',
  relativity: 'black-hole',
  cosmology: 'universe',
  stars: 'sun',
  planets: 'solar-system',
  deeptime: 'pangaea',
  politics: 'constitutional-convention',
  ir: 'treaty-of-paris',
};
export function subjectOf(id: string, tags: readonly string[] = []): string | undefined {
  return BY_PLACE[id as PlaceId] ?? BY_TAG.find(([tag]) => tags.includes(tag))?.[1];
}
export const placeFor = (subject: string): string | undefined => PLACES[subject];
