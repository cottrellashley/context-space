import { describe, expect, it } from 'vitest';
import { Atlas } from './atlas.ts';
import { chord, x, y, z } from './ball.ts';
import { Change } from './change.ts';
import { cut, FULL } from './cut.ts';
import { Finder, type View } from './find.ts';
import { blank, type Mark, most, type Table, tableOf } from './mark.ts';
import { contentsOf, type Sheet, sheetOf } from './sheet.ts';

/** The same numbers every time, so that a test which fails can be run again. */
function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const SORTS = [
  { type: 'event', kind: 'battle' },
  { type: 'place', kind: 'town' },
  { type: 'person', kind: 'person' },
];

/** A made-up world: people crowd together in places and in our own time, and few things matter to many. */
function world(count: number, seed = 1): Table {
  const roll = dice(seed);
  const towns = Array.from({ length: 60 }, () => [roll() * 360 - 180, Math.asin(roll() * 1.7 - 0.8) * 57.3]);
  const t = blank(count, SORTS, { id: (i) => `m${i}`, name: (i) => `Mark ${i}` });
  for (let i = 0; i < count; i++) {
    const [lon, lat] = towns[Math.floor(roll() ** 2 * towns.length)]!;
    const wide = 12 * roll() ** 2;
    const at = [lon! + (roll() - 0.5) * wide, lat! + (roll() - 0.5) * wide];
    const from = 2026 - 5000 * roll() ** 4;
    const kind = roll() < 0.8 ? 0 : roll() < 0.7 ? 1 : 2;
    t.sort[i] = kind;
    t.from[i] = from;
    t.to[i] = Math.min(2026, from + [0.003 + roll(), 400 * roll(), 0.2 * roll()][kind]!);
    t.at.set(kind === 2 ? [...at, at[0]! + 20 * roll(), at[1]! + 5 * roll()] : [...at, ...at], i * 4);
    t.across.fill(Math.log2(20_000 / (roll() + 1e-3)), i * 2, i * 2 + 2);
    t.over[i] = Math.log2(3 + 2000 * roll() ** 3);
  }
  return t;
}

const about = { name: 'Made up', source: { title: 'Nobody', url: 'https://example.org', licence: 'none' } };
function atlasOf(t: Table, asked: number[] = []): Atlas {
  const sheets = cut(t);
  // through the text of a file and back, as it would be on the web
  const files = new Map<number, string>();
  return new Atlas(JSON.parse(JSON.stringify(contentsOf(t, sheets, about))), async (n) => {
    asked.push(n);
    if (!files.has(n)) files.set(n, JSON.stringify(sheetOf(t, sheets[n]!.own)));
    return JSON.parse(files.get(n)!) as Sheet;
  });
}
/** Looks until nothing more is on its way, and long enough after it for everything to have faded in. */
async function settle(finder: Finder, view: View, clock: { at: number }) {
  for (let k = 0; k < 400; k++) {
    clock.at += 1;
    const found = finder.look(view);
    if (!finder.state.coming) return found;
    await new Promise((r) => setTimeout(r, 0));
  }
  throw new Error('It is still fetching.');
}
const view = (over: Partial<View> = {}): View => ({
  at: [10, 45],
  across: 3e6,
  reach: 2e6,
  year: 1500,
  stretch: 6,
  room: 40,
  ...over,
});

describe('cutting marks into sheets', () => {
  const t = world(20_000);
  const sheets = cut(t);

  it('puts every mark on one sheet', () => {
    const all = sheets.flatMap((s) => [...s.own]).sort((a, b) => a - b);
    expect(all).toEqual(Array.from({ length: t.count }, (_, i) => i));
    expect(Math.max(...sheets.map((s) => s.own.length))).toBeLessThanOrEqual(FULL);
  });

  it('puts what matters most on top', () => {
    for (const s of sheets) {
      if (s.parent < 0) continue;
      const above = Math.min(...Array.from(sheets[s.parent]!.own, (i) => most(t, i)));
      expect(Math.max(...Array.from(s.own, (i) => most(t, i)))).toBeLessThanOrEqual(above);
    }
  });

  it('fills its sheets', () => {
    expect(sheets.length).toBeLessThan((3 * t.count) / FULL);
  });

  it('can cut marks that are all in one place at one time', () => {
    const same = blank(3000, SORTS);
    expect(cut(same).reduce((n, s) => n + s.own.length, 0)).toBe(3000);
  });
});

