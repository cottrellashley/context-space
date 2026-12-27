import { type Found, middle, type Spot, settingAt, type Tables } from './find.ts';
import { along, FULL, HERD, LAND, WILD, yearly } from './share.ts';
import type { Holds, Kind, Living, Patch, Realm, Setting, Way, Zone } from './types.ts';

/** How common each way of living was in each region, and where the regions are. See tools/nature/ways.ts. */
export interface Ways {
  readonly cell: number;
  /** The years that the archaeologists were asked about. */
  readonly at: readonly number[];
  /** For each way a digit for each year: from 0, none, to 3, widespread. For cities 1 is disputed and 2 is some. */
  readonly regions: readonly (Readonly<Record<Way, string>> & { readonly name: string })[];
  readonly rows: readonly (readonly number[])[];
}
/** How much of the land was worked, how many lived on it, and where. See tools/nature/hyde.py and totals.ts. */
export interface Totals {
  readonly at: readonly number[];
  readonly regions: readonly {
    readonly name: string;
    /** How many people a square kilometre of field kept, and what share of all lived in towns. */
    readonly people: readonly number[];
    readonly town: readonly number[];
  }[];
  /** Which part each cell is in: 1 where most of a country's fields lay, 2 where there were fewer, 3 where there were hardly any. */
  readonly cell: number;
  readonly rows: readonly (readonly number[])[];
  /** What share of each part of each kind of country in a region was field and pasture. */
  readonly lands: readonly {
    readonly region: number;
    readonly zone: Zone;
    readonly part: number;
    readonly fields: readonly number[];
    readonly grazing: readonly number[];
    /** In a desert, the share of fields on the green strip along a river. */
    readonly green?: readonly number[];
  }[];
}
export interface People {
  readonly livings: readonly Living[];
  readonly ways: Ways;
  readonly totals: Totals;
  readonly kinds: readonly Pick<Kind, 'id' | 'shape'>[];
}

const WAYS: readonly Way[] = ['cities', 'farming', 'shifting', 'herding', 'foraging'];
/** What people live on, and not from. */
const HOME = new Set(['town', 'village', 'camp']);
const PLOUGHED = new Set(['field', 'orchard']);
/** How many live in a house or tent, and how many of all are out of doors at once. Ours. */
const HOUSEHOLD = 5;
const OUTSIDE = 0.15;
/** A patch that takes up less of the land than this would never be found. */
const SMALLEST = 1e-6;
/** No more of any country than this was ever built on. */
const BUILT = 0.4;
/** Ground that a field can take, so that water, rock and ice stay as they are. */
const WILD_TAKEN = new Set(['forest', 'grass', 'scrub', 'swamp', 'marsh']);

type Grid = { readonly cell: number; readonly rows: readonly (readonly number[])[] };
function numberOn({ cell, rows }: Grid, lon: number, lat: number): number {
  const row = rows[Math.min(rows.length - 1, Math.max(0, Math.floor((90 - lat) / cell)))]!;
  let left = Math.floor(((((lon + 180) % 360) + 360) % 360) / cell);
  for (let i = 0; i < row.length; i += 2) {
    left -= row[i + 1]!;
    if (left < 0) return row[i]!;
  }
  return 0;
}
/** The number of the region that a spot is in, or -1. */
export const regionAt = (w: Ways, lon: number, lat: number): number => numberOn(w, lon, lat) - 1;
/** How good for fields the land at a spot is, among all of its kind in its region: 1, 2 or 3, where 1 is the best. */
export const partAt = (t: Totals, lon: number, lat: number): number => numberOn(t, lon, lat) || 1;

type Land = Totals['lands'][number];
const known = new WeakMap<Totals, Map<string, Land>>();
function landOf(t: Totals, region: number, zone: Zone, part: number): Land | undefined {
  let all = known.get(t);
  if (!all) {
    all = new Map(t.lands.map((l) => [`${l.region} ${l.zone} ${l.part}`, l]));
    known.set(t, all);
  }
  return all.get(`${region} ${zone} ${part}`);
}

