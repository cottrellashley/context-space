import { type Ages, landIn } from './ages.ts';
import type { CoastMap, CoastSquare } from './coasts.ts';
import { drawnKinds, type Found, oceanAt, rulesFor, type Tables, type Zones } from './find.ts';
import type { heightsOf } from './heights.ts';
import { dated, type Lake } from './lakes.ts';
import { laidThrough, type People, partAt, regionAt } from './people.ts';
import type { riversOf } from './rivers.ts';
import type { townsOf } from './towns.ts';
import type { Holds, Realm, Setting, Zone } from './types.ts';

/** From here on today's map of the kinds of country holds. Before that a spot goes by how far north it lies. */
const NOW = -9700;
const LAST = 2026;
/** So many years it took until the country after the ice age was as it is now. */
const THAW = 1200;
const PEOPLED = 10_000;
/** A land with less water than this has none of its own. */
const DRY = 0.008;
/** Along a river a desert is green, on each side so many times as far as the water is wide, and no further than so many metres. */
const GREEN = { from: 'desert', to: 'wet-grass', times: 60, most: 8000 } as const;
const OCEANS = ['atlantic', 'indian-ocean', 'pacific-ocean'] as const;
/** The numbers on the older maps are for steps of so many degrees. */
const STEP = 5;
/** Before the ice ages the coasts were elsewhere, and only coarse maps say where. Those are `ages`, and are not needed after that. */
export const OLDER = -2.58e6;
/** The cells of those are about 110 km wide, so a real shore can lie this far from their edge, in metres. */
export const OLD_LOOSE = 32_000;

/** Lines on a map, each as a list of steps from the point before, and what they are the edge of. */
export interface Coasts {
  readonly step: number;
  readonly shapes: readonly { readonly kind: string; readonly ring: readonly number[] }[];
}
/** The lines were drawn with a point about every 20 km, so the real shore can lie this far from them, in metres. */
const LOOSE = 2500;
function shoresOf({ step, shapes }: Coasts) {
  const of = (kind: string): number[][] =>
    shapes
      .filter((s) => s.kind === kind)
      .map(({ ring }) => {
        const at = [0, 0];
        return ring.map((v, i) => {
          at[i % 2]! += v;
          return at[i % 2]! * step;
        });
      });
  return { land: of('coast'), lakes: of('lake'), loose: LOOSE };
}

/** What makes the whole Earth more like the real one. */
export interface More {
  readonly coasts?: Coasts;
  /** The same coasts more closely. A square of them is read when somebody comes near, by its row and column on the map. */
  readonly fine?: CoastMap & { read(row: number, column: number): Promise<CoastSquare> };
  /** Without them every lake of `fine` was always there. */
  readonly lakes?: readonly Lake[];
  readonly people?: People;
  readonly heights?: ReturnType<typeof heightsOf>;
  readonly rivers?: ReturnType<typeof riversOf>;
  /** The cities that are known. They need `people`, as the houses in them are those of their region and date. */
  readonly towns?: ReturnType<typeof townsOf>;
  /** Without them the land has always lain where it lies today. */
  readonly ages?: Ages;
}

/** A number on one of the two maps, and what it stands for. */
interface Code {
  readonly code: number;
  readonly land: boolean;
  readonly zone?: string;
  /** Degrees from the equator, from and to. */
  readonly belt: readonly [number, number];
  readonly realm?: Realm;
  /** Which of the regions that archaeologists were asked about it is in, and how good for fields the land is there. */
  readonly region?: string;
  readonly part?: number;
  /** Whether it is the green strip along a river in a desert. */
  readonly green?: boolean;
  readonly half: 'north' | 'south';
}
type Row = number[];
type Rules = ReturnType<typeof rulesFor>;
interface Placed extends Omit<Rules['settings'][number], 'where'> {
  readonly where:
    | { readonly at: readonly [number, number]; readonly within: number }
    | { readonly chart: string; readonly on: readonly number[] };
}

