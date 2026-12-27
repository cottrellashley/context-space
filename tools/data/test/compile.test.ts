import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { alongPath, type Record as Hand, OPEN, onDate, order, pointIn, yearOf, years } from '@hkp/contract';
import { Block, EVER, getWith, type Kept, lookAt, type Moments, momentIn, near, sayNear } from '@hkp/data';
import { describe, expect, it } from 'vitest';
import { listOfCopies } from '../copies.ts';
import { onward, roughly, stay } from '../dates.ts';
import { readFrames } from '../frames.ts';
import type { Recipe, Thing } from '../recipe.ts';
import { fromRecords, readWorks } from '../records.ts';
import { copyOf } from '../rows.ts';
import { finishRecords, Shop } from '../shop.ts';
import { finish, readLock, type Where, writeBlock } from '../write.ts';

const SOURCE = { title: 'A table', url: 'https://example.org', licence: 'CC0-1.0', read: '2026-12-27' };
const WORDS = {
  kinds: { place: 'A place', count: 'A count', trip: 'A trip', find: 'A find' },
  measures: { people: { name: 'people', adds: true } },
  subjects: { test: 'Only for tests' },
};

/** A folder of sets, made for one test. */
function sets(all: Record<string, { rows: string; name?: string } & Partial<Omit<Recipe, 'rows'>>>): Where {
  const root = mkdtempSync(join(tmpdir(), 'sets-'));
  const where = { sets: join(root, 'data'), frames: 'content/frames', cache: join(root, 'cache') };
  for (const [id, { rows, ...recipe }] of Object.entries(all)) {
    const folder = join(where.sets, id);
    mkdirSync(folder, { recursive: true });
    const file = rows.startsWith('{') ? 'rows.geojson' : 'rows.csv';
    writeFileSync(join(folder, file), rows);
    const whole = {
      format: 'set@1',
      name: id,
      about: 'A test.',
      subjects: ['test'],
      source: SOURCE,
      rows: { file },
      ...recipe,
    };
    writeFileSync(join(folder, 'set.json'), JSON.stringify(whole));
  }
  writeFileSync(join(where.sets, 'words.json'), JSON.stringify(WORDS));
  return where;
}
const EARTH = readFrames('content/frames').get('earth')!;
/** What was written to a folder, as a reader would read it from a server. */
const readBlock = (out: string): Block =>
  new Block(
    JSON.parse(readFileSync(join(out, 'block.json'), 'utf8')),
    getWith((file) => readFileSync(join(out, file))),
  );
async function blockOf(where: Where): Promise<Block> {
  const shop = new Shop(where);
  const done = [];
  for (const f of shop.folders) done.push(await finish(await shop.make(f.id)));
  await writeBlock(join(where.cache, 'block'), done);
  return readBlock(join(where.cache, 'block'));
}
const made = (where: Where, id: string) => new Shop(where).make(id);
const thing = (t: Partial<Thing>): Thing =>
  ({
    id: '{id}',
    kind: 'find',
    name: '{id}',
    where: { lon: '{lon}', lat: '{lat}' },
    when: '{year}',
    ...t,
  }) as Thing;

const yearsOf = (m: Moments): number[] => Array.from(m.day, (_, i) => yearOf(momentIn(m, i)));

