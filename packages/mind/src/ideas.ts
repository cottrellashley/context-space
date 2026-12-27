import { type Idea as Portal, subjects } from '@hkp/portals';
import land from '@hkp/portals/land.json' with { type: 'json' };
import type { Idea } from './idea.ts';
import { mathematics } from './mathematics.ts';

type Run = readonly [from: number, to: number, is: string, likely?: number];
const lands = land as unknown as Readonly<Record<string, Readonly<Record<string, readonly Run[]>>>>;

/** Only a belief or a way of living can be held. What people earned cannot, so its land says nothing about an idea. */
const COUNTED = ['law', 'politics'];
/** With fewer states than this on record, a share of them says little. */
const FEW = 5;
const STEP = 5;

/** The share of states that had each kind, counted among those of which it is known, every few years. */
function shares(subject: string): ReadonlyMap<string, readonly (readonly [year: number, share: number])[]> {
  const runs = Object.values(lands[subject] ?? {}).flat();
  const kinds = [...new Set(runs.flatMap((r) => r[2].split(' ')))];
  const found = new Map<string, [number, number][]>(kinds.map((k) => [k, []]));
  const first = Math.min(...runs.map((r) => r[0]));
  const last = Math.max(...runs.map((r) => Math.min(r[1], 2026)));
  for (let year = Math.ceil(first / STEP) * STEP; year <= last; year += STEP) {
    const now = runs.filter((r) => r[0] <= year && year < r[1]);
    if (now.length < FEW) continue;
    for (const kind of kinds)
      found.get(kind)!.push([year, now.filter((r) => r[2].split(' ').includes(kind)).length / now.length]);
  }
  return found;
}

const of = (idea: Portal, subject: string, share: Idea['share']): Idea => {
  const years = idea.marks.map((m) => m.from);
  const counted = share?.find(([, v]) => v > 0)?.[0];
  if (counted !== undefined) years.push(counted);
  return {
    id: idea.id,
    name: idea.name,
    in: subject,
    say: idea.say,
    beside: idea.on,
    ...(years.length ? { since: Math.min(...years) } : {}),
    ...(share ? { share, of: 'states on record' } : {}),
    holds: idea.marks.map((m) => ({
      place: m.place,
      at: m.at,
      from: m.from,
      ...(m.to === undefined ? {} : { to: m.to }),
      note: m.say,
    })),
    source: idea.source.url,
  };
};

/** Every idea that has a place in the mind so far: those of the portals, and the first of mathematics. */
export const ideas: readonly Idea[] = [
  ...subjects.flatMap((s) => {
    const share = COUNTED.includes(s.id) ? shares(s.id) : undefined;
    const kids = s.ideas.map((i) => of(i, s.id, share?.get(s.kinds.find((k) => k.idea === i.id)?.id ?? '')));
    const first = Math.min(...kids.flatMap((k) => k.since ?? []));
    return [{ id: s.id, name: s.name, since: first }, ...kids];
  }),
  ...mathematics,
];
