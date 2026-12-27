import { fields } from '@hkp/border';
import { thing } from '@hkp/chosen';
import type { Kind, Type } from '@hkp/minimap';
import { places } from './places.ts';
import { NOW, records } from './universe.ts';

/** What can be on a disc: something that can be gone to, with its tags and the years between which it exists. */
interface Known extends Kind {
  readonly tags: readonly string[];
  readonly from: number;
  readonly to: number;
}
/** What the discs call the bodies: by their kind where we show one of many, and by name where there is one. */
const CALLED: Readonly<Record<string, readonly [tag: string, name: string, gloss?: string]>> = {
  earth: ['planet', 'The Earth'],
  sun: ['star', 'The Sun'],
  moon: ['moon', 'The Moon'],
  supergiant: ['star', 'Supergiant', 'Betelgeuse'],
  'black-hole': ['black-hole', 'Black hole', 'Cygnus X-1'],
  'neutron-star': ['star', 'Neutron star', 'the Crab pulsar'],
  mars: ['planet', 'Mars'],
  exoplanet: ['planet', 'Exoplanet', 'TRAPPIST-1 e'],
  'red-dwarf': ['star', 'Red dwarf', 'Proxima Centauri'],
  'sagittarius-a': ['black-hole', 'Sagittarius A*', 'a giant black hole'],
  venus: ['planet', 'Venus'],
  jupiter: ['planet', 'Jupiter'],
  saturn: ['planet', 'Saturn'],
  mercury: ['planet', 'Mercury'],
  uranus: ['planet', 'Uranus'],
  neptune: ['planet', 'Neptune'],
  'solar-system': ['system', 'The Solar System'],
  galaxy: ['galaxy', 'The Milky Way'],
  universe: ['universe', 'The universe'],
};
/** Until this the star that is now the Crab pulsar had not burst, so it was no neutron star. */
const SINCE: Readonly<Record<string, number>> = { 'neutron-star': 972 };
/** Before writing the first of them were counting and measuring. Logic begins with Aristotle. */
const FIELD: Readonly<Record<string, number>> = { logic: 2375 };

const bodies: readonly Known[] = Object.entries(CALLED).flatMap(([id, [tag, name, gloss]]) => {
  if (!(id in places)) return [];
  const from = SINCE[id] ?? thing(id)?.began ?? 0;
  return [{ id, name, tags: [tag], from: NOW - from, to: Number.POSITIVE_INFINITY, ...(gloss && { gloss }) }];
});
const year = (y: number): string => {
  const n = Math.floor(y);
  return n > 0 ? String(n) : `${(1 - n).toLocaleString('en-GB')} BC`;
};
const written: readonly Known[] = records.all.flatMap((e) => {
  // what is in the sky is above, under the name that the picture has for it
  if (e.id in places || ['cygnus-x-1', 'crab-nebula', 'halleys-comet'].includes(e.id)) return [];
  const { from, to } = records.span(e);
  // a year is counted from its beginning to its end
  const last = to - from > 1 ? to - 0.01 : from;
  const gloss =
    from < -1e5 || !Number.isFinite(from)
      ? undefined
      : !Number.isFinite(to)
        ? `since ${year(from)}`
        : last - from < 1
          ? year(from)
          : `${year(from)} to ${year(last)}`;
  return [{ id: e.id, name: e.name, tags: e.tags ?? [], from, to, ...(gloss && { gloss }) }];
});
const ideas: readonly Known[] = fields.map((f) => ({
  ...{ id: `mind:${f.id}`, name: f.name, tags: ['field'] },
  ...{ from: NOW - (FIELD[f.id] ?? 5200), to: Number.POSITIVE_INFINITY },
}));
const all = [...bodies, ...written, ...ideas];

/** A tag and every narrower one, so that a battle is an event. */
const wider = (tag: string): readonly string[] => [
  tag,
  ...((records.tags[tag] as { in?: readonly string[] } | undefined)?.in ?? []).flatMap(wider),
];
const byType = new Map<string, readonly Known[]>();
const of = (type: Type): readonly Known[] => {
  let list = byType.get(type.id);
  if (!list) {
    list = all.filter((k) => k.tags.flatMap(wider).some((t) => type.tags.includes(t)));
    byType.set(type.id, list);
  }
  return list;
};
const slack = (type: Type, ago: number): number =>
  type.within ? Math.max(type.within[0], ago * type.within[1]) : 0;

/** Everything of a type that exists at a date. A stand-in until the core answers this itself. */
export function kindsAt(type: Type, ago: number): readonly Kind[] {
  const [y, s] = [NOW - ago, slack(type, ago)];
  const near = of(type).filter((k) => k.from <= y + s && k.to >= y - s);
  if (!type.within) return near;
  return [...near].sort((a, b) => Math.abs(a.from - y) - Math.abs(b.from - y));
}
/** Whether something exists at a date. */
export const thereAt = (id: string, ago: number): boolean =>
  all.some((k) => k.id === id && k.from <= NOW - ago && k.to >= NOW - ago);
/** The nearest date, in years before today, at which there is anything of a type. */
export function nearestTo(type: Type, ago: number): number | undefined {
  let best: number | undefined;
  for (const { from, to } of of(type)) {
    const middle = Number.isFinite(to) && Number.isFinite(from) ? (from + to) / 2 : from + 1;
    const t = NOW - (Number.isFinite(from) ? middle : to);
    if (
      t >= 0 &&
      (best === undefined ||
        Math.abs(Math.log((t + 30) / (ago + 30))) < Math.abs(Math.log((best + 30) / (ago + 30))))
    )
      best = t;
  }
  return best;
}