/** A kind that is there for two reasons, such as wild and as food for a herd, is one kind with as many as both. */
function once(holds: readonly Holds[]): Holds[] {
  const all = new Map<string, Holds>();
  for (const h of holds) {
    const had = all.get(h.kind);
    all.set(h.kind, had ? { kind: h.kind, many: [had.many[0] + h.many[0], had.many[1] + h.many[1]] } : h);
  }
  return [...all.values()];
}

/** Two sorts of the same cover are one, with as many of each kind as there were in both. */
function together(a: Patch, b: Patch): Patch {
  const share = a.share + b.share;
  if (!share) return a;
  const holds = new Map<string, Holds>();
  for (const p of [a, b])
    for (const h of p.holds) {
      const had = holds.get(h.kind)?.many ?? [0, 0];
      const part = p.share / share;
      holds.set(h.kind, {
        kind: h.kind,
        many: [had[0] + h.many[0] * part, had[1] + h.many[1] * part],
      });
    }
  const main = a.share >= b.share ? a : b;
  const plan = a.plan ?? b.plan;
  return { ...main, share, sure: 'guess', holds: [...holds.values()], ...(plan ? { plan } : {}) };
}

/** From when until when nothing about a region changes but by degrees. */
function era(p: People, region: string, setting: Setting, year: number): readonly [from: number, to: number] {
  const mine = p.livings.filter((l) => l.regions.includes(region));
  const holds = [...setting.patches, ...mine.flatMap((l) => l.patches)]
    .flatMap((x) => x.holds)
    .concat(mine.flatMap((l) => l.adds?.flatMap((a) => a.holds) ?? []));
  const cuts = [...p.ways.at, ...p.totals.at, ...[...mine, ...holds].flatMap((x) => [x.from, x.to])].filter(
    (y): y is number => y !== undefined && y > setting.from && y < setting.to,
  );
  return [
    Math.max(setting.from, ...cuts.filter((y) => y <= year)),
    Math.min(setting.to, ...cuts.filter((y) => y > year)),
  ];
}

/**
 * Lays how people lived over the wild country: fields and pastures take the place of some of the forest and grass, villages and
 * towns stand among them, and herds and hunters go about in what is left. A setting that was written for one spot has its people
 * already, and is given back as it is.
 *
 * What comes back holds for a stretch of time, `from` to `to`, and for all of this kind of country in this region, so it can be
 * made once and kept by its `id`.
 */
export function peopled(p: People, found: Found, s: Spot): Found {
  const { setting, zone, realm } = found;
  if (!('zone' in setting.where) || !zone) return found;
  const region = p.ways.regions[regionAt(p.ways, s.lon, s.lat)];
  if (!region) return found;
  const span = era(p, region.name, setting, s.year);
  const own = laid(p, setting, {
    ...{ zone, realm, region: region.name, part: partAt(p.totals, s.lon, s.lat) },
    ...{ span, year: s.year },
  });
  return { ...found, setting: own };
}