/** Both maps, as runs, with everything that is on them. */
function mapsOf(z: Zones, people?: People) {
  const codes = { country: new Map<number, Code>(), belts: new Map<number, Code>() };
  const maps = { country: [] as Row[], belts: [] as Row[] };
  const put = (row: Row, code: number): void => {
    if (row.at(-2) === code) row[row.length - 1]!++;
    else row.push(code, 1);
  };
  // with people on it, a kind of country has a number of its own in each part of each region, and those begin after all the others
  const pairs = new Map<string, number>();
  const pair = (own: number, region: number, part: number, green = false): number => {
    const key = `${own} ${region} ${part} ${green}`;
    const code = pairs.get(key) ?? PEOPLED + pairs.size;
    pairs.set(key, code);
    return code;
  };
  const deserts = z.zones.indexOf(GREEN.from);
  z.rows.forEach((runs, y) => {
    const lat = 90 - (y + 0.5) * z.cell;
    const off = Math.abs(lat);
    const half = lat < 0 ? 'south' : 'north';
    const south = lat < 0 ? 5000 : 0;
    const step = Math.floor(off / STEP);
    const [country, belts]: [Row, Row] = [[], []];
    let x = 0;
    for (let i = 0; i < runs.length; i += 2) {
      const [own, many] = [runs[i]!, runs[i + 1]!];
      for (let k = 0; k < many; k++, x++) {
        const lon = -180 + (x + 0.5) * z.cell;
        const land = own > 0;
        const realm = (land ? z.realms[own % 10] : oceanAt(lon, lat)) as Realm;
        const sea = 1 + Math.floor(off / 30) * 3 + OCEANS.indexOf(realm as (typeof OCEANS)[number]);
        const n = land && people ? regionAt(people.ways, lon, lat) : -1;
        const region = people?.ways.regions[n]?.name;
        const part = region ? partAt(people!.totals, lon, lat) : 0;
        const a = region ? pair(south + own, n, part) : south + (land ? own : sea);
        const b = south + (land ? 1000 + step * 10 + (own % 10) : 2000 + step * 10);
        put(country, a);
        put(belts, b);
        const wide = Math.floor(off / 30) * 30;
        if (!codes.country.has(a))
          codes.country.set(a, {
            ...{ code: a, land, half, belt: [wide, wide + 30] as const, realm },
            ...(land ? { zone: z.zones[Math.floor(own / 10)]! } : {}),
            ...(region ? { region, part } : {}),
          });
        if (!codes.belts.has(b))
          codes.belts.set(b, {
            ...{ code: b, land, half, belt: [step * STEP, (step + 1) * STEP] as const },
            // the oceans of an older age were not those of today, so nothing is said about them
            ...(land ? { realm } : {}),
          });
      }
    }
    maps.country.push(country);
    maps.belts.push(belts);
  });
  // each desert in a region has a strip of green along its rivers
  const beside: Record<number, number> = {};
  const wet = z.zones.indexOf(GREEN.to) * 10;
  for (const [key, code] of [...pairs]) {
    const [own, n, part] = key.split(' ').map(Number) as [number, number, number];
    const south = own >= 5000 ? 5000 : 0;
    if (Math.floor((own - south) / 10) !== deserts) continue;
    const green = pair(south + wet + (own % 10), n, part, true);
    beside[code] = green;
    codes.country.set(green, { ...codes.country.get(code)!, code: green, zone: GREEN.to, green: true });
  }
  return { codes, maps, beside };
}

/** A number of the older maps: which half of the Earth and how far from the equator, and which part of the world, or the sea. */
const beltOf = (step: number, half: 'north' | 'south', realm: number | undefined): number =>
  (half === 'south' ? 5000 : 0) + (realm === undefined ? 2000 : 1000 + realm) + step * 10;
