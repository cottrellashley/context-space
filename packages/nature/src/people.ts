import { type Found, middle, type Spot, settingAt, type Tables } from './find.ts';
import { along, FULL, GRAZED, HERD, LAND, MOST, WILD, yearly } from './share.ts';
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
/** What was known of whole parts of the world, shared out among the regions. See tools/nature/totals.ts. */
export interface Totals {
  readonly at: readonly number[];
  readonly regions: readonly {
    readonly name: string;
    /** How much of the land that could be ploughed, and that could be grazed, was. */
    readonly fields: readonly number[];
    readonly grazing: readonly number[];
    /** How many people a square kilometre of field kept, and what share of all lived in towns. */
    readonly people: readonly number[];
    readonly town: readonly number[];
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
/**
 * In a region that is all desert, so many times as much of the wet land is under the plough, on top of what the whole region
 * has, up to so much of it. That comes to about two thirds for Egypt in the Middle Ages. Ours.
 */
const [WATERED, FILLED] = [8, 0.85];
/** Ground that a field can take, so that water, rock and ice stay as they are. */
const WILD_TAKEN = new Set(['forest', 'grass', 'scrub', 'swamp', 'marsh']);

/** The number of the region that a spot is in, or -1. */
export function regionAt(w: Ways, lon: number, lat: number): number {
  const row = w.rows[Math.min(w.rows.length - 1, Math.max(0, Math.floor((90 - lat) / w.cell)))]!;
  let left = Math.floor(((((lon + 180) % 360) + 360) % 360) / w.cell);
  for (let i = 0; i < row.length; i += 2) {
    left -= row[i + 1]!;
    if (left < 0) return row[i]! - 1;
  }
  return -1;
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
  return { ...found, setting: laid(p, setting, { zone, realm, region: region.name, span, year: s.year }) };
}

/** A kind of country in one region, for a stretch of time. `year` is the one whose crops, houses and people it has. */
export interface Stretch {
  readonly zone: Zone;
  readonly realm?: Realm | undefined;
  readonly region: string;
  readonly span: readonly [from: number, to: number];
  readonly year: number;
  /** How much of the land in that region is desert, from 0 to 1. */
  readonly dry?: number | undefined;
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
  const sources = new Set([...setting.sources, 'stephens-2019', 'hyde-2017']);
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
  const [fields, grazing, town] = [
    // where most of the land is dry, whoever farms does so by the water
    Math.min(FILLED, now(total.fields) * (zone === 'wet-grass' ? 1 + WATERED * (on.dry ?? 0) : 1)) *
      MOST[zone],
    now(total.grazing) * GRAZED[zone],
    now(total.town),
  ];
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
  if (living.has('cities'))
    for (const way of ['farming', 'shifting', 'herding'] as const) {
      folk.cities += folk[way] * town;
      folk[way] *= 1 - town;
    }
  const shape = new Map(p.kinds.map((k) => [k.id, k.shape]));
  const count = (holds: readonly Holds[], of: readonly string[]): number =>
    holds.reduce((a, h) => a + (of.includes(shape.get(h.kind) ?? '') ? middle(h.many) : 0), 0);
  for (const [way, l] of living) {
    if (!folk[way]) continue;
    const list = l.patches.map((q) => ({ ...q, holds: q.holds.filter(here) }));
    const of = (set: ReadonlySet<string>) => list.reduce((a, q) => a + (set.has(q.cover) ? q.share : 0), 0);
    const [ploughed, homes] = [of(PLOUGHED), of(HOME)];
    const land =
      way === 'herding' ? grazing : way === 'farming' || way === 'shifting' ? fields * farmed[way] : 0;
    const base = way === 'herding' ? 1 - homes : ploughed;
    const roofs = list.reduce(
      (a, q) => a + (HOME.has(q.cover) ? (q.share / homes) * count(q.holds, ['house', 'tent']) : 0),
      0,
    );
    const built = roofs ? Math.min(BUILT, folk[way] / HOUSEHOLD / roofs) : 0;
    const mine = list.map((q) => ({
      ...q,
      share: HOME.has(q.cover) ? (q.share / homes) * built : base > 0 ? (q.share / base) * land : 0,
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
 * and the years in which there were any still count, so that no horse is in America before 1493.
 */
const STRETCHES = [
  -9700, -8000, -6500, -5000, -3500, -2000, -1000, 0, 500, 1000, 1493, 1700, 1800, 1850, 1900, 1950, 1985,
  2026,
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
/** A kind of country in one region, once for each stretch of time. */
export function laidThrough(
  p: People,
  setting: Setting,
  on: Pick<Stretch, 'zone' | 'realm' | 'region' | 'dry'>,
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
  return out;
}
