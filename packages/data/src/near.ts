import {
  fromGlobe,
  type Globe,
  type Moment,
  order,
  type Role,
  SECONDS,
  secondsLater,
  type Vec3,
} from '@hkp/contract';
import type { Block, Loaded, Look } from './block.ts';
import { GAPS, type Gap, type Kept, ROLES, type SetAbout, type Sort } from './files.ts';
import { outside } from './outline.ts';
import { sayFar, sayNumber, sayYears } from './say.ts';
import { secondsFrom, unwritten } from './times.ts';

/**
 * What lies near an event, whoever wrote it down. Nearness is a place, a size and a date, and nothing else. That two
 * things are near each other says nothing about whether the one had to do with the other, and no word here says so.
 */
export interface Near {
  readonly pack: number;
  readonly key: number;
  readonly sort: Sort;
  readonly about: SetAbout;
  readonly role: Role;
  /** Metres from the middle of the view to the nearest part of it, and 0 inside it. */
  readonly far: number;
  /** Years from the date. Below 0 it is before it, and 0 if the date lies in it. */
  readonly gap: number;
  /** How far it reaches, in metres from its middle. */
  readonly radius: number;
  /** The place that it lies in, if that has an outline. */
  readonly area?: string;
  readonly from: Moment;
  readonly to: Moment;
  /** Whether it was there for certain at the date. Otherwise it may have been. */
  readonly sure: boolean;
  readonly value?: number;
  /** Why there is no value, where there should be one. */
  readonly missing?: Gap;
  /** The widest view in which it is seen. What matters more is seen from further off. */
  readonly rank: number;
  /** From 0 to 1. */
  readonly near: number;
}

/** Where a piece is at a date, along the axes of its frame. */
export function whereAt({ head, columns: c }: Loaded, i: number, when: Moment): Vec3 {
  const at = (d: number): number => {
    const a = c.place[i * 3 + d]!;
    if (!c.by) return a + head.middle[d]!;
    const [from, to, date] = [c.since[i]!, c.until[i]!, secondsFrom(head.epoch, when)];
    const part = to > from ? Math.min(1, Math.max(0, (date - from) / (to - from))) : 0;
    return a + (c.by[i * 3 + d]! - a) * part + head.middle[d]!;
  };
  return [at(0), at(1), at(2)];
}

/**
 * How near one piece is to a view. It is 1 for what is at the same place, of the same size and at the same time, and
 * goes down smoothly with each of the three.
 */
export function nearness(view: Look, far: number, gap: number, radius: number): number {
  const place = far / (view.across / 2);
  const time = gap / (view.stretch || 1);
  // what fills a country says less about one town in it than what fills the town
  const size = Math.max(0, Math.log2(Math.max(1, (2 * radius) / view.across))) / 4;
  return 1 / (1 + place * place + time * time + size * size);
}

export interface Group {
  readonly about: SetAbout;
  readonly kind: string;
  readonly best: readonly Near[];
  /** How many there are within the view and the stretch. */
  readonly count: number;
}

/** Whether a piece is there at a date. It is there when it begins, and no longer when it ends. */
export function isAt({ head, columns: c }: Loaded, i: number, when: Moment): boolean {
  const date = secondsFrom(head.epoch, when);
  return c.since[i]! <= date && date < c.until[i]!;
}

/**
 * Years from a date to a stretch, all of them told in seconds. The end of a stretch is the beginning of the next, and
 * belongs to that one.
 */
function gapOf(from: number, to: number, date: number): number {
  if (date < from) return (from - date) / SECONDS;
  return date >= to && to > from ? Math.min((to - date) / SECONDS, -1e-9) : 0;
}

const apart = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** How far it is over the ground of a globe, when the straight way through it is known. */
const overGround = ({ radii }: Globe, straight: number): number =>
  radii ? 2 * radii[0] * Math.asin(Math.min(1, straight / (2 * radii[0]))) : straight;

/**
 * The nearest things from each set, with the set that comes closest first. Many things of one set are always near each
 * other. It is things of different sets that are worth seeing side by side.
 */
