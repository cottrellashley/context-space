import { type Found, oceanAt, rulesFor, type Tables, type Zones } from './find.ts';
import type { Holds, Realm, Setting } from './types.ts';

/** From here on today's map of the kinds of country holds. Before that a spot goes by how far north it lies. */
const NOW = -9700;
const LAST = 2026;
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

/** A number on one of the two maps, and what it stands for. */
interface Code {
  readonly code: number;
  readonly land: boolean;
  readonly zone?: string;
  /** Degrees from the equator, from and to. */
  readonly belt: readonly [number, number];
  readonly realm?: Realm;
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
function mapsOf(z: Zones) {
  const codes = { country: new Map<number, Code>(), belts: new Map<number, Code>() };
  const maps = { country: [] as Row[], belts: [] as Row[] };
  const put = (row: Row, code: number): void => {
    if (row.at(-2) === code) row[row.length - 1]!++;
    else row.push(code, 1);
  };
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
        const a = south + (land ? own : sea);
        const b = south + (land ? 1000 + step * 10 + (own % 10) : 2000 + step * 10);
        put(country, a);
        put(belts, b);
        const wide = Math.floor(off / 30) * 30;
        if (!codes.country.has(a))
          codes.country.set(a, {
            ...{ code: a, land, half, belt: [wide, wide + 30] as const, realm },
            ...(land ? { zone: z.zones[Math.floor(own / 10)]! } : {}),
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
  return { codes, maps };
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
 * those lines run, and without them wherever the cells of the map do.
 */
export function wholeEarth(t: Tables, coasts?: Coasts) {
  const { codes, maps } = mapsOf(t.zones);
  const kinds: Rules['kinds'] = {};
  const made = (setting: Setting) => {
    const rules = rulesFor(t, { setting } as Found);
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
  const sea = (chart: 'country' | 'belts'): number[] =>
    [...codes[chart].values()].filter((c) => !c.land).map((c) => c.code);
  return {
    settings,
    kinds,
    charts: [
      { name: 'country', cell: t.zones.cell, rows: maps.country, from: NOW, sea: sea('country') },
      { name: 'belts', cell: t.zones.cell, rows: maps.belts, to: NOW, sea: sea('belts') },
    ],
    ...(coasts && { shores: shoresOf(coasts) }),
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
