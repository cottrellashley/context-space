import { thing } from '@hkp/chosen';
import type { Asset } from '@hkp/core';
import { levels } from '@hkp/depths';
import { readWhen } from '@hkp/records';
import { NOW, sayWhen } from '../../universe/src/tape.ts';
import { records } from '../../universe/src/universe.ts';

export { records };

/** Something that changed, in a way that anybody can see: it is one step from the moment before it to the one after. */
export interface Moment {
  readonly id: string;
  /** Years before today. */
  readonly ago: number;
  readonly date: string;
  readonly name: string;
  readonly say: string;
  /** What to go to for it, if it is a thing of its own. */
  readonly go?: string;
}
export interface Story {
  /** Whose moments these are. */
  readonly of: string;
  readonly list: readonly Moment[];
}

/** A date no finer than it has to be to tell it from its neighbours. */
function dated(list: readonly Omit<Moment, 'date'>[]): Moment[] {
  const sorted = [...list].sort((a, b) => b.ago - a.ago);
  return sorted.map((m, i) => {
    const near = [sorted[i - 1], sorted[i + 1]].flatMap((n) => (n ? [Math.abs(n.ago - m.ago)] : []));
    const fine = Math.min(m.ago / 20, ...near.map((g) => g / 2));
    return { ...m, date: m.ago === 0 ? 'today' : sayWhen(m.ago, m.ago < 3000 ? 1 : Math.max(1, fine)) };
  });
}
const stagesOf = (id: string): Omit<Moment, 'date'>[] =>
  (thing(id)?.stages ?? []).map((s, i) => ({ id: `${id}-${i}`, ago: s.at, name: s.name, say: s.read }));

/** The historical events that somebody has written down, as moments of the world that they changed. */
const events = records.all.filter((e) => e.type === 'event' && e.when);
const historical = events.map((e) => ({
  ...{ id: e.id, ago: NOW - records.span(e).from, name: e.name, say: e.say ?? '', go: e.id },
  across: e.matters.across,
  on: e.where?.[0]?.at,
}));

/**
 * What there is to follow from here. A person has their own life. A planet or a star has its stages. In the few thousand
 * years that are written down the Earth has what people did, if the view is close enough for it to matter.
 */
export function storyOf(withId: string, object: string, ago: number, across: number): Story | undefined {
  const person = records.get(withId);
  if (person?.type === 'person' || person?.tags?.includes('human')) {
    const own = (person.where ?? []).flatMap((s, i) =>
      s.when && s.title && s.say
        ? [{ id: `${withId}-${i}`, ago: NOW - readWhen(s.when).from, name: s.title, say: s.say }]
        : [],
    );
    const met = (person.links ?? [])
      .concat()
      .flatMap((l) => historical.find((h) => h.id === l.to) ?? [])
      .concat(historical.filter((h) => records.get(h.id)?.links?.some((l) => l.to === withId)));
    const { from } = records.span(person);
    const born = { id: 'born', ago: NOW - from, name: 'Born', say: person.say ?? '' };
    if (own.length + met.length > 1) return { of: person.name, list: dated([born, ...own, ...met]) };
  }
  if (object === 'earth' && ago < 700 && across < 4e7) {
    const list = historical.filter((h) => h.ago < 1000 && h.id !== 'guest-star' && h.id !== 'comet-returns');
    return { of: 'What people wrote down', list: dated(list) };
  }
  const id = thing(withId)?.stages.length ? withId : object;
  const list = stagesOf(id);
  return list.length > 1 ? { of: thing(id)!.name, list: dated(list) } : undefined;
}

/**
 * The way into a leaf, told like a story: each step is a smaller thing that is there. What stands for the date is the width
 * of the view, as a power of ten of a metre, and so many are added that it never falls below nothing.
 */
export const LIFTED = 40;
export const inward = (say: (metres: number) => string): Story => ({
  of: 'The way in',
  list: levels
    .map((l) => {
      const wide = l.unit * l.named * 0.8;
      return {
        id: l.id,
        ago: Math.log10(wide) + LIFTED,
        date: `about ${say(wide)} wide`,
        name: l.name,
        say: l.say,
      };
    })
    .sort((a, b) => b.ago - a.ago),
});

/** From when to when something is there, and how large it is, for its line on the floor of the map. */
export function lifeOf(asset: Asset | undefined, id: string): { from: number; to: number } | undefined {
  const t = thing(id);
  if (t) return { from: t.began, to: Math.max(0, t.ends ?? 0) };
  if (!asset || !Number.isFinite(asset.from)) return undefined;
  return { from: NOW - asset.from, to: Number.isFinite(asset.to) ? Math.max(0, NOW - asset.to) : 0 };
}
