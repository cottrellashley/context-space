import { atomsOf, othersOf } from './forms/atoms.ts';
import type { Hue, Its } from './forms/form.ts';
import type { Level, Sure } from './level.ts';
import { cloudOf, pull } from './levels/atom.ts';
import type { Kind } from './levels/electrons.ts';
import { nucleusOf, packed, proton } from './levels/nucleus.ts';
import { quark } from './levels/quark.ts';
import { desert, planck } from './levels/space.ts';
import { type Drawn, type Held, LOOKS } from './looks.ts';
import type { Step } from './step.ts';

/** How tall the page is when things come in, and how tall when the first of them gives its name, against their size. */
const [FROM, NAMED] = [24, 3.2];
/** Atoms are drawn in ångströms, from so tall a page to so tall a one. */
const ATOMS = { unit: 1e-10, from: 36, to: 3.6 };

const KINDS: Readonly<Record<string, Kind>> = {
  hydrogen: 'H',
  carbon: 'C',
  nitrogen: 'N',
  oxygen: 'O',
  sodium: 'Na',
  magnesium: 'Mg',
  aluminium: 'Al',
  silicon: 'Si',
  phosphorus: 'P',
  chlorine: 'Cl',
  potassium: 'K',
  calcium: 'Ca',
  iron: 'Fe',
};
/** Below the nucleus it is the same in everything. */
const BELOW: Readonly<Record<string, readonly Level[]>> = {
  proton: [proton],
  quark: [quark],
  'below-the-quark': desert,
  'planck-length': [planck],
};
const known = (step: Step): Sure =>
  step.level === 'unknown' ? 'unknown' : step.sure === 'measured' ? 'measured' : 'drawn';
const middle = ([least, most]: Step['across']): number => Math.sqrt(least * most);

/** The steps from a thing down, by the part of each that the reader comes to. */
export function chain(steps: readonly Step[], made: string): readonly Step[] {
  const all = new Map(steps.map((s) => [s.id, s]));
  const way: Step[] = [];
  for (let s = all.get(made); s && !way.includes(s); s = all.get(s.parts.find((p) => p.way)?.of ?? ''))
    way.push(s);
  return way;
}

/**
 * Everything that a reader goes through who goes into something, from the thing itself down to the Planck length. A person's skin or
 * an animal's coat goes on in the colour that it had from outside, if that is given.
 */
export function wayDown(steps: readonly Step[], made: string, hue?: Hue): readonly Level[] {
  const whole = LOOKS[made];
  if (whole && 'whole' in whole) return whole.whole;
  const levels: Level[] = [];
  let held: Held | undefined;
  /** What is drawn at each size, so that the one before stays until the next is there. */
  let before = '';
  const draw = (level: Omit<Level, 'name' | 'say' | 'sure' | 'named'>): void => {
    levels.push({ ...level, name: '', say: '', sure: 'drawn', named: 0 });
  };
  /** What a form is told. Shapes are kept by the name in it, and one of another colour is another shape. */
  const its = (name: string, seed: number, next: number): Its => ({
    ...{ id: `${name}/${seed}${hue ?? ''}`, seed, next },
    ...(hue && { hue }),
  });
  /** Those that go as soon as the next one is there. */
  const soon = new Set<string>();
  const way = chain(steps, made);
  way.forEach((step, i) => {
    const { id, name, say } = step;
    const sure = known(step);
    const size = middle(step.across);
    // some things look different by what they are in, such as the pieces of a protein
    const own = LOOKS[`${before}>${id}`] ?? LOOKS[id];
    before = id;
    const key = `depths/${made}/${id}`;
    if (step.level === 'atom') {
      const kind = KINDS[id.split('-')[0]!]!;
      const atom = held?.kind === kind ? held : { bonds: [], others: () => () => [] };
      levels.push({ ...cloudOf({ ...atom, kind, name, say }), sure }, pull);
      return;
    }
    if (step.level === 'nucleus') {
      const count = (what: string): number => step.parts.find((p) => p.of === what)?.many[0] ?? 0;
      levels.push({ ...nucleusOf({ name, say, ...packed(count('proton'), count('neutron')) }), sure });
      return;
    }
    const byHand = own && 'hand' in own ? own : undefined;
    const hand = BELOW[id] ?? byHand?.hand;
    held = byHand?.atom ?? held;
    if (hand) {
      // what lies below the nucleus is the same in everything, and so are the names that come after the first
      const same = id in BELOW;
      levels.push(...hand.map((l, k) => (k ? (same ? l : { ...l, named: 0 }) : { ...l, name, say, sure })));
      return;
    }
    // its name comes when one of them fills a good part of the page
    levels.push({
      ...{ id: `${key}/name`, name, say, sure, unit: size, from: NAMED, to: NAMED, named: NAMED },
      begin: () => () => [],
    });
    for (const [n, look] of ((own ?? []) as Extract<Drawn, readonly unknown[]>).entries()) {
      const last = look.to === 'next' ? 0 : look.to;
      if (look.to === 'next') soon.add(`${key}/${n}`);
      if ('atoms' in look) {
        const matter = look.atoms();
        held = { kind: matter.kind, bonds: matter.bonds, others: othersOf(matter) };
        const form = matter.form ?? atomsOf(matter);
        draw({
          ...{ id: `${key}/atoms`, unit: ATOMS.unit, from: look.from ?? ATOMS.from, to: last ?? ATOMS.to },
          begin: (seed) => form(its(`${key}/atoms`, seed, 1)),
        });
        continue;
      }
      const unit = look.across ?? size;
      const next = middle((way[i + 1] ?? step).across) / unit;
      draw({
        ...{ id: `${key}/${n}`, unit, from: look.from ?? FROM, to: last ?? 0 },
        begin: (seed) => look.form(its(`${key}/${n}`, seed, next)),
      });
    }
  });
  return lasting(levels, soon);
}

/** Lets each level that does not say how long it is there stay until the next one is there in full. */
function lasting(levels: readonly Level[], soon: ReadonlySet<string>): Level[] {
  return levels.map((level, i) => {
    if (level.to || !level.from) return level;
    const next = levels.slice(i + 1).find((l) => l.from > l.to);
    if (!next) return level;
    const there = (next.unit * next.from) / 2.2;
    const to = (0.95 * there) / (3 * level.unit);
    return { ...level, to: soon.has(level.id) ? to : Math.min(0.3, to) };
  });
}