/** A kind of country in one region, for a stretch of time. `year` is the one whose crops, houses and people it has. */
export interface Stretch {
  readonly zone: Zone;
  readonly realm?: Realm | undefined;
  readonly region: string;
  readonly span: readonly [from: number, to: number];
  readonly year: number;
  /** How good it is for fields, as `partAt` says. */
  readonly part: number;
  /** Whether it is the green strip along a river in a desert. */
  readonly green?: boolean | undefined;
}
/** The shape of each kind, and how many things of some shapes there are on a square kilometre of a patch. */
function countsOf({ kinds }: People) {
  const shape = new Map(kinds.map((k) => [k.id, k.shape]));
  const count = (holds: readonly Holds[], of: readonly string[]): number =>
    holds.reduce((a, h) => a + (of.includes(shape.get(h.kind) ?? '') ? middle(h.many) : 0), 0);
  return [shape, count] as const;
}
/** The same for a whole stretch of time at once. */
export function laid(p: People, setting: Setting, on: Stretch): Setting {
  const { zone, realm, year } = on;
  const [from, to] = on.span;
  const nth = p.ways.regions.findIndex((r) => r.name === on.region);
  const region = p.ways.regions[nth]!;
  const best = (from + to) / 2;
  const own: Patch[] = [];
  const adds: { to: ReadonlySet<string>; holds: readonly Holds[] }[] = [];
  const said: string[] = [];
  const sources = new Set([...setting.sources, 'stephens-2019', 'hyde-2023']);
  let worked = 0;
  const here = (h: Holds): boolean =>
    year >= (h.from ?? Number.NEGATIVE_INFINITY) &&
    year < (h.to ?? Number.POSITIVE_INFINITY) &&
    (!h.only || h.only.includes(region.name)) &&
    !h.not?.includes(region.name) &&
    (!h.in || !realm || h.in.includes(realm));
  const total = p.totals.regions[nth]!;
  const now = (of: readonly number[]): number => along(p.totals.at, of, best);
  const digits = (way: Way, of: readonly number[]): number => yearly(p.ways.at, region[way], best, of);
  const land = landOf(p.totals, nth, on.green ? 'desert' : zone, on.part);
  const none = [0];
  const fields = now((on.green ? land?.green : land?.fields) ?? none);
  const grazing = on.green ? 0 : now(land?.grazing ?? none);
  const town = now(total.town);
  const settled = digits('farming', LAND.farming) || (digits('shifting', LAND.shifting) ? 0 : 1);
  const steady = settled / (settled + digits('shifting', LAND.shifting) / 3);
  const living = new Map(
    WAYS.flatMap((way) => {
      const l = p.livings.find(
        (x) => x.way === way && x.regions.includes(region.name) && x.from <= year && year < x.to,
      );
      return l && digits(way, [0, 1, 1, 1]) > 0 ? [[way, l] as const] : [];
    }),
  );
  // where one way has nobody to live it here, the others have its share
  const farmed = {
    farming: living.has('shifting') ? steady : 1,
    shifting: living.has('farming') ? 1 - steady : 1,
  };
  /** The people of each way for each square kilometre of this country, before some of them are counted in towns. */
  const each = now(total.people);
  const folk: Record<Way, number> = {
    farming: living.has('farming') ? each * fields * farmed.farming : 0,
    shifting: living.has('shifting') ? each * fields * farmed.shifting : 0,
    herding: living.has('herding') ? each * grazing * HERD : 0,
    foraging: living.has('foraging') ? each * WILD[zone] * digits('foraging', FULL) : 0,
    cities: 0,
  };
  // a town needs fields round it, and has none where all live from their herds
  if (living.has('cities') && fields)
    for (const way of ['farming', 'shifting', 'herding'] as const) {
      folk.cities += folk[way] * town;
      folk[way] *= 1 - town;
    }
  const [shape, count] = countsOf(p);
  for (const [way, l] of living) {
    if (!folk[way]) continue;
    const list = l.patches.map((q) => ({ ...q, holds: q.holds.filter(here) }));
    const of = (set: ReadonlySet<string>) => list.reduce((a, q) => a + (set.has(q.cover) ? q.share : 0), 0);
    const [ploughed, homes] = [of(PLOUGHED), of(HOME)];
    const used =
      way === 'herding' ? grazing : way === 'farming' || way === 'shifting' ? fields * farmed[way] : 0;
    const base = way === 'herding' ? 1 - homes : ploughed;
    const roofs = list.reduce(
      (a, q) => a + (HOME.has(q.cover) ? (q.share / homes) * count(q.holds, ['house', 'tent']) : 0),
      0,
    );
    const built = roofs ? Math.min(BUILT, folk[way] / HOUSEHOLD / roofs) : 0;
    const mine = list.map((q) => ({
      ...q,
      share: HOME.has(q.cover) ? (q.share / homes) * built : base > 0 ? (q.share / base) * used : 0,
    }));
    const more = (l.adds ?? []).map((a) => ({ to: new Set<string>(a.to), holds: a.holds.filter(here) }));
    const out =
      mine.reduce((a, q) => a + q.share * count(q.holds, ['person']), 0) +
      more.reduce(
        (a, m) =>
          a +
          setting.patches.reduce((b, q) => b + (m.to.has(q.cover) ? q.share : 0), 0) *
            count(m.holds, ['person']),
        0,
      );
    const crowd = out ? (folk[way] * OUTSIDE) / out : 0;
    // animals and boats of the wild land go with how common the way of living is, and people with how many there were
    const common = way === 'herding' || way === 'foraging' ? digits(way, FULL) : 1;
    const thin = (holds: readonly Holds[], rest: number): Holds[] =>
      holds.map((h) => {
        const by = shape.get(h.kind) === 'person' ? crowd : rest;
        return { ...h, many: [h.many[0] * by, h.many[1] * by] };
      });
    for (const q of mine) {
      if (q.share < SMALLEST) continue;
      own.push({ ...q, holds: thin(q.holds, 1) });
      worked += q.share;
    }
    for (const m of more) adds.push({ to: m.to, holds: thin(m.holds, common) });
    said.push(l.say);
    for (const x of l.sources) sources.add(x);
  }
  if (!own.length)
    return {
      ...setting,
      id: `${setting.id}/${region.name}/${from}`,
      from,
      to,
      comes: to - from,
      patches: setting.patches.map((q) => ({ ...q, holds: once(q.holds) })),
    };
  // the land that is worked comes out of the wild land that could be worked
  const could = setting.patches.reduce((a, q) => a + (WILD_TAKEN.has(q.cover) ? q.share : 0), 0);
  const taken = could ? Math.min(0.95, worked / could) : 0;
  const cut = could ? (could * taken) / worked : 0;
  const wild = setting.patches.map((q) => {
    const more = adds.filter((a) => a.to.has(q.cover)).flatMap((a) => a.holds);
    const share = WILD_TAKEN.has(q.cover) ? q.share * (1 - taken) : q.share;
    return { ...q, share, holds: [...q.holds, ...more] };
  });
  const patches: Patch[] = [];
  // the small ones choose their spot first, or there would be none left for them
  for (const q of [
    ...own.map((o) => ({ ...o, share: o.share * cut })).sort((a, b) => a.share - b.share),
    ...wild,
  ]) {
    const k = patches.findIndex((o) => o.cover === q.cover);
    if (k < 0) patches.push(q);
    else if (own.some((o) => o.cover === q.cover)) patches[k] = together(patches[k]!, q);
    else patches.push(q);
  }
  // water stays first, and what covers most comes last and takes what is left
  const rank = (q: Patch): number => (q.cover === 'river' || q.cover === 'sea' ? -1 : q.share);
  patches.sort((a, b) => rank(a) - rank(b));
  return {
    ...setting,
    id: `${setting.id}/${region.name}/${from}`,
    name: region.name,
    say: living.get(WAYS.reduce((a, b) => (folk[b] > folk[a] ? b : a)))?.say ?? setting.say,
    sure: 'guess',
    sources: [...sources],
    note: `How people plausibly lived, from what archaeologists said of the region. ${said.join(' ')}`,
    from,
    to,
    best,
    comes: to - from,
    patches: patches.map((q, i) => ({ ...q, holds: once(q.holds), rank: i + 1 })),
  };
}

