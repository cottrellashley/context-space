import {
  type Angle,
  type Cell,
  cellAt,
  cellName,
  childrenOf,
  fromPlan,
  moment,
  onPlan,
  type Square,
  seenOnPlan,
  squareAt,
  squareName,
  upIn,
  type Vec3,
} from '@hkp/contract';
import { describe, expect, it } from 'vitest';
import { type FieldAbout, type FieldLine, Fields, getWith, written } from '../src/index.ts';
import { makeFieldDirectory } from '../src/make-field.ts';
import { Patch } from '../src/under.ts';

const EARTH = 6_378_137;
const RAD = Math.PI / 180;
/** Numbers that look random and are the same every time. */
let seed = 7;
const r = (from = 0, to = 1): number => {
  seed = (seed * 1_664_525 + 1_013_904_223) % 4_294_967_296;
  return from + (seed / 4_294_967_296) * (to - from);
};
const lonLat = ([x, y, z]: Vec3) => [Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD] as const;
const upAt = (lon: number, lat: number): Vec3 => [
  Math.cos(lat * RAD) * Math.cos(lon * RAD),
  Math.cos(lat * RAD) * Math.sin(lon * RAD),
  Math.sin(lat * RAD),
];
const squareOf = (at: Vec3, level: number, angle: Angle): Square =>
  squareAt(...seenOnPlan(at, EARTH, angle), level);

describe('a cell and a square of the page', () => {
  it('are never said to be apart when ground of the one is seen in the other', () => {
    const missed: string[] = [];
    for (let k = 0; k < 40_000; k++) {
      const angle = { turn: k % 2 ? 0 : r(-180, 180), lift: r(25, 90) };
      const level = Math.floor(r(1, 24));
      const [least, most] = [r(-11_000, 0), r(0, 9000)];
      // many of them at the edges of the sides of the cube, and where the longitudes begin again
      const lon = k % 3 ? r(-180, 180) : Math.round(r(-4, 4)) * 45 + r(-1, 1) * 0.01;
      const lat = k % 5 ? r(-84, 84) : r(-1, 1) * 0.01 + (k % 2 ? 35.264 : 45);
      const own = squareOf([lon, lat, r(least, most)], level, angle);
      // the page goes on beyond the edge of the plan, to the west and to the east
      const square = { ...own, x: own.x + Math.round(r(-1.5, 1.5)) * 2 ** level };
      const cell = cellAt(upAt(lon, lat), Math.max(0, level + Math.floor(r(-3, 4))));
      if (!new Patch(square, angle, EARTH, 512, 2).shows(cell, { least, most }))
        missed.push(`${squareName(square)} ${cellName(cell)}`);
    }
    expect(missed).toEqual([]);
  });

  it('are hardly ever said to meet when they do not', () => {
    let [said, true_] = [0, 0];
    for (let k = 0; k < 400; k++) {
      const angle = { turn: 0, lift: 45 };
      const [level, most] = [Math.floor(r(6, 20)), r(0, 3000)];
      const at: Vec3 = [r(-180, 180), r(-75, 75), r(0, most)];
      const square = squareOf(at, level, angle);
      const patch = new Patch(square, angle, EARTH, 512, 2);
      const cell = cellAt(upAt(at[0], at[1]), level + 1);
      for (const [x, y] of [-3, -2, -1, 0, 1, 2, 3].flatMap((i) => [-3, -1, 0, 1, 3].map((j) => [i, j]))) {
        const c = { ...cell, x: cell.x + x!, y: cell.y + y! };
        if (Math.min(c.x, c.y) < 0 || Math.max(c.x, c.y) >= 2 ** c.level) continue;
        if (!patch.shows(c, { least: 0, most })) continue;
        said++;
        if (sees(square, c, most, angle)) true_++;
      }
    }
    expect(said).toBeGreaterThan(3000);
    expect(true_ / said).toBeGreaterThan(0.93);
  });
});

/** Whether any ground of a cell is seen in a square, by trying many places and heights. */
function sees(square: Square, cell: Cell, most: number, angle: Angle): boolean {
  const n = 2 ** square.level;
  for (let i = 0; i <= 12; i++)
    for (let j = 0; j <= 12; j++) {
      const [lon, lat] = lonLat(upIn(cell, i / 12, j / 12));
      const low = seenOnPlan([lon, lat, 0], EARTH, angle);
      const high = seenOnPlan([lon, lat, most], EARTH, angle);
      const x = (((low[0] * n - square.x + 0.5) % n) + n) % n;
      if (x > -0.01 + 0.5 && x < 1.51 && high[1] * n < square.y + 1.01 && low[1] * n > square.y - 0.01)
        return true;
    }
  return false;
}

