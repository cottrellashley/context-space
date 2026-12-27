import { fields, spots } from '@hkp/border';
import type { Asset } from '@hkp/core';
import { type Kind, type Named, TYPES, type Type } from '@hkp/minimap';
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
const since = (field: string): number => FIELD[field] ?? 5200;
/** A place on the map of the mind, which goes from -1 to 1, as a part of the small one across and down. */
export const onMap = (x: number, y: number): readonly [number, number] => [0.5 + x * 0.42, 0.5 + y * 0.44];
/** Some stand a little further apart here than on the large one, because the words are larger beside it. */
const MOVED: Readonly<Record<string, readonly [number, number]>> = {
  philosophy: [0.55, 0.545],
  psychology: [0.7, 0.62],
  economics: [0.875, 0.31],
  society: [0.88, 0.49],
  physics: [0.15, 0.4],
};
/** The fields of the mind on the small map, where they are on the large one. */
export const minds: readonly Named[] = fields.map((f) => {
  const { x, y } = spots.get(f.id)!;
  return {
    id: f.id,
    name: f.id === 'logic' ? 'Logic' : f.name,
    at: MOVED[f.id] ?? onMap(x, y),
    from: since(f.id),
  };
});
/** Which field leans on which others, by what their subjects need. */
export const leans: readonly (readonly [string, string])[] = [
  ...new Set(
    fields.flatMap((f) =>
      f.subjects.flatMap((s) =>
        s.needs.flatMap(([id]) => {
          const other = fields.find((g) => g.subjects.some((x) => x.id === id));
          return other && other !== f ? [`${f.id} ${other.id}`] : [];
        }),
      ),
    ),
  ),
].map((l) => l.split(' ') as [string, string]);
/** The subjects of mathematics on the small map. The circle of what matter obeys is at their left. Set by hand. */
const MATHS: Readonly<Record<string, readonly [name: string, x: number, y: number]>> = {
  numbers: ['Number theory', 0.2, 0.09],
  algebra: ['Algebra', 0.52, 0.09],
  geometry: ['Geometry and\ntopology', 0.82, 0.13],
  combinatorics: ['Combinatorics\nand graphs', 0.2, 0.25],
  analysis: ['Analysis', 0.52, 0.26],
  diffeq: ['Differential\nequations', 0.82, 0.34],
  calculus: ['Calculus and\nlinear algebra', 0.52, 0.44],
  probability: ['Probability', 0.82, 0.53],
  optimization: ['Optimization\nand control', 0.52, 0.65],
  statistics: ['Statistics', 0.82, 0.69],
  games: ['Game theory', 0.52, 0.85],
  information: ['Information\ntheory', 0.82, 0.87],
};
export const mathematics: readonly Named[] = Object.entries(MATHS).map(([id, [name, x, y]]) => ({
  ...{ id, name, at: [x, y], from: since('mathematics') },
}));
/** The mathematics that matter obeys. */
const RULES = ['quantum', 'relativity', 'em', 'mechanics', 'statmech', 'fieldtheory'];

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
export function kindsAt(id: string, ago: number): readonly Kind[] {
  if (id === 'rules')
    return RULES.map((x) => ({
      id: `mind:${x}`,
      name: fields.flatMap((f) => f.subjects).find((s) => s.id === x)!.name,
    }));
  const field = fields.find((f) => f.id === id);
  if (field) return ago <= since(id) ? field.subjects.map((s) => ({ id: `mind:${s.id}`, name: s.name })) : [];
  const type: Type = TYPES.find((t) => t.id === id)!;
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
export function nearestTo(id: string, ago: number): number | undefined {
  const type = TYPES.find((t) => t.id === id);
  if (!type) return 5000;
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
