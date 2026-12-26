import { AXES, type Axis, metresOf } from './evaluate.ts';
import type { Library } from './library.ts';
import type { AnyFacts, From, Guess, Life, Part, SourceId, State } from './types.ts';

/** Something about an asset that breaks a rule of the space. */
export interface Fault {
  readonly asset: string;
  readonly rule: 'size' | 'age' | 'source' | 'change' | 'part' | 'name';
  readonly what: string;
}

/** Everything a fact was taken from, one by one. */
export const sourcesOf = (from: From): readonly (SourceId | Guess)[] =>
  typeof from === 'string' || !Array.isArray(from) ? [from as SourceId | Guess] : from;

/** The rules of the space that can be told from the facts. The one about pictures is in `testing/picture.ts`. */
export function faultsOf(facts: AnyFacts, library: Library, sources: ReadonlySet<string>): Fault[] {
  const faults: Fault[] = [];
  const fault = (rule: Fault['rule'], what: string): void => {
    faults.push({ asset: facts.id, rule, what });
  };

  // --- names
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(facts.id)) {
    fault('name', `"${facts.id}" is part of an address: lower case, with hyphens.`);
  }
  if (!/[.?]$/.test(facts.say)) fault('name', 'What it says of itself is a sentence, and ends as one.');

  // --- every fact has a source, or says that it is a guess
  const sourced = (from: From, of: string): void => {
    const all = sourcesOf(from);
    if (all.length === 0) fault('source', `${of} has no source.`);
    for (const one of all) {
      if (typeof one === 'string') {
        if (!sources.has(one)) fault('source', `${of} names "${one}", which is not in the list.`);
      } else if (one.guess.trim().length < 8) {
        fault('source', `${of} is a guess, and does not say why it is drawn so.`);
      }
    }
  };
  sourced(facts.place.source, 'Its place');

  // --- changes
  const life = facts.place.life as Life | 'always';
  const driven = new Map<string, Axis>();
  for (const axis of AXES) {
    const states = (facts.changes?.[axis] ?? []) as readonly State[];
    const ids = new Set<string>();
    for (const state of states) {
      const of = `The state "${state.id}"`;
      if (ids.has(state.id)) fault('change', `${of} is there twice along ${axis}.`);
      ids.add(state.id);
      sourced(state.source, of);
      if (!/[.?]$/.test(state.say)) fault('change', `${of} says something that is not a sentence.`);
      if (axis === 'complexity' && (state.at < 0 || state.at > 1)) {
        fault('change', `${of} is at ${state.at}. Complexity runs from 0 to 1.`);
      }
      if (axis === 'scale' && !(state.at > 0)) fault('change', `${of} is at a height of ${state.at} pixels.`);
      if (axis === 'time' && life !== 'always') {
        if (state.at > life.from * (1 + 1e-9) || state.at < (life.to ?? 0) * (1 - 1e-9)) {
          fault('change', `${of} is outside its life.`);
        }
      }
      for (const name of Object.keys(state.set)) {
        if (!(name in facts.values)) fault('change', `${of} sets "${name}", which is not one of its values.`);
        const other = driven.get(name);
        if (other && other !== axis) fault('change', `"${name}" changes along both ${other} and ${axis}.`);
        driven.set(name, axis);
      }
    }
  }

  // --- parts
  const ids = new Set<string>();
  for (const part of (facts.parts ?? []) as readonly Part[]) {
    if (ids.has(part.id)) fault('part', `There are two parts called "${part.id}".`);
    ids.add(part.id);
    if (!library.has(part.asset)) {
      fault('part', `Its part "${part.id}" is "${part.asset}", which is not in the library.`);
      continue;
    }
    const other = library.facts(part.asset);
    for (const name of Object.keys(part.set ?? {})) {
      if (!(name in other.values)) {
        fault(
          'part',
          `Its part "${part.id}" sets "${name}", which is not one of the values of "${part.asset}".`,
        );
      }
    }
    faults.push(...sizes(facts, other, part), ...ages(facts, other, part));
  }
  if (facts.stops?.some((s, i, all) => i > 0 && s <= all[i - 1]!)) {
    fault('change', 'Its stops go from the youngest to the oldest.');
  }
  return faults;
}

const span = (facts: AnyFacts): readonly [from: number, to: number] => {
  const life = facts.place.life as Life | 'always';
  return life === 'always' ? [Number.POSITIVE_INFINITY, 0] : [life.from, life.to ?? 0];
};

/** Nothing is larger than what it sits in, at any moment when both are there. */
function sizes(whole: AnyFacts, part: AnyFacts, how: Part): Fault[] {
  const from = Math.min(span(whole)[0], span(part)[0]);
  const to = Math.max(span(whole)[1], span(part)[1]);
  if (!(from >= to)) return [];
  const old = Number.isFinite(from) ? from : 13.8e9;
  for (let i = 0; i <= 64; i++) {
    const ago = (old + 1 - to) ** (i / 64) - 1 + to;
    const a = metresOf(whole, ago);
    const b = metresOf(part, ago);
    if (a === null || b === null) return [];
    if (b > a * (1 + 1e-9)) {
      const what = `Its part "${how.id}" is ${b.toPrecision(3)} m, and it is itself only ${a.toPrecision(3)} m.`;
      return [{ asset: whole.id, rule: 'size', what }];
    }
  }
  return [];
}

/** Nothing is older than what it is made of. */
function ages(whole: AnyFacts, part: AnyFacts, how: Part): Fault[] {
  if (how.is !== 'made-of' || span(part)[0] >= span(whole)[0]) return [];
  const what = `It is made of "${how.asset}", which came after it.`;
  return [{ asset: whole.id, rule: 'age', what }];
}