export async function near(
  block: Block,
  frame: Globe,
  view: Look,
  { each = 3 } = {},
): Promise<readonly Group[]> {
  const tiles = await block.reach(view);
  // by the balls that hold them first, which needs nothing more to be fetched
  const close: { t: Loaded; i: number; far: number; gap: number; area?: string }[] = [];
  await Promise.all(
    tiles.map(async (t) => {
      const { columns: c, head } = t;
      const areas = c.area && (await block.words(t)).areas;
      const date = secondsFrom(head.epoch, view.when);
      for (let i = 0; i < head.count; i++) {
        const gap = gapOf(c.since[i]!, c.until[i]!, date);
        const straight = apart(whereAt(t, i, view.when), view.at);
        const far = Math.max(0, overGround(frame, straight) - (c.radius?.[i] ?? 0));
        if (Math.abs(gap) > view.stretch || far > view.across / 2) continue;
        if (c.widestOf[i]! < view.across || (c.closestOf?.[i] ?? 0) > view.across) continue;
        const area = areas?.[c.area![i]! - 1];
        close.push({ t, i, far, gap, ...(area && { area }) });
      }
    }),
  );
  // then by their outlines, each asked once however many things lie in it
  const [lon, lat] = frame.radii ? fromGlobe(view.at, frame.radii) : [0, 0];
  const toArea = new Map<string, number>();
  await Promise.all(
    [...new Set(close.flatMap((n) => n.area ?? []))].map(async (id) => {
      const outline = await block.outline(id);
      if (outline) toArea.set(id, outside(outline, lon, lat));
    }),
  );
  const groups = new Map<string, { about: SetAbout; kind: string; all: Map<string, Near> }>();
  for (const { t, i, far: least, gap, area } of close) {
    const far = (area === undefined ? undefined : toArea.get(area)) ?? least;
    if (far > view.across / 2) continue;
    const { columns: c, head } = t;
    const radius = c.radius?.[i] ?? 0;
    const [sort, about] = [block.sortOf(t.line), await block.aboutOf(t.line)];
    const id = `${sort.set}|${sort.kind}`;
    let g = groups.get(id);
    if (!g) {
      g = { about, kind: sort.kind, all: new Map() };
      groups.set(id, g);
    }
    const [since, until, date] = [c.since[i]!, c.until[i]!, secondsFrom(head.epoch, view.when)];
    const [first, last] = c.surely ? [c.surely[i * 2]!, c.surely[i * 2 + 1]!] : [since, until];
    const at = (seconds: number): Moment => secondsLater({ day: head.epoch, second: 0 }, seconds);
    const found: Near = {
      ...{ pack: t.pack, key: c.key[i]!, sort, about, role: ROLES[c.role?.[i] ?? 0]! },
      ...{ far, gap, radius, from: at(since), to: at(until) },
      sure: gap !== 0 || (first <= date && date < last),
      ...{ rank: c.widestOf[i]!, near: nearness(view, far, gap, radius), ...(area && { area }) },
      ...(c.value && !Number.isNaN(c.value[i]!) && { value: c.value[i]! }),
      ...(c.gap?.[i] && { missing: GAPS[c.gap[i]! - 1]! }),
    };
    const name = `${t.pack}/${found.key}`;
    if (found.near > (g.all.get(name)?.near ?? -1)) g.all.set(name, found);
  }
  return [...groups.values()]
    .map(({ about, kind, all }): Group => {
      const best = [...all.values()].sort(
        (a, b) => b.near - a.near || (b.value ?? 0) - (a.value ?? 0) || b.rank - a.rank,
      );
      return { about, kind, best: best.slice(0, each), count: best.length };
    })
    .sort((a, b) => b.best[0]!.near - a.best[0]!.near);
}

/** How near something is, in words. They speak of place and time, and of nothing else. */
export function sayNear({ far, gap, radius, sure }: Near, view: Look): string {
  const at =
    radius > view.across * 2 ? 'all around here' : far > view.across / 1000 ? `${sayFar(far)} away` : 'here';
  const place = sure ? at : `perhaps ${at}`;
  // less than half an hour is not worth a word
  if (Math.abs(gap) * SECONDS < 1800) return place;
  return `${place}, ${sayYears(Math.abs(gap))} ${gap < 0 ? 'before' : 'after'}`;
}

/** What was counted, in words, or why there is no number. Nothing where nothing is counted. */
export function sayValue({ sort: { of }, value, missing }: Pick<Near, 'sort' | 'value' | 'missing'>): string {
  if (!of) return '';
  if (value !== undefined) return `${sayNumber(value)}${of.unit ?? ''} ${of.name}`;
  return missing === 'withheld' ? 'the source withholds the number' : 'the number is not known';
}

/** What a record counted at a date, or at the last count before it. */
export function valueAt(
  { values }: Kept,
  when: Moment,
): readonly [from: Moment, to: Moment, value: number | null] | undefined {
  const last = values?.steps.findLast((s) => order(unwritten(s[0], -1), when) <= 0);
  return last && [unwritten(last[0], -1), unwritten(last[1], 1), last[2]];
}