describe('the tiles of a square', () => {
  /** Mountains that lie in one place, on ground that is flat elsewhere. */
  const ground = (cell: Cell, most = 4000): number => {
    const [lon, lat] = lonLat(upIn(cell, 0.5, 0.5));
    return most * Math.exp(-((lon - 10) ** 2 + (lat - 46) ** 2) / 0.5);
  };
  const DEEP = 9;
  /** A directory with all tiles down to level 5 round there, and down to level 9 where it matters. */
  async function made(id = 'a', high = 4000) {
    const lines: FieldLine[] = [];
    const add = (cell: Cell): { least: number; most: number } => {
      const [lon, lat] = lonLat(upIn(cell, 0.5, 0.5));
      const near = cell.level < 4 || (Math.abs(lon - 10) < 4 && Math.abs(lat - 46) < 4);
      const parts = cell.level < DEEP && near ? childrenOf(cell).map(add) : [];
      const own = ground(cell, high);
      const least = Math.min(own, ...parts.map((p) => p.least));
      const most = Math.max(own, ...parts.map((p) => p.most));
      const part = [`t.0123456789abcdef.tiles`, lines.length, 1, lines.length] as const;
      lines.push({
        ...{ cell, error: 1, layer: 0, room: 1, part },
        ...{ least: least - 60, most: most + 60 },
      });
      return { least, most };
    };
    for (let face = 0; face < 6; face++) add({ face, level: 0, x: 0, y: 0 });
    const files = new Map<string, Uint8Array>();
    const root = await makeFieldDirectory(lines, (bytes) => {
      files.set(`${id}${files.size}`, bytes);
      return `${id}${files.size - 1}`;
    });
    const about = {
      ...{ radius: EARTH, bands: ['one'], layers: [], in: 'earth', of: 'height', root },
      ...{ from: [3653, 10], to: null },
    } as unknown as FieldAbout;
    return { about, files, lines };
  }
  const angle = { turn: 0, lift: 45 };

  it('hold all ground that is seen in it, also what leans in from outside, and little else', async () => {
    const { about, files, lines } = await made();
    let trips: string[] = [];
    const get = getWith((f) => {
      trips.push(f);
      return files.get(f);
    });
    const field = new Fields({ format: 'fields@1', fields: { a: about } } as never, get).get('a')!;
    const names = new Set(lines.map((l) => cellName(l.cell)));
    const many: number[] = [];
    let leaning = 0;
    for (let k = 0; k < 150; k++) {
      const [lon, lat] = [10 + r(-1.5, 1.5), 46 + r(-1.5, 1.5)];
      const level = Math.floor(r(6, 11));
      const square = squareAt(...onPlan(lon, lat), level);
      const under = (await field.under(square, angle))!;
      const has = new Set(under.map((l) => cellName(l.cell)));
      expect(has.size).toBe(under.length);
      many.push(has.size);
      // ground from all round it, at the height that it has there
      const n = 2 ** level;
      const wanted = field.levelFor(new Patch(square, angle, EARTH, 512, 2).dot);
      for (let q = 0; q < 400; q++) {
        const at = fromPlan((square.x + r(-0.5, 1.5)) / n, (square.y + r(-0.5, 2.5)) / n);
        let cell = cellAt(upAt(...at), wanted);
        while (!names.has(cellName(cell)))
          cell = { ...cell, level: cell.level - 1, x: cell.x >> 1, y: cell.y >> 1 };
        const [x, y] = seenOnPlan([...at, ground(cell)], EARTH, angle);
        if (squareName(squareAt(x, y, level)) !== squareName(square)) continue;
        expect(has).toContain(cellName(cell));
        if (squareName(squareAt(...onPlan(...at), level)) !== squareName(square)) leaning++;
      }
    }
    expect(leaning).toBeGreaterThan(50);
    expect(Math.max(...many)).toBeLessThan(40);
    expect(files.size).toBeGreaterThan(1);

    // the first page, and then all others at once
    trips = [];
    const fresh = new Fields({ format: 'fields@1', fields: { a: about } } as never, get).get('a')!;
    await fresh.under(squareAt(...onPlan(10, 46), 10), angle);
    expect(new Set(trips).size).toBe(trips.length);
  });

  it('of a map of colours follow from the heights of the same ground', async () => {
    const { about, files } = await made();
    const all = new Fields(
      { format: 'fields@1', fields: { a: about, b: { ...about, of: 'light' } } } as never,
      getWith((f) => files.get(f)),
    );
    const [heights, light] = [all.get('a')!, all.get('b')!];
    const square = squareAt(...onPlan(10, 46.1), 10);
    await expect(light.under(square, angle)).rejects.toThrow('"b" does not say how high the ground is');
    expect(await light.under(square, angle, { heights: [heights] })).toEqual(
      await heights.under(square, angle),
    );
  });

  it('between two dates have all ground that is seen at any time between them', async () => {
    const [low, high] = [await made('low', 0), await made('high', 4000)];
    const all = new Fields(
      { format: 'fields@1', fields: { low: low.about, high: high.about } } as never,
      getWith((f) => low.files.get(f) ?? high.files.get(f)),
    );
    const [a, b] = [all.get('low')!, all.get('high')!];
    let more = 0;
    for (let k = 0; k < 300; k++) {
      // the ground is flat at the first date, and has mountains at the second
      const [lon, lat, share] = [10 + r(-0.5, 0.5), 46 + r(-0.5, 0.5), r()];
      const cell = cellAt(upAt(lon, lat), DEEP);
      const square = squareOf([lon, lat, share * ground(cell)], 13, angle);
      const names = async (heights: (typeof a)[]) =>
        (await a.under(square, angle, { heights }))!.map((l) => cellName(l.cell));
      const [one, both] = [await names([a]), await names([a, b])];
      expect(both).toEqual(expect.arrayContaining([...one, cellName(cell)]));
      if (!one.includes(cellName(cell))) more++;
    }
    expect(more).toBeGreaterThan(3);
  });
});