describe('dates that are known only roughly', () => {
  it('reads them, and keeps the words where a plain date would say more than is known', () => {
    expect(roughly('between 1810 and 1842')).toMatchObject({
      from: onDate(1810),
      to: onDate(1843),
      sure: false,
    });
    expect(roughly('about 1660', '10 years')).toMatchObject({
      from: onDate(1650),
      to: onDate(1671),
      sure: false,
    });
    expect(roughly('1840s')).toEqual({ from: onDate(1840), to: onDate(1850), sure: false, words: '1840s' });
    expect(roughly('17th century')).toMatchObject({ from: onDate(1601), to: onDate(1701), sure: false });
    expect(roughly('1st century BC')).toMatchObject({ from: onDate(-99), to: onDate(1), sure: false });
    expect(roughly('1842')).toEqual({ from: onDate(1842), to: onDate(1843), sure: true });
  });
  it('tells before, by and after apart', () => {
    expect(roughly('before 1842')).toMatchObject({ from: EVER, to: onDate(1842), sure: false });
    expect(roughly('by 1842')).toMatchObject({ from: EVER, to: onDate(1843), sure: false });
    expect(roughly('after 1842')).toMatchObject({ from: onDate(1843), to: OPEN, sure: false });
    const of = (...all: Parameters<typeof stay>) => {
      const { from, to, surely } = stay(...all)!;
      return [from, ...surely, to].map(yearOf);
    };
    // from when it may have been there, from when to when it was there for certain, and until when it may have been
    expect(of('by 1842', '1900', '50 years')).toEqual([1793, 1843, 1901, 1901]);
    expect(of('before 1842', '1900', '50 years')).toEqual([1792, 1842, 1901, 1901]);
    expect(of('1800', 'after 1842', '50 years')).toEqual([1800, 1800, 1843, 1893]);
    // a thing does not end before it begins, so here nobody has to say how far
    expect(of('after 1800', '1842')).toEqual([1801, 1843, 1843, 1843]);
    expect(of('1800', 'by 1842')).toEqual([1800, 1800, 1800, 1843]);
    expect(of('1800', 'before 1842')).toEqual([1800, 1800, 1800, 1842]);
    // and where it does not follow, it is not made up
    for (const [from, to] of [
      ['before 1842', undefined],
      ['after 1842', undefined],
      ['by 1842', '1900'],
      ['1800', 'after 1842'],
      ['after 1842', '*'],
      ['*', 'before 1842'],
    ] as const) {
      expect(() => stay(from, to), `${from} to ${to}`).toThrow(/(before|by|after) 1842.*when\.within/);
    }
    // an event that happened before 1842 did not happen in it
    expect(of('before 1842', undefined, '10 years')).toEqual([1832, 1842, 1832, 1842]);
    expect(stay('after 1842', '1842')).toBeUndefined();
    expect(stay('1842', 'before 1842')).toBeUndefined();
  });
  it('counts years by the calendar, and days by the day', () => {
    expect(onward(onDate(1900, 3, 1), 5)).toEqual(onDate(1905, 3, 1));
    expect(onward(onDate(1900, 3, 1, 6), years('40 days'))).toEqual(onDate(1900, 4, 10, 6));
    expect(onward(onDate(1900), years('90 min'))).toEqual(onDate(1900, 1, 1, 1.5));
    expect(onward(OPEN, 1)).toEqual(OPEN);
  });
  it('does not guess how far off "about" can be', () => {
    expect(() => stay('about 1660')).toThrow(/when\.within/);
  });
  it('knows the old calendar', () => {
    // the last day of the old calendar in Rome, and the day on which the Bastille would have fallen by it
    expect(roughly('1582-10-04 Julian').to).toEqual(roughly('1582-10-15').from);
    expect(roughly('1789-07-03 Julian').from).toEqual(roughly('1789-07-14').from);
    expect(roughly('1066-10-14 Julian').from).toEqual(roughly('1066-10-20').from);
  });
  it('knows from when to when a thing was there for certain', () => {
    expect(stay('between 1810 and 1842', '1900')).toEqual({
      ...{ from: onDate(1810), to: onDate(1901), surely: [onDate(1843), onDate(1901)] },
      words: 'between 1810 and 1842 to 1900',
    });
    expect(stay('1900', '*')).toEqual({
      ...{ from: onDate(1900), to: OPEN, surely: [onDate(1900), OPEN] },
    });
    // at some moment of those years, and no moment of them is certain
    const s = stay('1840s')!;
    expect(order(...s.surely)).toBeGreaterThan(0);
    expect(stay('1900', '1850')).toBeUndefined();
    expect(stay('one day')).toBeUndefined();
  });

  it('says "perhaps" while it is not certain, all the way to the reader', async () => {
    const rows = 'id,lon,lat,a,b\nmill,10,50,between 1810 and 1842,1900\nmoat,10,50,by 1700,1900\n';
    const when = { from: '{a}', to: '{b}', within: '100 years' };
    const where = sets({ s: { rows, thing: thing({ when, widest: '1000 km' }) } });
    const block = await blockOf(where);
    const at = async (year: number) => {
      const event = { in: 'earth', at: [10, 50, 0], across: 60_000, when: onDate(year) } as const;
      const view = lookAt(event, EARTH, { stretch: 1 });
      const [group] = await near(block, EARTH, view);
      return Object.fromEntries(
        await Promise.all(
          (group?.best ?? []).map(async (n) => [(await block.record(n.pack, n.key)).name, sayNear(n, view)]),
        ),
      );
    };
    expect(await at(1590)).toEqual({});
    expect(await at(1650)).toEqual({ moat: 'perhaps here' });
    expect(await at(1805)).toEqual({ moat: 'here' });
    expect(await at(1820)).toEqual({ mill: 'perhaps here', moat: 'here' });
    expect(await at(1850)).toEqual({ mill: 'here', moat: 'here' });
    expect((await block.find('s/mill'))?.dates).toEqual(['between 1810 and 1842 to 1900']);
  });
});