/** Every number that there can be on one of the older maps. */
function beltsOf(z: Zones): Map<number, Code> {
  const all = new Map<number, Code>();
  for (const half of ['north', 'south'] as const) {
    for (let step = 0; step < 90 / STEP; step++) {
      const belt = [step * STEP, (step + 1) * STEP] as const;
      const sea = beltOf(step, half, undefined);
      // the oceans of an older age were not those of today, so nothing is said about them
      all.set(sea, { code: sea, land: false, half, belt });
      z.realms.forEach((realm, r) => {
        const code = beltOf(step, half, r);
        all.set(code, { code, land: true, half, belt, realm: realm as Realm });
      });
    }
  }
  return all;
}
/** For each cell of so many degrees whether there is land today, and which part of the world that is, or the nearest one. */
function realmsOf(z: Zones, cell: number): { readonly land: Uint8Array; readonly realms: Uint8Array } {
  const [wide, tall, fine] = [360 / cell, 180 / cell, cell / z.cell];
  const land = new Uint8Array(wide * tall);
  const realms = new Uint8Array(wide * tall);
  const line: number[] = [];
  const own = z.rows.map((row) => unrolled(row, 360 / z.cell));
  for (let k = 0; k < land.length; k++) {
    const [x, y] = [k % wide, Math.floor(k / wide)];
    const many = new Map<number, number>();
    for (let b = 0; b < fine; b++)
      for (let a = 0; a < fine; a++) {
        const code = own[y * fine + b]![x * fine + a]!;
        if (code) many.set(code % 10, (many.get(code % 10) ?? 0) + 1);
      }
    const [most] = [...many].sort((a, b) => b[1] - a[1]);
    if (!most) continue;
    realms[k] = most[0];
    line.push(k);
    if ([...many.values()].reduce((a, b) => a + b) * 2 >= fine * fine) land[k] = 1;
  }
  const done = new Uint8Array(land.length);
  for (const k of line) done[k] = 1;
  for (let i = 0; i < line.length; i++) {
    const k = line[i]!;
    const [x, y] = [k % wide, Math.floor(k / wide)];
    const four = [y * wide + ((x + 1) % wide), y * wide + ((x + wide - 1) % wide)];
    if (y) four.push(k - wide);
    if (y < tall - 1) four.push(k + wide);
    for (const n of four) {
      if (done[n]) continue;
      [done[n], realms[n]] = [1, realms[k]!];
      line.push(n);
    }
  }
  return { land, realms };
}
function unrolled(row: readonly number[], wide: number): Uint16Array {
  const out = new Uint16Array(wide);
  let x = 0;
  for (let i = 0; i < row.length; i += 2) {
    out.fill(row[i]!, x, x + row[i + 1]!);
    x += row[i + 1]!;
  }
  return out;
}
/**
 * For each older age a map of how far north every spot lay then, and one of where there was land. They are only worked out once
 * somebody asks for one, as there are eighty of them.
 */
function agesOf(all: Ages, z: Zones) {
  const { cell, band, ages } = all;
  if (band !== STEP) throw new Error(`The older ages are in steps of ${band} degrees and not of ${STEP}`);
  const { land, realms } = realmsOf(z, cell);
  const wide = 360 / cell;
  const codes = beltsOf(z);
  const sea = [...codes.values()].filter((c) => !c.land).map((c) => c.code);
  const charts = ages.map(({ ago, rows }, n) => {
    const [younger, older] = [ages[n - 1]?.ago ?? 0, ages[n + 1]?.ago];
    return {
      ...{ name: 'belts' as const, cell, sea, to: -(ago + younger) / 2 },
      ...(older && { from: -(ago + older) / 2, comes: older - ago }),
      get rows(): Row[] {
        return rows.map((runs, y) => {
          const row: Row = [];
          let x = 0;
          for (let i = 0; i < runs.length; i += 2) {
            const own = runs[i]!;
            // steps are counted from the north pole, and there are as many on each side of the equator
            const north = 90 / STEP - 1 - Math.floor(own / 3);
            const [half, step] = north < 0 ? (['south', -1 - north] as const) : (['north', north] as const);
            for (let k = 0; k < runs[i + 1]!; k++, x++) {
              const code = beltOf(step, half, own % 3 ? undefined : realms[y * wide + x]!);
              if (row.at(-2) === code) row[row.length - 1]!++;
              else row.push(code, 1);
            }
          }
          return row;
        });
      },
    };
  });
  const maps = [
    { year: OLDER, land },
    ...ages.map(({ ago }, n) => ({
      year: -ago,
      get land(): Uint8Array {
        return landIn(all, n);
      },
    })),
  ];
  return { codes, charts, older: { cell, loose: OLD_LOOSE, maps } };
}

/** On the maps a border winds between the middles of two cells, so a town has to do with the cells beside its own as well. */
const BESIDE = 1;
/**
 * For each number on the map of the kinds of country, from when to when there was a known town at a place that has it. Some of them
 * stand where the map has only sea, and those have the number of the nearest land.
 */
