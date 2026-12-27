import { drawnKinds, type Found, oceanAt, rulesFor, type Tables, type Zones } from './find.ts';
import type { heightsOf } from './heights.ts';
import { laidThrough, type People, regionAt } from './people.ts';
import type { riversOf } from './rivers.ts';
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
/** The numbers on the older map are for steps of so many degrees. */
const STEP = 5;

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
  readonly people?: People;
  readonly heights?: ReturnType<typeof heightsOf>;
  readonly rivers?: ReturnType<typeof riversOf>;
}

/** A number on one of the two maps, and what it stands for. */
interface Code {
  readonly code: number;
  readonly land: boolean;
  readonly zone?: string;
  /** Degrees from the equator, from and to. */
  readonly belt: readonly [number, number];
  readonly realm?: Realm;
  /** Which of the regions that archaeologists were asked about it is in, and how much of the land there is desert. */
  readonly region?: string;
  readonly dry?: number;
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
  // with people on it, a kind of country has a number of its own in each region, and those begin after all the others
  const pairs = new Map<string, number>();
  const pair = (own: number, region: number): number => {
    const key = `${own} ${region}`;
    const code = pairs.get(key) ?? PEOPLED + pairs.size;
    pairs.set(key, code);
    return code;
  };
  const deserts = z.zones.indexOf(GREEN.from);
  const lands = new Map<number, [all: number, dry: number]>();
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
        const a = region ? pair(south + own, n) : south + (land ? own : sea);
        if (region) {
          const [all, dry] = lands.get(n) ?? [0, 0];
          lands.set(n, [all + 1, dry + +(Math.floor(own / 10) === deserts)]);
        }
        const b = south + (land ? 1000 + step * 10 + (own % 10) : 2000 + step * 10);
        put(country, a);
        put(belts, b);
        const wide = Math.floor(off / 30) * 30;
        if (!codes.country.has(a))
          codes.country.set(a, {
            ...{ code: a, land, half, belt: [wide, wide + 30] as const, realm },
            ...(land ? { zone: z.zones[Math.floor(own / 10)]! } : {}),
            ...(region ? { region } : {}),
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
  // each desert in a region has a strip of green along its rivers, which may be on the map by itself as well
  const beside: Record<number, number> = {};
  const wet = z.zones.indexOf(GREEN.to) * 10;
  for (const [key, code] of [...pairs]) {
    const [own, n] = key.split(' ').map(Number) as [number, number];
    const south = own >= 5000 ? 5000 : 0;
    if (Math.floor((own - south) / 10) !== deserts) continue;
    const green = pair(south + wet + (own % 10), n);
    beside[code] = green;
    if (!codes.country.has(green))
      codes.country.set(green, { ...codes.country.get(code)!, code: green, zone: GREEN.to });
  }
  for (const [key, code] of pairs) {
    const [all, dry] = lands.get(Number(key.split(' ')[1]))!;
    codes.country.set(code, { ...codes.country.get(code)!, dry: dry / all });
  }
  return { codes, maps, beside };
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
 * those lines run, and without them wherever the cells of the map do. With `heights` it lies as high as it really does, and with
 * `rivers` the great ones run where they are.
 *
 * With `people` the last 11,700 years have fields, villages and towns, as they plausibly were in each region. That is about 7,000
 * settings, which is too many to make at once. So `settings` then has only the others, and `late` makes the dozen that the map
 * `country` has under one number when somebody comes near, in about two thousandths of a second.
 */
export function wholeEarth(t: Tables, { coasts, people, heights, rivers }: More = {}) {
  const { codes, maps, beside } = mapsOf(t.zones, people);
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
    if (!people || !c?.region || !c.zone) return [];
    const on = { zone: c.zone as Zone, realm: c.realm, region: c.region, dry: c.dry };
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
      { name: 'belts', cell: t.zones.cell, rows: maps.belts, to: NOW, sea: sea('belts') },
    ],
    ...(coasts && { shores: shoresOf(coasts) }),
    ...(heights && { heights }),
    ...(rivers && { rivers }),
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
