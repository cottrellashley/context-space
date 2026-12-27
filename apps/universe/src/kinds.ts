import { fields } from '@hkp/border';
import type { Asset } from '@hkp/core';
import type { Kind, Type } from '@hkp/minimap';
import { NOW, universe } from './universe.ts';

/**
 * What the discs of the map hold. The universe says what there is at a date, and here it gets the few words that fit on
 * a disc: the kind where we show one of many, and the name where there is only one. The first come first.
 */
const CALLED: Readonly<Record<string, readonly [name: string, gloss?: string]>> = {
  earth: ['The Earth'],
  sun: ['The Sun'],
  moon: ['The Moon'],
  supergiant: ['Supergiant', 'Betelgeuse'],
  'black-hole': ['Black hole', 'Cygnus X-1'],
  'neutron-star': ['Neutron star', 'the Crab pulsar'],
  'white-dwarf': ['White dwarf', 'Sirius B'],
  mars: ['Mars'],
  exoplanet: ['Exoplanet', 'TRAPPIST-1 e'],
  'red-dwarf': ['Red dwarf', 'Proxima Centauri'],
  'sagittarius-a': ['Sagittarius A*', 'a giant black hole'],
  comet: ['Comet', 'Halley’s Comet'],
  venus: ['Venus'],
  jupiter: ['Jupiter'],
  saturn: ['Saturn'],
  mercury: ['Mercury'],
  uranus: ['Uranus'],
  neptune: ['Neptune'],
};
const RANK = Object.keys(CALLED);
const rank = (a: Asset): number => {
  const i = RANK.indexOf(a.id);
  return i < 0 ? RANK.length : i;
};
/** Before writing, the first of them were counting and measuring. Logic begins with Aristotle. Set by hand. */
const FIELD: Readonly<Record<string, number>> = { logic: 2375, computing: 90 };
const ideas = fields.map((f) => ({
  kind: { id: `mind:${f.id}`, name: f.name },
  since: FIELD[f.id] ?? 5200,
}));

const year = (y: number): string => {
  const n = Math.floor(y);
  return n > 0 ? String(n) : `${(1 - n).toLocaleString('en-GB')} BC`;
};
function dates({ from, to }: Asset): string | undefined {
  if (from < -1e5 || !Number.isFinite(from)) return undefined;
  if (!Number.isFinite(to)) return `since ${year(from)}`;
  // a year is counted from its beginning to its end
  const last = to - from > 1 ? to - 0.01 : from;
  return last - from < 1 ? year(from) : `${year(from)} to ${year(last)}`;
}
const told = (a: Asset, ago: number): Kind => {
  const known = CALLED[a.id];
  // before the one that we know there were others of its kind, and those have no name
  const [name, gloss] = known ? [known[0], thereAt(a.id, ago) ? known[1] : undefined] : [a.name, dates(a)];
  return { id: a.id, name, ...(gloss && { gloss }) };
};

/** Everything of a type that exists at a date. */
export function kindsAt(type: Type, ago: number): readonly Kind[] {
  if (type.id === 'ideas') return ideas.filter((i) => ago <= i.since).map((i) => i.kind);
  const within = type.within ? Math.max(type.within[0], ago * type.within[1]) : 0;
  const list = universe
    .kinds(type.tags, NOW - ago, { within })
    // of some it is not written since when they are there, so they cannot be placed
    // and there were other comets before this one, but only this one is drawn
    .filter((a) => Number.isFinite(a.from) && (a.id !== 'comet' || thereAt(a.id, ago)))
    .sort((a, b) => rank(a) - rank(b));
  const all = list.map((a) => told(a, ago));
  // there is one of these, and it is no kind of anything
  return type.id === 'galaxies' ? [...all, { id: 'universe', name: 'The universe' }] : all;
}
/** The nearest date, in years before today, at which there is anything of a type. */
export function nearestTo(type: Type, ago: number): number | undefined {
  if (type.id === 'ideas') return 5000;
  const y = universe.nearest(type.tags, NOW - ago);
  return y === undefined ? undefined : Math.max(0, NOW - y);
}
/** When a star became what its name says. Before that it was another kind of star. */
const DIED: Readonly<Record<string, number>> = { 'neutron-star': 972, 'white-dwarf': 126077316 };
/** Whether this very thing exists at a date, and not only others of its kind. */
export function thereAt(id: string, ago: number): boolean {
  const a = universe.asset(id);
  return !a || (a.from <= NOW - ago && a.to >= NOW - ago && ago <= (DIED[id] ?? Number.POSITIVE_INFINITY));
}