describe('finding what a view needs', () => {
  const t = world(30_000);

  it('finds the same as somebody who reads every record', async () => {
    const roll = dice(7);
    const clock = { at: 0 };
    const finder = new Finder(() => clock.at);
    finder.add(atlasOf(t));
    for (let k = 0; k < 25; k++) {
      const across = 2 ** (15 + 8 * roll());
      const i = Math.floor(roll() * t.count);
      const v = view({
        at: [t.at[i * 4]!, t.at[i * 4 + 1]!],
        across,
        reach: across * 0.6,
        year: t.from[i]!,
        stretch: 2,
        room: 1e9,
      });
      const found = await settle(finder, v, clock);
      const [cx, cy, cz] = [x(...v.at), y(...v.at), z(v.at[1])];
      const all: string[] = [];
      for (let m = 0; m < t.count; m++) {
        if (t.sort[m] === 2) continue;
        const [lon, lat] = [t.at[m * 4]!, t.at[m * 4 + 1]!];
        const far = Math.hypot(x(lon, lat) - cx, y(lon, lat) - cy, z(lat) - cz);
        const here =
          far < chord(v.reach) &&
          t.from[m]! <= v.year + 0.25 &&
          t.to[m]! >= v.year - 2.5 &&
          2 ** t.over[m]! > 2.2;
        if (here && 2 ** most(t, m) > across) all.push(t.id(m));
      }
      const names = new Set(found.map((f) => f.id));
      expect(all.filter((id) => !names.has(id))).toEqual([]);
    }
  });

  it('shows the most important when there is not enough room, and no more than there is room for', async () => {
    const clock = { at: 0 };
    const finder = new Finder(() => clock.at);
    finder.add(atlasOf(t));
    const wide = view({ across: 1.5e5, reach: 1e7, year: 1950, stretch: 40 });
    const all = await settle(finder, { ...wide, room: 1e9 }, clock);
    const some = await settle(finder, { ...wide, room: 30 }, clock);
    expect(all.length).toBeGreaterThan(200);
    expect(some.reduce((s, f) => s + f.strength, 0)).toBeLessThan(30.5);
    const least = Math.min(...some.map((f) => f.across));
    const better = all.filter((f) => f.strength > 0.99 && f.across > least * 2.5);
    expect(better.filter((f) => !some.some((s) => s.id === f.id))).toEqual([]);
  });

  it('never lets anything pop', async () => {
    const clock = { at: 0 };
    const finder = new Finder(() => clock.at);
    finder.add(atlasOf(t));
    const path = Array.from({ length: 400 }, (_, k) => {
      const across = 1.2e7 * 2 ** (-6 * (k / 400));
      return view({ across, reach: across * 0.7, at: [10 + k / 40, 45], year: 1900 + k / 40, room: 30 });
    });
    for (const v of path) await settle(finder, v, clock);
    let before = new Map<string, number>();
    let most = 0;
    path.forEach((v, k) => {
      const now = new Map(finder.look(v).map((f) => [`${f.id} ${f.from}`, f.strength]));
      if (k)
        for (const id of new Set([...now.keys(), ...before.keys()])) {
          most = Math.max(most, Math.abs((now.get(id) ?? 0) - (before.get(id) ?? 0)));
        }
      before = now;
    });
    expect(most).toBeLessThan(0.12);
  });

  it('fetches about as much from a large world as from a small one', async () => {
    const need = async (count: number) => {
      const asked: number[] = [];
      const clock = { at: 0 };
      const finder = new Finder(() => clock.at);
      const big = world(count, 3);
      finder.add(atlasOf(big, asked));
      const roll = dice(5);
      const each: number[] = [];
      for (let k = 0; k < 12; k++) {
        const i = Math.floor(roll() * big.count);
        const across = 2 ** (17 + 6 * roll());
        const had = asked.length;
        await settle(
          finder,
          view({
            at: [big.at[i * 4]!, big.at[i * 4 + 1]!],
            across,
            reach: across * 0.6,
            year: big.from[i]!,
            stretch: 0.4,
          }),
          clock,
        );
        each.push(asked.length - had);
      }
      return each.reduce((a, b) => a + b) / each.length;
    };
    const [small, large] = [await need(5_000), await need(80_000)];
    expect(large).toBeLessThan(12);
    expect(large).toBeLessThan(small + 9);
  });

  it('looks only for what it is asked for, by type, by kind or by tag', async () => {
    const clock = { at: 0 };
    const finder = new Finder(() => clock.at);
    finder.add(atlasOf(t));
    for (const tags of [['place'], ['town']]) {
      const found = await settle(finder, view({ tags, room: 1e9, across: 1e6, reach: 1e7 }), clock);
      expect(found.length).toBeGreaterThan(3);
      expect(new Set(found.map((f) => f.sort.kind))).toEqual(new Set(['town']));
    }
  });

  it('knows any number of tags', async () => {
    const words = Array.from({ length: 90 }, (_, i) => `tag-${i}`);
    const marks = words.map(
      (w, i): Mark => ({
        of: w,
        name: w,
        sort: { type: 'thing', kind: 'thing', tags: [w, i % 2 ? 'odd' : 'even'] },
        from: 1000,
        to: 2000,
        at: [10 + i / 100, 45],
        across: 1e7,
        over: 1e4,
      }),
    );
    const clock = { at: 0 };
    const finder = new Finder(() => clock.at);
    finder.add(atlasOf(tableOf(marks)));
    const ids = async (tags?: string[]) =>
      (await settle(finder, view({ tags, room: 1e9 }), clock)).map((f) => f.id).sort();
    expect(await ids()).toEqual([...words].sort());
    expect(await ids(['tag-3', 'tag-77'])).toEqual(['tag-3', 'tag-77']);
    expect(await ids(['odd'])).toHaveLength(45);
    expect(await ids(['thing'])).toHaveLength(90);
    expect(await ids(['nothing'])).toEqual([]);
  });

  it('leaves out what is shown in a better form', async () => {
    const clock = { at: 0 };
    const finder = new Finder(() => clock.at);
    finder.add(atlasOf(t));
    const v = view({ across: 1e6, reach: 1e7, year: 2000, stretch: 40 });
    const [first, second] = await settle(finder, v, clock);
    const before = finder.change(v).total;
    finder.leave([first!.id]);
    const found = finder.look({ ...v, held: new Set([first!.id]) });
    expect(found.map((f) => f.id)).not.toContain(first!.id);
    expect(found[0]!.id).toBe(second!.id);
    expect(finder.change(v).total).toBeLessThan(before);
  });

  it('keeps what counts how large something was, and gives it no room', async () => {
    const town = (of: string, across: number, quiet: boolean): Mark => ({
      ...{ of, name: of, sort: SORTS[2]!, from: 1500, to: 1900, at: [0, 50], across, over: 5000 },
      ...{ size: [1000, 4000] as const, quiet },
    });
    const all = ['a', 'b', 'c', 'd'].map((id, i) => town(id, 5e6 - i * 1e6, id !== 'd'));
    const clock = { at: 0 };
    const finder = new Finder(() => clock.at);
    finder.add(atlasOf(tableOf(all)));
    const v = view({ at: [0, 50], across: 1e5, reach: 1e5, year: 1700, room: 1 });
    const shown = async () =>
      (await settle(finder, v, clock)).filter((f) => f.strength > 0.5).map((f) => f.id);
    expect(await shown()).toEqual(['a']);
    finder.leave(['a', 'd']);
    expect(await shown()).toEqual(['a', 'b']);
    expect(finder.size('a', 1700)).toBeCloseTo(2000);
    expect([finder.size('a', 1901), finder.size('nobody', 1700)]).toEqual([0, 0]);
  });

  it('measures the ground of a smaller ball by its own size', async () => {
    const mark = { sort: SORTS[1]!, from: 0, to: 2000, across: 1e8, over: 1e4 };
    const marks: Mark[] = [
      { ...mark, of: 'near', name: 'Near', at: [0, 10] },
      { ...mark, of: 'far', name: 'Far', at: [0, 40] },
    ];
    const seen = async (radius: number): Promise<string[]> => {
      const clock = { at: 0 };
      const finder = new Finder(() => clock.at, radius);
      finder.add(atlasOf(tableOf(marks)));
      const v = view({ at: [0, 0], reach: 1e6, year: 1000 });
      return (await settle(finder, v, clock)).map((f) => f.id);
    };
    // ten degrees are 1,112 km on the Earth, and 303 km on the Moon
    expect(await seen(6.371e6)).toEqual(['near']);
    expect(await seen(1.7374e6)).toEqual(['near']);
    expect(await seen(1e6)).toEqual(['near', 'far']);
  });

  it('asks again for a sheet that did not come', async () => {
    const whole = atlasOf(world(100));
    let tries = 0;
    const clock = { at: 0 };
    const finder = new Finder(() => clock.at);
    finder.add(
      new Atlas(whole.contents, async () => {
        if (++tries < 3) throw new Error('no line');
        return sheetOf(world(100), cut(world(100))[0]!.own);
      }),
    );
    const v = view({ across: 1e5, reach: 2e7, year: 2000, stretch: 350 });
    for (let k = 0; k < 5; k++) {
      finder.look(v);
      await new Promise((r) => setTimeout(r, 0));
      clock.at += 1;
    }
    expect(tries).toBe(3);
    expect(finder.look(v).length).toBeGreaterThan(5);
  });

  it('carries what is on its way, and lets one piece of a life follow another', async () => {
    const life: Mark[] = [
      {
        of: 'a',
        name: 'A',
        sort: SORTS[2]!,
        from: 1700,
        to: 1723,
        at: [-71, 42],
        across: 1e7,
        over: 100,
        before: true,
      },
      {
        of: 'a',
        name: 'A',
        sort: SORTS[2]!,
        from: 1723,
        to: 1724,
        at: [-71, 42],
        by: [0, 51],
        across: 1e7,
        over: 100,
        after: true,
        before: true,
      },
      {
        of: 'a',
        name: 'A',
        sort: SORTS[2]!,
        from: 1724,
        to: 1790,
        at: [0, 51],
        across: 1e7,
        over: 100,
        after: true,
      },
    ];
    const clock = { at: 0 };
    const finder = new Finder(() => clock.at);
    finder.add(atlasOf(tableOf(life)));
    const v = view({ at: [-35, 48], reach: 5e6, across: 6e6 });
    await settle(finder, { ...v, year: 1723.5 }, clock);
    for (let year = 1722; year < 1726; year += 0.01) {
      const found = finder.look({ ...v, year });
      expect(found.reduce((s, f) => s + f.strength, 0)).toBeGreaterThan(0.999);
    }
    const [half] = finder.look({ ...v, year: 1723.5 });
    expect(half!.at[0]).toBeGreaterThan(-45);
    expect(half!.at[0]).toBeLessThan(-25);
    expect(half!.at[1]).toBeGreaterThan(50);
  });
});