/**
 * What was there with its people, and what came before it and after it, in order. Give all of them to `rulesFor`, since a wood
 * turns to field a spot at a time, and until it does the spot is as it was.
 */
export function peopledAround(t: Tables, p: People, s: Spot): Found[] {
  const at = (year: number): Found | undefined => {
    const spot = { ...s, year };
    const found = settingAt(t, spot);
    return found && peopled(p, found, spot);
  };
  const now = at(s.year);
  if (!now) return [];
  const [before, after] = [at(now.setting.from - 0.5), at(now.setting.to)];
  return [before, now, after].filter((f): f is Found => !!f);
}

/**
 * Where the last 11,700 years are cut when the whole Earth is made at once. Each stretch has the crops and houses of its middle,
 * so they are cut where people came to live in another way in the most regions, such as in 640, when the first mosques were
 * built. The years in which there were any still count, so that no horse is in America before 1493.
 */
const STRETCHES = [
  -9700, -9000, -8000, -6100, -4200, -2600, -1500, -1000, -20, 640, 1100, 1550, 1700, 1820, 1870, 1920, 1950,
  1985, 2026,
];
/** Fewer than this many on a square kilometre make no difference. */
const LEAST = 0.01;
/** Two stretches in which the land and the people were much the same are one. */
const alike = (a: Setting, b: Setting): boolean => {
  if (a.patches.length !== b.patches.length) return false;
  return a.patches.every((q) => {
    const other = b.patches.find((o) => o.cover === q.cover);
    return (
      !!other &&
      (Math.abs(q.share - other.share) < 0.01 || Math.abs(Math.log(q.share / other.share)) < 0.4) &&
      q.holds.length === other.holds.length &&
      q.holds.every((h, i) => {
        const o = other.holds[i]!;
        return (
          h.kind === o.kind && Math.abs(Math.log((middle(h.many) + LEAST) / (middle(o.many) + LEAST))) < 1.2
        );
      })
    );
  });
};
/**
 * Gives a setting the ground that a town stands on, if it has none. A city that is known can stand where there were too few towns
 * to come upon one by chance, so nothing else is made of this. Its houses are those of the cities there that are nearest in time.
 */
