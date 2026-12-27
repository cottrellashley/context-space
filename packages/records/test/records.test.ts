import { describe, expect, it } from 'vitest';
import { apart, open, Records, readWhen, sayWhen, stretches, year } from '../src/index.ts';

const world = open();
const franklin = world.get('benjamin-franklin')!;

describe('dates', () => {
  it('reads a day, a month, a doubtful year and a span', () => {
    expect(readWhen('1752-06').from).toBeCloseTo(year(1752, 6), 9);
    expect(readWhen('1752-06').to).toBeCloseTo(year(1752, 7), 9);
    expect(readWhen('1755~').doubt).toBe(true);
    expect(readWhen('1757/..').to).toBe(Infinity);
    expect(() => readWhen('1755-02-30')).toThrow();
  });
  it('says them in words', () => {
    expect(sayWhen('1755-04-22~')).toBe('about 22 April 1755');
    expect(sayWhen('1752-06')).toBe('June 1752');
    expect(readWhen('09XX')).toMatchObject({ from: 900, to: 1000 });
    expect(sayWhen('09XX/..')).toBe('from the 900s');
    expect(() => readWhen('9XXX')).toThrow();
    expect(sayWhen('Y-335E6S3~/Y-175E6S3~')).toBe(
      'about 335 million years ago to about 175 million years ago',
    );
  });
});

describe('every record', () => {
  it('has nothing in it that cannot be true', () => expect(world.troubles).toEqual([]));
  it('points only at records and sources that are there', () => {
    const lost: string[] = [];
    for (const e of world.all) {
      const at = (e.where ?? []).flatMap((s) => (typeof s.at === 'string' ? [s.at] : []));
      for (const id of [...at, ...(e.links ?? []).map((l) => l.to)])
        if (!world.get(id)) lost.push(`${e.id}: ${id}`);
      const from = [
        e.source,
        ...(e.where ?? []).flatMap((s) => s.source ?? []),
        ...(e.links ?? []).flatMap((l) => l.source ?? []),
      ];
      for (const s of from) if (!world.sources[s]) lost.push(`${e.id}: source ${s}`);
    }
    expect(lost).toEqual([]);
  });
  it('is at a place on every day between two of its stays', () => {
    const gaps: string[] = [];
    for (const e of world.all) {
      const path = world.path(e);
      if (path.length < 2) continue;
      const [a, b] = [path[0]!.year, path.at(-1)!.year];
      for (let i = 0; i <= 400; i++)
        if (!world.where(e, a + ((b - a) * i) / 400)) gaps.push(`${e.id} ${a + ((b - a) * i) / 400}`);
    }
    expect(gaps).toEqual([]);
  });
});

describe('a life', () => {
  it('is known in a city and lies between two places at sea', () => {
    expect(world.where(franklin, year(1750))?.known).toBe(true);
    const at = world.path(franklin).filter((p) => !p.known);
    expect(at.length).toBeGreaterThan(50);
    expect(world.where(franklin, at[Math.floor(at.length / 2)]!.year)?.known).toBe(false);
  });
  it('draws its path in order of time', () => {
    const years = world.path(franklin).map((p) => p.year);
    expect(years).toEqual([...years].sort((a, b) => a - b));
  });
  it('does not stretch a journey over a year that nobody wrote about', () => {
    const at = (lon: number, when: string) => ({ at: { on: 'earth', point: [lon, 40] as const }, when });
    const e = {
      id: 'somebody',
      type: 'person',
      name: 'Somebody',
      source: 's',
      matters: { across: 1, over: 1 },
      where: [at(-75, '1700'), at(-73, '1702')],
    };
    const one = new Records([e], {}, []);
    expect(one.where(e, 1701.5)).toMatchObject({ known: false, lost: true, ground: [-75, 40] });
    expect(one.where(e, 1701.999)?.lost).toBeUndefined();
  });
  it('is carried by a ship', () => {
    const cook = world.where(world.get('james-cook')!, 1769.5)!;
    const ship = world.where(world.get('hms-endeavour')!, 1769.5)!;
    expect(apart(cook.ground!, ship.ground!)).toBeLessThan(1);
  });
  it('meets others at events that they share', () => {
    const met = new Set(world.steps(franklin).flatMap((s) => (s.of ? world.present(s.of) : [])));
    expect(met.size).toBeGreaterThan(5);
  });
  it('gives every journey time to be seen, and every event time to be read', () => {
    const all = stretches(world, franklin);
    const voyage = all.find((s) => s.from < 1757.5 && s.to > 1757.5)!;
    expect(voyage.seconds).toBeGreaterThan(2);
    for (const s of world.steps(franklin))
      expect(all.some((x) => x.from < s.year && x.to > s.year)).toBe(true);
  });
  it('has nobody in a town before it was there', () => {
    const early = world.all.flatMap((e) =>
      (e.where ?? []).flatMap((s) => {
        const at = typeof s.at === 'string' ? world.get(s.at) : undefined;
        const when = s.when ?? e.when;
        if (!at?.when || !when || e.repeats) return [];
        return readWhen(when).starts.to < readWhen(at.when).starts.from
          ? [`${e.id} in ${at.id}, ${when}`]
          : [];
      }),
    );
    expect(early).toEqual([]);
  });
});
