import { CIRCLE, fields, type Note, rules, spots } from '@hkp/border';
import type { Asset, Shelf, Spot, State, Universe } from '@hkp/core';
import { firsts, ideaOf, under } from '@hkp/portals';
import { type Records, readWhen } from '@hkp/records';
import type { PlaceId } from './places.ts';

/** The fields and subjects of the mind have names of their own, because there is an Earth in both worlds. */
const PREFIX = 'mind:';
export const inMind = (id: string): string => PREFIX + id;
/** The field or subject that a name is for, if it is for one. */
export const ofMind = (id: string | undefined): string | undefined =>
  id?.startsWith(PREFIX) ? id.slice(PREFIX.length) : undefined;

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
  ['mathematics', 'geometry'],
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
  exoplanet: 'planets',
  comet: 'planets',
  supergiant: 'stars',
  'red-dwarf': 'stars',
  'neutron-star': 'stars',
  'white-dwarf': 'stars',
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
export const placeFor = (subject: string): string | undefined =>
  PLACES[subject] ?? // a rule with nothing of its own is seen in what the case under it is seen in
  rules.find((r) => r.seen && (r.id === subject || r.of === subject))?.seen;

/**
 * The fields and subjects of the mind as assets, so that they can be chosen, linked to and come back to like everything
 * else. They have been there for as long as anybody looks: when each one began is not written down here.
 */
export function mindShelf(universe: Universe): Shelf {
  const known = new Map<string, Asset>();
  const put = (id: string, name: string, type: string, say: string): void => {
    const place = placeFor(id);
    const there = place && !universe.objects[place] ? universe.asset(place) : undefined;
    known.set(inMind(id), {
      ...{ id: inMind(id), name, type, kind: type, tags: ['subject'], say },
      ...{
        from: Number.NEGATIVE_INFINITY,
        to: Number.POSITIVE_INFINITY,
        across: 1,
        over: Number.POSITIVE_INFINITY,
      },
      arrive: there ? { ...there.arrive, at: there.arrive.at ?? there.id } : { year: 2026, across: 1 },
      links: there ? [{ as: 'seen in', to: there.id, name: there.name }] : [],
      source: { title: 'Written for this project', url: '' },
    });
  };
  for (const f of fields) {
    put(f.id, f.name, 'field', `${f.subjects.length} subjects.`);
    for (const s of f.subjects) put(s.id, s.name, 'subject', f.name);
  }
  put(CIRCLE.id, CIRCLE.name, 'field', CIRCLE.say);
  // a rule has no date: it holds at all of them
  for (const r of rules) put(r.id, r.name, 'rule', r.say);
  const nowhere = (): undefined => undefined;
  return {
    loose: [...known.values()].map((asset) => ({ asset, where: nowhere })),
    asset: (id) => known.get(id),
    where: nowhere,
  };
}

/** Where a thing is on the map of the mind: at the subject that studies it, and an idea a little below that. */
export function spotIn(universe: Universe): (id: string) => Spot | undefined {
  /** How many ideas each subject has beside it already. */
  const beside = new Map<string, string[]>();
  return (id) => {
    const own = ofMind(id);
    const asset = own === undefined ? universe.asset(id) : undefined;
    const on = own ?? ideaOf(id)?.on ?? subjectOf(id, asset?.tags);
    const spot = on === undefined ? undefined : spots.get(on);
    if (on === undefined || !spot) return undefined;
    const { x, y, across } = spot;
    if (own !== undefined) return { object: id, at: [x, y], across };
    // a thing of the universe only leads to the subject, and is not in the mind itself
    if (asset?.type !== 'idea') return { object: inMind(on), at: [x, y], across, wide: 0 };
    const ideas = beside.get(on) ?? [];
    if (!ideas.includes(id)) beside.set(on, [...ideas, id]);
    const n = Math.max(0, ideas.indexOf(id) < 0 ? ideas.length : ideas.indexOf(id));
    // the first is right below it, and the others go to its left and right by turns
    const aside = Math.ceil(n / 2) * (n % 2 ? -1 : 1) * 0.05;
    return { object: inMind(on), at: [x + aside, y + 0.045], across, wide: across * 3 };
  };
}
/** Who and what held an idea, since when, in the order of time. */
function holdersOf(records: Records, idea: string): readonly { id: string; name: string; year: number }[] {
  return (records.get(idea)?.links ?? [])
    .flatMap((l) => {
      const by = l.as === 'held by' ? records.get(l.to) : undefined;
      return by && l.when ? { id: by.id, name: by.name, year: readWhen(l.when).from } : [];
    })
    .sort((a, b) => a.year - b.year);
}
/** Where an idea that has a portal was held first. Each of them leads back to the Earth, to that place and that year. */
function placesOf(universe: Universe, id: string): { id: string; name: string; year: number; to(): void }[] {
  const lens = under(id)!.id;
  const go = (at: State['at'], year: number, across: number): void =>
    universe.go({
      ...{ object: 'earth', at, across, year, lens, running: false },
      ...(universe.state.shown === 'mind' && { shown: 'both' }),
    });
  const places = ideaOf(id)!.marks.map((m) => ({
    ...{ id: `${id} ${m.place}`, name: m.place, year: m.from },
    to: () => go(m.at, m.from, 5e6),
  }));
  // the places tell how it travelled, and where there are hardly any the first states do
  const states = (places.length > 2 ? [] : firsts(id)).flatMap(({ state, year }) => {
    const name = universe.asset(`state-${state}`)?.name;
    const at = universe.where(`state-${state}`, year);
    return name && at ? [{ id: `state-${state}`, name, year, to: () => go(at, year, 7e6) }] : [];
  });
  return [...places, ...states].sort((a, b) => a.year - b.year);
}
/** The ideas from the records that can be seen in the mind now. */
export const notesIn = (universe: Universe, records: Records): Note[] =>
  universe.mind.seen.flatMap(({ asset, id, at, strength }) => {
    const by = asset.type === 'idea' && at ? (ideaOf(id)?.on ?? subjectOf(id, asset.tags)) : undefined;
    if (!by) return [];
    const { picked } = universe.state;
    const held = ideaOf(id)
      ? placesOf(universe, id)
      : holdersOf(records, id).map((h) => ({ ...h, to: () => universe.visit(h.id, { year: h.year }) }));
    // it stays open while the reader goes from one who held it to the next
    const chosen = picked === id || held.some((h) => h.id === picked);
    return { id, name: asset.name, at: at!, by, strength, chosen, held };
  });
/** What to go to in the universe for a subject, where that is something that the view can be held on. */
export function bodyFor(universe: Universe, id: string): string | undefined {
  const place = placeFor(id);
  return place && universe.objects[place] ? place : undefined;
}