function stoodIn(
  { all }: NonNullable<More['towns']>,
  rows: readonly Row[],
  cell: number,
  { codes, beside }: Pick<ReturnType<typeof mapsOf>, 'codes' | 'beside'>,
): ReadonlyMap<number, readonly [number, number]> {
  const own = rows.map((row) => unrolled(row, 360 / cell));
  const out = new Map<number, readonly [number, number]>();
  for (const { at, wide } of all) {
    const [since, [last, width]] = [wide[0]![0], wide.at(-1)!];
    const until = width ? Number.POSITIVE_INFINITY : last;
    const reach = Math.max(...wide.map(([, w]) => w)) / 111_320 / cell;
    const flat = Math.cos((at[1] * Math.PI) / 180);
    const [x, y] = [Math.floor((at[0] + 180) / cell), Math.floor((90 - at[1]) / cell)];
    const near = new Set<number>();
    for (let r = Math.ceil(reach) + BESIDE; !near.size && r < own.length; r++)
      for (let b = Math.max(0, y - r); b <= Math.min(own.length - 1, y + r); b++)
        for (let a = x - Math.ceil(r / flat); a <= x + Math.ceil(r / flat); a++) {
          const row = own[b]!;
          const code = row[((a % row.length) + row.length) % row.length]!;
          if (codes.country.get(code)?.region) near.add(code);
        }
    for (const code of [...near].flatMap((c) => [c, ...(beside[c] ? [beside[c]] : [])])) {
      const [from, to] = out.get(code) ?? [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
      out.set(code, [Math.min(from, since), Math.max(to, until)]);
    }
  }
  return out;
}

/** Whether a setting is for the places that a number stands for. */
function fits({ where: w }: Setting, c: Code): boolean {
  if ('zone' in w) return w.zone === c.zone;
  if ('belt' in w) {
    const middle = (c.belt[0] + c.belt[1]) / 2;
    return (w.on === 'land') === c.land && middle >= w.belt[0] && middle < w.belt[1];
  }
  return 'everywhere' in w && (w.everywhere === 'land') === c.land;
}
/** What lives in one part of the world, on one half of the Earth. In which years it does is left to the generator. */
function only(s: Setting, realm: Realm | undefined, half: 'north' | 'south'): Setting {
  const oceans = (h: Holds): boolean => !!h.in?.some((r) => (OCEANS as readonly string[]).includes(r));
  const lives = (h: Holds): boolean =>
    (!h.in || (realm ? h.in.includes(realm) : !oceans(h))) && (!h.half || h.half === half);
  return { ...s, patches: s.patches.map((p) => ({ ...p, holds: p.holds.filter(lives) })) };
}

/**
 * Every setting of the whole Earth at once, in the form that @hkp/grow grows land from. A setting that is for a kind of
 * country is there once for each part of the world that has other animals and plants in it. With `coasts` the land ends where
 * those lines run, and from close by where those of `fine` do. Without them it ends wherever the cells of the map do. With
 * `lakes` those that people made are only there from then on. With `heights` it lies as high as it really does, and with
 * `rivers` the great ones run where they are. With `towns` a city stands where it stood, as wide as it was. With `ages` the old
 * seas come and go, and every spot lies as far north as it did.
 *
 * With `people` the last 11,700 years have fields, villages and towns, as they plausibly were in each region. That is about 7,000
 * settings, which is too many to make at once. So `settings` then has only the others, and `late` makes the dozen that the map
 * `country` has under one number when somebody comes near, in about two thousandths of a second.
 */
export function wholeEarth(
  t: Tables,
  { coasts, fine, lakes, people, heights, rivers, towns, ages }: More = {},
) {
  const near = fine && {
    ...fine,
    read: async (row: number, column: number) => dated(await fine.read(row, column), lakes ?? []),
  };
  const mapped = mapsOf(t.zones, people);
  const { codes, maps, beside } = mapped;
  const stood = people && towns && stoodIn(towns, maps.country, t.zones.cell, mapped);
  const then = ages && agesOf(ages, t.zones);
  if (then) codes.belts = then.codes;
  const kinds: Rules['kinds'] = {};
  const made = (s: Setting) => {
    // a river that crosses a desert comes from elsewhere, and is known. No others are made up beside it
    const dry = (p: Setting['patches'][number]): boolean => p.cover === 'river' && p.share < DRY;
    const only =
      rivers && 'zone' in s.where ? s.patches.map((p) => (dry(p) ? { ...p, share: 0 } : p)) : s.patches;
    const rules = rulesFor(t, { setting: { ...s, patches: only } } as Found);
    Object.assign(kinds, rules.kinds);
    const own = rules.settings[0]!;
    return own.to === LAST ? { ...own, to: Number.POSITIVE_INFINITY } : own;
  };
  const settings = t.settings.flatMap((s): Placed[] => {
    const { where: w } = s;
    if ('at' in w || 'box' in w) {
      const [lon, lat] = 'at' in w ? w.at : [(w.box[0] + w.box[2]) / 2, (w.box[1] + w.box[3]) / 2];
      const wide =
        'at' in w
          ? w.within
          : 111_320 *
            Math.hypot(((w.box[2] - w.box[0]) / 2) * Math.cos(lat / 57.3), (w.box[3] - w.box[1]) / 2);
      const [row, column] = [Math.floor((90 - lat) / t.zones.cell), Math.floor((lon + 180) / t.zones.cell)];
      const here = codes.country.get(numberAt(maps.country[row]!, column))!;
      const one = made(only(s, here.realm, here.half));
      return [{ ...one, where: { at: [lon, lat] as const, within: wide } }];
    }
    const chart = s.from >= NOW ? ('country' as const) : ('belts' as const);
    // those parts of the world in which the very same things live are one
    const groups = new Map<string, { readonly setting: Setting; readonly on: number[] }>();
    for (const c of codes[chart].values()) {
      if (!fits(s, c)) continue;
      // these come one by one, when somebody is near
      if (c.region && 'zone' in w) continue;
      const setting = only(s, c.realm, c.half);
      const key = JSON.stringify(setting.patches.map((p) => p.holds.map((h) => [h.kind, h.many])));
      const group = groups.get(key) ?? { setting, on: [] };
      groups.set(key, group);
      group.on.push(c.code);
    }
    return [...groups.values()].map(({ setting, on }, n) => ({
      ...made(setting),
      ...{ id: groups.size > 1 ? `${s.id}/${n}` : s.id, where: { chart, on } },
    }));
  });
  const lived = (code: number): Placed[] => {
    const c = codes.country.get(code);
    if (!people || !c?.region || !c.zone || !c.part) return [];
    const { realm, region, part, green } = c;
    const on = { zone: c.zone as Zone, realm, region, part, green, stood: stood?.get(code) };
    return t.settings
      .filter((s) => 'zone' in s.where && s.where.zone === c.zone)
      .flatMap((s) => laidThrough(people, only(s, c.realm, c.half), on))
      .map((s) => ({ ...made(s), id: `${s.id}/${code}`, where: { chart: 'country', on: [code] } }));
  };
  const sea = (chart: 'country' | 'belts'): number[] =>
    [...codes[chart].values()].filter((c) => !c.land).map((c) => c.code);
  return {
    settings,
    kinds: people ? drawnKinds(t) : kinds,
    ...(people && {
      late: {
        chart: 'country',
        on: [...codes.country.values()].filter((c) => c.region).map((c) => c.code),
        made: lived,
      },
    }),
    charts: [
      {
        ...{ name: 'country', cell: t.zones.cell, rows: maps.country, sea: sea('country') },
        ...{ from: NOW, comes: THAW },
        ...(people && rivers && { beside: { as: beside, times: GREEN.times, most: GREEN.most } }),
      },
      {
        ...{ name: 'belts', cell: t.zones.cell, rows: maps.belts, to: NOW, sea: sea('belts') },
        // it holds wholly once the ice ages begin
        ...(ages && { from: -ages.ages[0]!.ago / 2, comes: 2 * (OLDER + ages.ages[0]!.ago / 2) }),
      },
      ...(then?.charts ?? []),
    ],
    ...(coasts && {
      shores: { ...shoresOf(coasts), ...(near && { fine: near }), ...(then && { older: then.older }) },
    }),
    ...(heights && { heights }),
    ...(rivers && { rivers }),
    ...(people && towns && { towns }),
  };
}
function numberAt(row: Row, column: number): number {
  let left = column;
  for (let i = 0; i < row.length; i += 2) {
    left -= row[i + 1]!;
    if (left < 0) return row[i]!;
  }
  return 0;
}
