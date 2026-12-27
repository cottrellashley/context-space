import { thing } from '@hkp/chosen';
import { type PlaceId, places } from './places.ts';

/**
 * Long before a real star was made there were others like it. At such a date the place of the real one is taken by an
 * unnamed one of its kind, which lives the same life at another time.
 */
interface Kin {
  /** The years before today, in the life of the real one, that has the most to see. */
  readonly best: number;
  /** Whether the first of the kind can have been no older than the kind. The others live too fast for it to matter. */
  readonly slow?: true;
  /** Stages that only the real one had, because they tell where it is from here or how it was found. */
  readonly own?: readonly number[];
}
const KIN: Partial<Record<PlaceId, Kin>> = {
  supergiant: { best: 3e4 },
  'red-dwarf': { best: 4.9e9, slow: true, own: [0] },
  'neutron-star': { best: -100 },
  'white-dwarf': { best: 1.2606e8, own: [0] },
  'black-hole': { best: -1000 },
  exoplanet: { best: 6e9, slow: true, own: [9, 1] },
};
const later = new Map<string, number>();

/** How much earlier than the real one the star or planet lives that is there now. It is nothing for the real one. */
export const earlier = (id: string): number => later.get(id) ?? 0;
/** A date in the life of the real one, from the date that it is. */
export const own = (id: string, ago: number): number => ago - earlier(id);
/** Its stages, at the dates at which it goes through them. */
export function stagesOf(id: string) {
  const by = earlier(id);
  const { stages } = thing(id)!;
  if (!by) return stages;
  const not = KIN[id as PlaceId]?.own ?? [];
  return stages.filter((s) => !not.includes(s.at)).map((s) => ({ ...s, at: s.at + by }));
}
/** The name of the real one, or of the kind when it is another. */
export const called = (id: PlaceId): string => (earlier(id) ? kindName(id) : places[id].name);
const kindName = (id: PlaceId): string => (id === 'exoplanet' ? 'A rocky planet' : thing(id)!.name);

/** Chooses which one is there for somebody who comes at a date. Whoever is with an unnamed one already stays with it. */
export function meet(id: PlaceId, ago: number): void {
  const kin = KIN[id];
  const t = kin && thing(id);
  if (!t) return;
  const since = t.since?.at ?? t.began;
  if (ago <= t.began || ago > since) {
    later.delete(id);
    return;
  }
  const by = earlier(id);
  const end = t.stages.at(-1)!.at;
  if (by && ago <= t.began + by && ago >= end + by) return;
  const best = ago - kin.best;
  later.set(id, kin.slow ? Math.min(best, since - t.began) : best);
}
/** Every place but this one has the real one again. */
export function part(id: PlaceId): void {
  for (const k of later.keys()) if (k !== id) later.delete(k);
}