describe('numbers that are not there', () => {
  const rows =
    'id,lon,lat,year,n\na,10,50,1900,0\na,10,50,1901,D\na,10,50,1902,\na,10,50,1903,7\nb,,,1900,3\n';
  const counts = { of: 'people', is: '{n}' };
  it('are left out only if the recipe says so', async () => {
    const m = await made(sets({ s: { rows, thing: thing({ kind: 'count', counts }) } }), 's');
    expect(m.report.left['no number']).toEqual({ count: 2, first: 'line 3: D' });
  });
  it('are unknown or withheld, and never zero', async () => {
    const missing = { D: 'withheld', '': 'unknown' } as const;
    const where = sets({ s: { rows, thing: thing({ kind: 'count', counts: { ...counts, missing } }) } });
    const m = await made(where, 's');
    expect(m.report.left['no number']).toBeUndefined();
    expect(m.records[0]!.values!.steps.map((s) => s[2])).toEqual([0, null, null, 7]);
    expect(m.records[0]!.values!.gaps).toEqual([null, 'withheld', 'unknown', null]);
    expect([...m.pieces[0]!.gap!]).toEqual([0, 2, 1, 0]);
    // three of ten people live in a place that the table does not tell
    expect(m.about.left).toEqual({ rows: 1, part: 0.3 });
  });
});

