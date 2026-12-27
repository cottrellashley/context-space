import { readFileSync } from 'node:fs';
import { subjects as inMind } from '@hkp/border';
import { open } from '@hkp/records';
import { describe, expect, it } from 'vitest';
import borders from '../../assets/src/history/data/borders.json' with { type: 'json' };
import land from '../src/data/land.json' with { type: 'json' };
import reigns from '../src/data/rulers.json' with { type: 'json' };
import {
  firsts,
  ideaOf,
  known,
  reached,
  rulerOf,
  shareOf,
  since,
  subjectOf,
  subjects,
} from '../src/index.ts';

const states = new Set(borders.polities.map((p) => p.id));
const politics = subjectOf('politics')!;
const law = subjectOf('law')!;
const kindsIn = (id: string, state: string, year: number): string[] =>
  known(subjectOf(id)!, state, year)?.kinds.map((k) => k.id) ?? [];

describe('the ideas', () => {
  const ideas = subjects.flatMap((s) => s.ideas);
  it('each have a name of their own, which no record has', () => {
    expect(new Set(ideas.map((i) => i.id)).size).toBe(ideas.length);
    const records = open();
    expect(ideas.filter((i) => records.get(i.id)).map((i) => i.id)).toEqual([]);
  });
  it('lie beside a subject that is in the mind', () => {
    expect(ideas.filter((i) => !inMind.has(i.on)).map((i) => i.id)).toEqual([]);
  });
  it('have a source, and come from places that they had reached before', () => {
    for (const i of ideas) {
      expect(i.source.url).toMatch(/^https:/);
      expect(new Set(i.marks.map((m) => m.place)).size).toBe(i.marks.length);
      for (const m of i.marks) {
        expect(Math.abs(m.at[0])).toBeLessThanOrEqual(180);
        expect(Math.abs(m.at[1])).toBeLessThanOrEqual(90);
        if (!m.by) continue;
        const by = i.marks.find((x) => x.place === m.by);
        expect(by, `${i.id}: ${m.by}`).toBeDefined();
        expect(by!.from, `${i.id}: ${m.place}`).toBeLessThanOrEqual(m.from);
      }
    }
  });
  it('can each be seen on the Earth, by a place or by the land', () => {
    for (const s of subjects) for (const i of s.ideas) expect(Number.isFinite(since(i.id)), i.id).toBe(true);
  });
  it('are led to by every kind of land', () => {
    for (const s of subjects) for (const k of s.kinds) expect(ideaOf(k.idea), k.id).toBeDefined();
  });
});

describe('the land', () => {
  it('is that of states on the map, in years that follow each other', () => {
    for (const [subject, of] of Object.entries(land)) {
      const kinds = new Set(subjectOf(subject)!.kinds.map((k) => k.id));
      for (const [state, runs] of Object.entries(of)) {
        expect(states.has(state), state).toBe(true);
        let last = Number.NEGATIVE_INFINITY;
        for (const [from, to, is] of runs as [number, number, string][]) {
          expect(from).toBeGreaterThanOrEqual(last);
          expect(to).toBeGreaterThan(from);
          for (const k of is.split(' ')) expect(kinds.has(k), `${state}: ${k}`).toBe(true);
          last = to;
        }
      }
    }
  });
  it('changes with the date', () => {
    expect(kindsIn('politics', 'russian-empire', 1850)).toEqual(['monarchy']);
    expect(kindsIn('politics', 'union-of-soviet-socialist-republics', 1950)).toEqual(['one-party-rule']);
    expect(kindsIn('politics', 'british-raj', 1900)).toEqual(['colonial-rule']);
    expect(kindsIn('law', 'kingdom-of-england', 1100)).toEqual([]);
    expect(kindsIn('law', 'kingdom-of-england', 1200)).toEqual(['common']);
    expect(kindsIn('law', 'ottoman-empire', 1900)).toEqual(['islamic', 'civil']);
    expect(kindsIn('economics', 'united-states-of-america', 2020)).toEqual(['most']);
  });
  it('says when it is only likely', () => {
    expect(known(politics, 'kingdom-of-france', 1300)?.likely).toBe(true);
    expect(known(politics, 'french-fifth-republic', 2000)?.likely).toBe(false);
  });
  it('can be counted, by states', () => {
    const at = (year: number): number => shareOf('democracy', year)!.share;
    expect(at(1900)).toBeLessThan(at(2000));
    expect(shareOf('stoicism', 100)).toBeUndefined();
    expect(shareOf('economic-growth', 2000)).toBeUndefined();
    expect(law.kinds.reduce((n, k) => n + shareOf(k.idea, 1900)!.share, 0)).toBeGreaterThanOrEqual(1);
  });
});

describe('the first states', () => {
  it('are told of only where the beginning is known', () => {
    expect(firsts('monarchy')).toEqual([]);
    const one = firsts('one-party-rule');
    expect(one.length).toBeGreaterThan(2);
    expect(one[0]!.year).toBeGreaterThan(1900);
  });
});

describe('the rulers', () => {
  it('are those of states on the map', () => {
    expect(Object.keys(reigns).filter((s) => !states.has(s))).toEqual([]);
  });
  it('follow each other', () => {
    expect(rulerOf('roman-empire', 100)?.name).toBe('Trajan');
    expect(rulerOf('roman-empire', -10)?.name).toBe('Augustus');
    expect(rulerOf('kingdom-of-england', 1500)?.name).toBe('Henry VII');
    expect(rulerOf('mughal-empire', 1600)?.name).toBe('Akbar');
    expect(rulerOf('french-fifth-republic', 1960)?.name).toMatch(/de Gaulle/);
  });
});

describe('the ways', () => {
  const philosophy = subjectOf('philosophy')!;
  const at = (idea: string, place: string, year: number) =>
    reached(philosophy, year).find((m) => m.idea.id === idea && m.mark.place === place);
  it('are gone little by little', () => {
    expect(at('stoicism', 'Rome', -100)).toBeUndefined();
    const half = at('stoicism', 'Rome', 20)!;
    expect(half.come).toBeGreaterThan(0.4);
    expect(half.come).toBeLessThan(0.6);
    expect(at('stoicism', 'Rome', 50)!.come).toBe(1);
  });
  it('end where something ended', () => {
    expect(at('buddhist-philosophy', 'Nalanda', 1100)).toBeDefined();
    expect(at('buddhist-philosophy', 'Nalanda', 1300)).toBeUndefined();
  });
});

it('names its evidence', () => {
  const of = (f: string): string => readFileSync(`tools/portals/evidence/${f}`, 'utf8').split('\n')[0]!;
  expect(of('rule.csv')).toBe('country,from,to,kind,ruler,title');
  expect(of('income.csv')).toBe('country,year,income,people');
});