describe('a row of dates', () => {
  const file = (changes?: 'in steps') => ({
    format: 'fields@1',
    fields: Object.fromEntries(
      // out of order, as they are in a file to which one was added later
      (
        [
          ['today', '4 Ga', null],
          ['crust', '4.4 Ga', '4.4 Ga'],
          ['sea', '4.2 Ga', '4.1 Ga'],
          ['mars', '4.3 Ga', null],
        ] as const
      ).map(([id, from, to]) => [
        id,
        {
          ...{ in: id === 'mars' ? 'mars' : 'moon', of: 'height', from: written(moment(from)) },
          ...{ to: to && written(moment(to)), ...(changes && { changes }) },
        },
      ]),
    ),
  });
  const at = (when: string, changes?: 'in steps') => {
    const stage = new Fields(
      file(changes) as never,
      getWith(() => undefined),
    ).at('moon', 'height', moment(when));
    return stage && [stage.fields.map((f) => f.id).join(' '), Math.round(stage.share * 1000) / 1000];
  };
  it('gives the field that holds, or the two round the date and how far it is between them', () => {
    expect(at('4.5 Ga')).toBeUndefined();
    expect(at('4.4 Ga')).toEqual(['crust', 0]);
    expect(at('4.35 Ga')).toEqual(['crust sea', 0.25]);
    expect(at('4.2 Ga')).toEqual(['sea', 0]);
    expect(at('4.15 Ga')).toEqual(['sea', 0]);
    expect(at('4.02 Ga')).toEqual(['sea today', 0.8]);
    expect(at('1969')).toEqual(['today', 0]);
  });
  it('stays as it is until the next one, if it changes in steps', () => {
    expect(at('4.35 Ga', 'in steps')).toEqual(['crust', 0]);
    expect(at('4.02 Ga', 'in steps')).toEqual(['sea', 0]);
  });
  it('says until when that is so, and knows nothing of what was never told', () => {
    const fields = new Fields(
      file() as never,
      getWith(() => undefined),
    );
    const stage = fields.at('moon', 'height', moment('4.3 Ga'))!;
    expect([stage.from, stage.to]).toEqual([moment('4.4 Ga'), moment('4.2 Ga')]);
    expect(fields.at('moon', 'light', moment('1969'))).toBeUndefined();
    // a newer directory is asked as soon as it is there
    fields.file = { ...file(), fields: {} } as never;
    expect(fields.at('moon', 'height', moment('1969'))).toBeUndefined();
  });
});