describe('rows become records', () => {
  const rows = 'id,lon,lat,year,n\na,10,50,1900,5\na,10,50,1910,9\nb,11,50,1905,7\n';

  it('puts rows of the same thing together, in the order of their dates', async () => {
    const m = await made(
      sets({ s: { rows, thing: thing({ kind: 'count', counts: { of: 'people', is: '{n}' } }) } }),
      's',
    );
    expect(m.records.map((r) => r.id)).toEqual(['s/a', 's/b']);
    expect(m.records[0]!.values).toEqual({
      of: 'people',
      steps: [
        [onDate(1900).day, onDate(1901).day, 5],
        [onDate(1910).day, onDate(1911).day, 9],
      ],
    });
    expect(m.about).toMatchObject({ records: 2, pieces: 3 });
  });

  it('comes to the same pieces whatever the order of the rows', async () => {
    const [head, ...lines] = rows.trim().split('\n');
    const other = `${[head, ...lines.reverse()].join('\n')}\n`;
    const [a, b] = await Promise.all(
      [rows, other].map((r) => made(sets({ s: { rows: r, thing: thing({}) } }), 's')),
    );
    expect(b!.pieces).toEqual(a!.pieces);
  });

  it('lets a row hold until the next, or go there', async () => {
    const holds = await made(
      sets({ s: { rows, thing: thing({ between: 'holds', lasts: '5 years' }) } }),
      's',
    );
    expect(yearsOf(holds.pieces[0]!.from)).toEqual([1900, 1910, 1905]);
    expect(yearsOf(holds.pieces[0]!.to)).toEqual([1910, 1915, 1910]);
    const trip = 'id,lon,lat,year\na,0,0,1900\na,10,0,1901\n';
    const moves = await made(
      sets({ s: { rows: trip, thing: thing({ kind: 'trip', between: 'moves' }) } }),
      's',
    );
    const p = moves.pieces[0]!;
    // 1,113 km of the equator in parts of at most 200, and every part stays on the ground
    expect(p.key.length).toBe(7);
    for (let i = 0; i < 6; i++) {
      const at = [...p.by!.slice(i * 3, i * 3 + 3)];
      expect(Math.hypot(...at)).toBeCloseTo(6378137, -1);
      expect([...p.place.slice(i * 3 + 3, i * 3 + 6)]).toEqual(at);
    }
  });

  it('does not say that something still holds, or holds already, while nobody knows', async () => {
    const rows =
      'id,lon,lat,a,b\nx,10,50,1800,1850\nx,10,50,between 1810 and 1842,before 1900\ny,10,50,1800,by 1842\n';
    const when = { from: '{a}', to: '{b}' };
    const { pieces } = await made(sets({ s: { rows, thing: thing({ when, between: 'holds' }) } }), 's');
    const { from, to, surely } = pieces[0]!;
    // the first can go on until the second has begun for certain
    expect(yearsOf(from)).toEqual([1800, 1810, 1800]);
    expect(yearsOf(to)).toEqual([1843, 1900, 1843]);
    expect(yearsOf(surely!)).toEqual([1800, 1810, 1843, 1810, 1800, 1800]);
  });

  it('follows a way with a date for each point', async () => {
    const way = {
      type: 'Feature',
      properties: { id: 'x', a: '1800-01-01', b: '1800-01-03' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [0, 0],
          [1, 0],
          [2, 0],
        ],
      },
    };
    const m = await made(
      sets({
        s: {
          rows: JSON.stringify({ type: 'FeatureCollection', features: [way] }),
          thing: thing({ where: { path: true }, when: { from: '{a}', to: '{b}' }, between: 'moves' }),
        },
      }),
      's',
    );
    const steps = m.records[0]!.where[0]!.steps;
    expect(steps.map((s) => s[2])).toEqual([0, 1, 2]);
    // three points and three days: each point is the start of its day
    expect(steps[1]![0]).toBe(onDate(1800, 1, 2).day);
  });

  it('says which rows it could not use, and why', async () => {
    const bad = 'id,lon,lat,year\na,10,50,1900\nb,,,1900\nc,10,50,\nd,10,95,1900\na,10,50,1900\n';
    const { left } = (await made(sets({ s: { rows: bad, thing: thing({}) } }), 's')).report;
    expect(left).toEqual({
      'no place': { count: 2, first: 'line 3: b' },
      'no date': { count: 1, first: 'line 4: c' },
      twice: { count: 1, first: 'line 6: a' },
    });
  });

  it('checks a sum against what is known from elsewhere', async () => {
    const proofs = [
      { say: 'All', sum: 'n', is: 21 },
      { say: 'Late', sum: 'n', only: 'year > 1900', is: 20 },
    ];
    const { report } = await made(sets({ s: { rows, proofs, thing: thing({}) } }), 's');
    expect(report.proofs.map((p) => [p.found, p.ok])).toEqual([
      [21, true],
      [16, false],
    ]);
  });

  it('turns columns into rows', async () => {
    const wide = 'town,lon,lat,y1900,y1910\nA,1,2,30,40\nB,1,3,,50\n';
    const m = await made(
      sets({
        s: {
          rows: wide,
          melt: { columns: 'y*', name: 'when', value: 'n' },
          let: { year: '{when|last:4}' },
          thing: thing({ id: '{town}', name: '{town}', counts: { of: 'people', is: '{n}' } }),
        },
      }),
      's',
    );
    expect(m.records.map((r) => r.values!.steps.map((s) => s[2]))).toEqual([[30, 40], [50]]);
  });

  it('explains what is wrong with a recipe', async () => {
    const wrong = async (recipe: Partial<Recipe>, text: string) =>
      expect(made(sets({ s: { rows, ...recipe } as never }), 's')).rejects.toThrow(text);
    await wrong({ thing: thing({ kind: 'fnd' }) }, 'Did you mean "find"');
    await wrong({ thing: thing({ name: '{nme}' }) }, 'There is no column "nme"');
    await wrong({ thing: thing({}), source: { ...SOURCE, licence: 'mine' } }, 'licence "mine"');
    await wrong({ thing: { ...thing({}), color: 'red' } as Thing }, 'Nothing reads "thing.color"');
    await wrong(
      { thing: thing({ where: { in: 'mras', lon: '{lon}', lat: '{lat}' } }) },
      'There is no frame "mras"',
    );
  });
});