export function withTown(p: People, setting: Setting, region: string, year: number): Setting {
  if (setting.patches.some((q) => q.cover === 'town')) return setting;
  const off = ({ from, to }: Living): number => Math.max(0, from - year, year - to);
  const [living] = p.livings
    .filter((l) => l.way === 'cities' && l.regions.includes(region))
    .sort((a, b) => off(a) - off(b));
  const town = living?.patches.find((q) => q.cover === 'town');
  if (!town) return setting;
  const here = (h: Holds): boolean =>
    (!h.only || h.only.includes(region)) &&
    !h.not?.includes(region) &&
    (h.from ?? -Infinity) <= year &&
    year < (h.to ?? Infinity);
  const [shape, count] = countsOf(p);
  const all = town.holds.filter(here);
  const out = count(all, ['person']);
  const crowd = out ? (count(all, ['house', 'tent']) * HOUSEHOLD * OUTSIDE) / out : 0;
  const holds = all.map((h) =>
    shape.get(h.kind) === 'person' ? { ...h, many: [h.many[0] * crowd, h.many[1] * crowd] as const } : h,
  );
  // water stays first, and what takes the rest last
  const first = setting.patches.filter((q) => q.cover === 'river' || q.cover === 'sea').length;
  const patches = [
    ...setting.patches.slice(0, first),
    { ...town, share: 0, holds: once(holds) },
    ...setting.patches.slice(first),
  ].map((q, i) => ({ ...q, rank: i + 1 }));
  return { ...setting, patches, sources: [...new Set([...setting.sources, ...living!.sources])] };
}
/**
 * A kind of country in one region, once for each stretch of time. Where a known town stood from one year to another, each stretch
 * that can be seen in that time has the ground for it.
 */
export function laidThrough(
  p: People,
  setting: Setting,
  on: Omit<Stretch, 'span' | 'year'> & { readonly stood?: readonly [from: number, to: number] | undefined },
): Setting[] {
  const out: Setting[] = [];
  STRETCHES.slice(1).forEach((end, i) => {
    const [from, to] = [Math.max(setting.from, STRETCHES[i]!), Math.min(setting.to, end)];
    if (from >= to) return;
    const next = laid(p, setting, { ...on, span: [from, to], year: (from + to) / 2 });
    const last = out.at(-1);
    if (last && alike(last, next)) out[out.length - 1] = { ...last, to, comes: to - last.from };
    else out.push(next);
  });
  const { stood } = on;
  if (!stood) return out;
  return out.map((s, i) => {
    // the land turns a spot at a time, so some of it is as it was until the next stretch has wholly come
    const next = out[i + 1];
    const [first, last] = [s.from - (s.comes ?? 0) / 2, next ? next.from + (next.comes ?? 0) / 2 : s.to];
    return stood[0] < last && stood[1] > first ? withTown(p, s, on.region, (s.from + s.to) / 2) : s;
  });
}