describe('how much changes in a view', () => {
  const t = world(30_000);

  /** Lets the clock run, thirty times a second, and says how long it took. */
  function watch(
    change: Change,
    from: number,
    to: number,
    seen?: (year: number, was: number, is: number) => void,
  ) {
    let [year, was, seconds] = [from, change.speed(from), 0];
    while (year < to && seconds < 2000) {
      year += was / 30;
      const is = change.speed(year);
      seen?.(year, was, is);
      was = is;
      seconds += 1 / 30;
    }
    return seconds;
  }

  it('gives a speed that cannot jump, whatever the records are', () => {
    const finder = new Finder(() => 0);
    finder.add(atlasOf(t));
    const few = new Change([-3.8e9, -3.7e9, 1, 1976.5, 1976.6, 0.5], [1976.5, 0.3]);
    for (const [change, from] of [
      [finder.change(view({ across: 5e6, reach: 4e6 })), -3000],
      [few, -4e9],
    ] as const) {
      watch(change, from, 2100, (_, was, is) => {
        expect(is).toBeGreaterThan(0);
        // it takes a sixth of a second at the least to become twice as slow
        expect(Math.abs(is - was) / was).toBeLessThan(5.1 / 30);
      });
    }
  });

  it('crosses all of history in a time that a person can wait for', () => {
    const finder = new Finder(() => 0);
    finder.add(atlasOf(t));
    for (const across of [1.2e7, 3e6, 3e5]) {
      const change = finder.change(view({ across, reach: across * 0.7 }));
      const seconds = watch(change, -3000, 2026);
      // where little happens it goes by quickly, and no view takes much longer than all of them should
      expect(seconds).toBeGreaterThan(Math.min(200, change.total * 0.8));
      expect(seconds).toBeLessThan(330);
    }
  });

  it('keeps what happens in sight for as long as it takes to read its name', async () => {
    const clock = { at: 0 };
    const finder = new Finder(() => clock.at);
    finder.add(atlasOf(t));
    const v = view({ across: 5e6, reach: 9e6 });
    for (let year = 1700; year < 2030; year += 20) await settle(finder, { ...v, year, stretch: 30 }, clock);
    const change = finder.change(v);
    const seconds = new Map<string, number>();
    const clear = new Set<string>();
    watch(change, 1650, 2020, (year) => {
      for (const f of finder.look({ ...v, year, stretch: change.stretch(year) })) {
        if (f.strength < 0.5 || f.to - f.from > 2 || f.from < 1700 || f.from > 2010) continue;
        seconds.set(f.id, (seconds.get(f.id) ?? 0) + 1 / 30);
        // what is only half in the picture is not counted
        if (f.strength > 0.95) clear.add(f.id);
      }
    });
    const sorted = [...clear].map((id) => seconds.get(id)!).sort((a, b) => a - b);
    expect(sorted.length).toBeGreaterThan(5);
    expect(sorted[0]).toBeGreaterThan(0.7);
    expect(sorted[Math.floor(sorted.length / 2)]).toBeGreaterThan(1.5);
  });

  it('is nearly right before anything has been fetched', async () => {
    const clock = { at: 0 };
    const finder = new Finder(() => clock.at);
    finder.add(atlasOf(t));
    const v = view({ across: 6e6, reach: 5e6, room: 1e9 });
    const guess = finder.change(v);
    for (let year = -3000; year < 2030; year += 40) await settle(finder, { ...v, year, stretch: 30 }, clock);
    const true_ = finder.change(v);
    expect(guess.total / true_.total).toBeGreaterThan(0.5);
    expect(guess.total / true_.total).toBeLessThan(2);
  });

  it('gives the same speed for a date, whatever was asked before', () => {
    const finder = new Finder(() => 0);
    finder.add(atlasOf(t));
    const aim = view({ across: 3e6, reach: 3e6 });
    const few = [1976.5, 1976.6, 0.5, 2012.6, 2012.7, 0.5];
    // hardly anything for ages, and then a great deal in a few hundred years
    const late = Array.from({ length: 300 }, (_, i) => [1700 + i, 1700.1 + i, 1]).flat();
    const deep = [-3.8e9, -3.7e9, 1, ...late];
    for (const make of [() => finder.change(aim), () => new Change(few), () => new Change(deep)]) {
      const asked = make();
      for (const year of [-4e9, -3.75e9, -1e6, 1066, 1700.05, 1776.5, 1812.3, 1976.55, 2012.6, 2400, 9e6]) {
        const is = asked.speed(year);
        expect(make().speed(year) / is).toBeCloseTo(1, 5);
        // it is as far as one has to look for so much change, and no further
        const part = (2 * Math.max(1, asked.total / 200)) / 3;
        const [less, more] = [(is / 3) * (1 - 1e-6), (is / 3) * (1 + 1e-6)];
        expect(asked.upTo(year + less) - asked.upTo(year - less)).toBeLessThan(part + 1e-3);
        expect(asked.upTo(year + more) - asked.upTo(year - more)).toBeGreaterThan(part - 1e-3);
      }
    }
    expect(new Change([]).speed(1066)).toBe(Infinity);
  });

  it('waits for the little that happens, however long ago the rest was', () => {
    // a lake that dried up, and two landings
    const parts = [-3.8e9, -3.7e9, 1, 1976.5, 1976.6, 0.5, 2012.6, 2012.7, 0.5];
    const change = new Change(parts, [1976.5, 0.3, 2012.6, 0.3]);
    expect(new Change([]).speed(1976.5)).toBe(Infinity);
    expect(change.speed(1976.5)).toBeCloseTo(0.3, 6);
    // it brakes hard before it, and is slow to leave it
    expect(change.speed(1970.5)).toBeCloseTo(0.3 + 6 * 5, 6);
    expect(change.speed(1982.5)).toBeCloseTo(0.3 + 6 * 1.5, 6);
    expect(change.speed(-1e9)).toBeGreaterThan(5e8);
    // one date is not waited for if waiting for the one beside it is enough
    const close = new Change([], [100, 50, 101, 10, 130, 45]);
    expect(close.speed(100)).toBeCloseTo(15, 6);
    expect(close.speed(130)).toBeCloseTo(45, 6);
  });

  it('counts one change once, and does not stop for a thousand of them', () => {
    const one = new Change([1000, 1001, 1]);
    expect(one.upTo(999)).toBe(0);
    expect(one.upTo(1000.5)).toBeCloseTo(0.5);
    expect(one.upTo(1e9)).toBe(1);
    expect(one.perYear(1000.5)).toBeCloseTo(1);
    // it goes by in about a second, and time is as fast as it is far away
    expect(one.speed(1000.5)).toBeCloseTo(1, 3);
    expect(one.speed(900)).toBeGreaterThan(300);
    const crowd = (n: number): number =>
      new Change(Array.from({ length: n }, (_, i) => [i, i + 1, 1]).flat()).speed(n / 2);
    expect(crowd(150)).toBeCloseTo(1, 3);
    // a thousand of them are over in as many seconds as two hundred
    expect(crowd(1000)).toBeCloseTo(5, 3);
  });
});