describe('sets that know nothing of each other', () => {
  const square = (x: number) => [
    [
      [x, 50],
      [x + 1, 50],
      [x + 1, 51],
      [x, 51],
      [x, 50],
    ],
  ];
  const areas = JSON.stringify({
    type: 'FeatureCollection',
    features: ['west', 'east'].map((id, i) => ({
      type: 'Feature',
      properties: { id },
      geometry: { type: 'Polygon', coordinates: square(10 + i) },
    })),
  });
  const where = sets({
    'z-areas': {
      rows: areas,
      thing: thing({ kind: 'place', where: { outline: true }, when: { from: '2000', to: '*' } }),
    },
    counts: {
      rows: 'area,year,n\nwest,1900,30\neast,1900,40\nnorth,1900,5\n',
      thing: thing({
        id: '{area}',
        kind: 'count',
        name: 'People in {area|z-areas}',
        where: 'z-areas/{area}',
        counts: { of: 'people', is: '{n}' },
      }),
    },
    finds: { rows: 'id,lon,lat,year\ncoin,10.98,50.5,1900\nurn,14,50.5,1900\n', thing: thing({}) },
  });

  it('meet at a place and a date', async () => {
    const block = await blockOf(where);
    // three small sets in one pack, with the directory and block.json
    expect(readdirSync(join(where.cache, 'block'))).toHaveLength(3);
    const view = lookAt({ in: 'earth', at: [10.97, 50.5, 0], across: 10_000, when: onDate(1900, 7) }, EARTH);
    const found = await near(block, EARTH, view);
    // the coin comes first, because it is as small as the view, and a square is much larger
    expect(found.map((g) => [g.about.id, g.count])).toEqual([
      ['finds', 1],
      ['counts', 2],
    ]);
    // by the ball round them both squares would hold the point, but by their outlines only one does
    const [west, east] = found[1]!.best;
    expect([west!.value, west!.far, west!.area]).toEqual([30, 0, 'z-areas/west']);
    expect(east!.far).toBeGreaterThan(2000);
    expect(east!.far).toBeLessThan(2200);
    expect(sayNear(found[0]!.best[0]!, view)).toBe('709 m away');
    expect((await block.find('counts/west')) satisfies Kept | undefined).toMatchObject({
      name: 'People in west',
    });
    // an outline is fetched when it is asked for, and what has none says so
    expect((await block.outline('z-areas/west', 'rough'))?.[0]).toHaveLength(10);
    expect(await block.outline('finds/coin')).toBeUndefined();
    // whoever wants only some sets does not get the tiles of others
    const tiles = await block.reach(view, { only: block.only('counts') });
    expect(tiles.map((t) => block.sortOf(t.line).set)).toEqual(['counts']);
  });

  it('are left out where their place is not known', async () => {
    const { left } = (await made(where, 'counts')).report;
    expect(left).toEqual({ 'no name': { count: 1, first: 'line 4: north' } });
  });
});

describe('things that were written by hand', () => {
  const tools = { frames: new Map([['earth', EARTH]]), shared: WORDS, works: { book: { title: 'A book' } } };
  const hut: Hand = {
    ...{
      id: 'huts/one',
      kind: 'find',
      name: 'A hut',
      sure: 'measured',
      sources: [{ source: 'book', where: 'p. 3' }],
    },
    regions: [
      {
        role: 'at',
        region: {
          in: 'earth',
          place: { at: [10, 50], radius: '5 m' },
          scale: ['1 m', '3 km'],
          time: ['1200', '1300'],
        },
      },
    ],
  };
  const block = async (...things: Hand[]) => {
    const out = mkdtempSync(join(tmpdir(), 'out-'));
    await writeBlock(out, await Promise.all(fromRecords(things, tools).map(finish)));
    return readBlock(out);
  };
  const at = (lon: number, across: number, when: number) =>
    lookAt({ in: 'earth', at: [lon, 50, 0], across, when: onDate(when) }, EARTH);

  it('are found like everything else', async () => {
    const b = await block(hut);
    const [group] = await near(b, EARTH, at(10, 1000, 1250));
    const { key, pack } = group!.best[0]!;
    expect(await b.record(pack, key)).toMatchObject({
      name: 'A hut',
      sources: [{ title: 'A book', at: 'p. 3' }],
    });
    // from too far off, and before it was there, it is not
    expect(await near(b, EARTH, at(10, 5000, 1250))).toEqual([]);
    expect(await near(b, EARTH, at(10, 1000, 1100))).toEqual([]);
  });

  it('can move, and can be everywhere', async () => {
    const along: Hand = {
      ...{ ...hut, id: 'huts/two' },
      regions: [
        {
          role: 'at',
          region: {
            ...hut.regions[0]!.region,
            place: {
              along: [
                ['1200', [10, 50]],
                ['1300', [11, 50]],
              ],
            },
          },
        },
      ],
    };
    const all: Hand = {
      ...{ ...hut, id: 'huts/air' },
      regions: [{ role: 'at', region: { ...hut.regions[0]!.region, place: { all: true } } }],
    };
    const b = await block(along, all);
    const keys = async (lon: number, year: number) =>
      (await near(b, EARTH, at(lon, 1000, year)))[0]!.best.map((n) => n.key).sort();
    // in the order of their names the air is 0, and the hut on its way is 1
    expect(await keys(10.5, 1250)).toEqual([0, 1]);
    expect(await keys(10, 1250)).toEqual([0]);
  });

  it('go over the ground on their way, and not through it', async () => {
    const place = {
      along: [
        ['1200', [0, 50]],
        ['1300', [90, 50]],
      ],
    } as const;
    const region = { in: 'earth', place, scale: ['1 m', '3 km'], time: ['1200', '1299'] } as const;
    const [m] = fromRecords([{ ...hut, regions: [{ role: 'at', region }] }], tools);
    const p = m!.pieces[0]!;
    // 5,900 km in a straight line, in parts of at most 200 or so
    expect(p.key.length).toBe(30);
    // half of the way there it is where the contract says, which is further north than where it began
    const half = alongPath(place, EARTH, momentIn(p.from, 15)).at;
    expect(Math.hypot(...half.map((v, d) => v - p.place[45 + d]!))).toBeLessThan(1);
    expect(half[2]).toBeGreaterThan(pointIn(EARTH, [0, 50])[2] + 5e5);
  });

  it('are only perhaps there, outside the time that is certain', async () => {
    const region = { ...hut.regions[0]!.region, surely: ['1250', '1259'] } as const;
    const b = await block({ ...hut, regions: [{ role: 'at', region }] });
    const said = async (when: number) => {
      const [group] = await near(b, EARTH, at(10, 1000, when));
      return sayNear(group!.best[0]!, at(10, 1000, when));
    };
    expect(await said(1210)).toBe('perhaps here');
    expect(await said(1255)).toBe('here');
  });

  it('are refused if they name a source that nobody knows', () => {
    expect(() => fromRecords([{ ...hut, sources: ['hearsay'] }], tools)).toThrow(
      'huts/one: its source "hearsay"',
    );
  });
});

describe('the sets in this repository', () => {
  const HERE: Where = {
    sets: 'content/data',
    frames: 'content/frames',
    cache: join(mkdtempSync(join(tmpdir(), 'own-'))),
  };
  const shop = new Shop(HERE);
  const lock = readLock(HERE);
  const local = shop.folders.filter((f) => [f, ...shop.before(f)].every((o) => 'file' in o.recipe.rows));

  it('are all in the lock file, and nothing else is', () => {
    expect(Object.keys(lock)).toEqual(shop.folders.map((f) => f.id).sort());
  });
  it.each(shop.folders.map((f) => [f.id, f] as const))(
    '%s names the file that was locked',
    (id, { recipe }) => {
      if ('fetch' in recipe.rows) expect(recipe.rows.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(lock[id]!.source).toMatch(/^[0-9a-f]{64}$/);
    },
  );
  it.each(local.map((f) => f.id))('%s comes out as it is locked', async (id) => {
    expect((await finish(await shop.make(id))).locked).toEqual(lock[id]);
  });
  it('name only sources that are on the list', () => {
    const list = Object.keys(readWorks('content/sources.json'));
    const files = ['frames', 'assets'].flatMap((d) => {
      const root = join('content', d);
      if (!existsSync(root)) return [];
      return readdirSync(root, { recursive: true, encoding: 'utf8' }).map((f) => join(root, f));
    });
    for (const f of files.filter((n) => n.endsWith('.json'))) {
      const { sources = [] } = JSON.parse(readFileSync(f, 'utf8')) as {
        sources?: (string | { source: string })[];
      };
      for (const s of sources) expect(list, f).toContain(typeof s === 'string' ? s : s.source);
    }
  });
  it('are named with their licence and their hash where our copies are, if they are fetched', () => {
    const list = listOfCopies(shop.folders);
    for (const { recipe } of shop.folders) {
      if (!('fetch' in recipe.rows)) continue;
      for (const said of [recipe.source.title, recipe.source.licence, recipe.source.url, copyOf(recipe.rows)])
        expect(list).toContain(said);
    }
  });
  it('stand beside things written by hand, which can all be read', async () => {
    const things = await finishRecords({ ...HERE, assets: 'content/assets', works: 'content/sources.json' });
    const written = readdirSync('content/assets', { withFileTypes: true }).filter((d) => d.isDirectory());
    expect(things.reduce((n, t) => n + t.locked.records, 0)).toBe(written.length);
  });
  it('need no program of their own', () => {
    const files = readdirSync(HERE.sets, { recursive: true, encoding: 'utf8' });
    expect(files.filter((f) => /\.(ts|js|mjs|py)$/.test(f))).toEqual([]);
  });
});
