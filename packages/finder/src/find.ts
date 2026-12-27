import type { Atlas, Leaf } from './atlas.ts';
import { between, chord, EARTH, x, y, z } from './ball.ts';
import { away } from './box.ts';
import { Change } from './change.ts';
import { bitOf, type LonLat, most, type Sort, type Table } from './mark.ts';
import { AFTER, BEFORE, byPlace, byTime, EDGE, ease, upTo } from './rule.ts';

/** Where somebody looks, when, and how closely. */
export interface View {
  /** The middle of what is seen. */
  readonly at: LonLat;
  /** How wide the view is, in metres. */
  readonly across: number;
  /** How far from the middle anything can be seen, in metres along the ground. */
  readonly reach: number;
  readonly year: number;
  /** How long a time the view is about, in years on either side of the date. `Change.stretch` says how long that should be. */
  readonly stretch: number;
  /** The date that will have been reached in a moment, so that what is needed there can be fetched. */
  readonly soon?: number;
  /** Only what is at least one of these, by its type, its kind or its tags. Left out, everything. */
  readonly tags?: readonly string[] | undefined;
  /** Records that are to be shown whatever their type and importance, if they are here now. */
  readonly held?: ReadonlySet<string>;
  /** How many can be shown at once. */
  readonly room: number;
}

/** A mark that is worth showing now. It is the same object for as long as its sheet is kept. */
export interface Found {
  readonly id: string;
  readonly name: string;
  readonly sort: Sort;
  readonly more: string;
  readonly atlas: Atlas;
  readonly from: number;
  readonly to: number;
  /** The widest view, in metres, and the longest stretch of time, in years, in which it matters. */
  readonly across: number;
  readonly over: number;
  /** Where it is, on the ground, and how large in what its sort is counted in. That is 0 if nobody knows. */
  at: LonLat;
  size: number;
  /** From 0 to 1. It rises and falls smoothly with the date, the place and the width of the view. */
  strength: number;
}

/** One mark that a view could show: how much it matters, as a power of 2, and how strongly it is there. */
interface Seen {
  readonly leaf: Leaf;
  readonly i: number;
  readonly much: number;
  readonly part: number;
  /** Something else tells of the same thing, and has the room for it. */
  readonly told?: boolean;
}
/** How much more something has to matter than the least that has room, to be shown in full. As a power of 2. */
const SOFT = 0.5;
const HELD = 99;
/** How many sheets may be on their way at a time, and how many are kept. */
const AT_ONCE = 6;
const KEEP = 160;
/** How many changes that are only just worth showing make as much as one great event. */
const SMALL = 8;
const GREAT = Math.log2(SMALL);
/** Time waits for so many of all that comes in a view: those that matter most. */
const WAITS = 20;
/** The years in a second at which there is time to see something, as a part of the longest stretch that it is worth showing in. */
const SLOWLY = 0.013;
/**
 * What it counts for that somebody goes a quarter of the way across the view. It is little, because the clock should not go
 * by hours for one man on a horse. A reader who goes along with somebody has a clock of their own.
 */
const WAY = 0.15;

/** A little of its own for each mark, so that of many that matter the same there is always a first. */
const luck = (leaf: Leaf, i: number): number =>
  ((Math.imul(leaf.number * 512 + i, 0x9e3779b1) >>> 0) / 2 ** 32) * 0.25;

/**
 * Finds what is worth showing in a view, out of any number of records, and fetches what it needs for that. It never waits:
 * it answers from what it has, and what comes later fades in.
 */
export class Finder {
  readonly atlases: Atlas[] = [];
  readonly #shown = new WeakMap<Table, (Found | undefined)[]>();
  /** Where the marks of each record are, for the sheets that are here. */
  readonly #ids = new Map<string, { leaf: Leaf; i: number }[]>();
  readonly #now: () => number;
  readonly #radius: number;
  readonly #left = new Set<string>();
  #coming = 0;
  #kept: Leaf[] = [];
  /** Goes up by one whenever a sheet comes, so that whoever keeps an answer can tell that it is out of date. */
  version = 0;

  /** `radius` is that of the ball that everything lies on, in metres. */
  constructor(now: () => number = () => performance.now() / 1000, radius = EARTH) {
    this.#now = now;
    this.#radius = radius;
  }

  add(atlas: Atlas): void {
    this.atlases.push(atlas);
    for (const leaf of atlas.leaves) if (leaf.marks) this.#learn(leaf);
    this.version++;
  }

  /**
   * Leaves out what these did, because something better tells of them. What only counts how large they were is still found,
   * for whatever that is, and takes no room.
   */
  leave(ids: Iterable<string>): void {
    for (const id of ids) {
      this.#left.add(id);
      for (const { leaf, i } of this.#ids.get(id) ?? []) leave(leaf.marks!, i);
    }
    this.version++;
  }
  /** How large something is at a date, in what its sort is counted in. It is 0 if nobody knows. */
  size(id: string, year: number): number {
    for (const { leaf, i } of this.#ids.get(id) ?? []) {
      const t = leaf.marks!;
      const size = year >= t.from[i]! && year <= t.to[i]! && sizeOf(t, i, year);
      if (size) return size;
    }
    return 0;
  }

  #learn(leaf: Leaf): void {
    const t = leaf.marks!;
    for (let i = 0; i < t.count; i++) {
      if (this.#left.has(t.id(i))) leave(t, i);
      const list = this.#ids.get(t.id(i));
      if (list) list.push({ leaf, i });
      else this.#ids.set(t.id(i), [{ leaf, i }]);
    }
  }
  #forget(leaf: Leaf): void {
    const t = leaf.marks!;
    for (let i = 0; i < t.count; i++) {
      const rest = this.#ids.get(t.id(i))?.filter((x) => x.leaf !== leaf);
      if (rest?.length) this.#ids.set(t.id(i), rest);
      else this.#ids.delete(t.id(i));
    }
    delete leaf.marks;
    leaf.asked = false;
  }

  /** How many sheets are on their way, and how many are here. */
  get state(): { coming: number; kept: number } {
    return { coming: this.#coming, kept: this.#kept.length };
  }

  /** What to show now, the most important first. */
  look(view: View): Found[] {
    const now = this.#now();
    const eye = eyeOf(view, this.#radius);
    const least = Math.log2(view.across) - 1;
    const row: Leaf[] = [];
    const seen: Seen[] = [];
    // the sheet with the most important marks comes first, so it can stop as soon as there is no more room
    for (const a of this.atlases) push(row, a.leaves[0], eye, least);
    const wanted: Leaf[] = [];
    while (row.length) {
      const leaf = pull(row);
      if (away(leaf.own, eye.x, eye.y, eye.z) < eye.far && meets(leaf.own, eye.from, eye.to)) {
        if (leaf.marks) {
          leaf.used = now;
          gather(leaf, view, eye, ease((now - leaf.came) / 0.4), seen);
        } else wanted.push(leaf);
      }
      for (const l of leaf.under) push(row, l, eye, least);
    }
    for (const id of view.held ?? []) {
      for (const { leaf, i } of this.#ids.get(id) ?? []) {
        if (leaf.marks!.joins[i]! & LEFT) continue;
        const here = then(leaf.marks!, i, view) * near(leaf.marks!, i, view.year, eye);
        // more than anything else can matter, so it always has room
        if (here > 0) seen.push({ leaf, i, much: HELD, part: here });
      }
    }
    const floor = floorOf(seen, view.room, least);
    this.#ask(wanted.filter((l) => l.most > floor));
    const out: Found[] = [];
    for (const { leaf, i, much, part } of seen) {
      const strength = part * ease((much - floor) / SOFT);
      if (strength > 0.004) out.push(this.#show(leaf, i, view.year, strength));
    }
    return out.sort((a, b) => b.across - a.across);
  }

  #show(leaf: Leaf, i: number, year: number, strength: number): Found {
    const t = leaf.marks!;
    const f = this.#known(leaf, i);
    f.strength = strength;
    f.size = sizeOf(t, i, year);
    if (moves(t, i)) {
      const [from, to] = [i * 4, i * 4 + 2].map((k): LonLat => [t.at[k]!, t.at[k + 1]!]);
      f.at = between(from!, to!, part(t, i, year));
    }
    return f;
  }

  #known(leaf: Leaf, i: number): Found {
    const t = leaf.marks!;
    let list = this.#shown.get(t);
    if (!list) {
      list = [];
      this.#shown.set(t, list);
    }
    list[i] ??= {
      id: t.id(i),
      name: t.name(i),
      sort: t.sorts[t.sort[i]!]!,
      more: t.more(i),
      atlas: leaf.atlas,
      from: t.from[i]!,
      to: t.to[i]!,
      across: 2 ** most(t, i),
      over: 2 ** t.over[i]!,
      at: [t.at[i * 4]!, t.at[i * 4 + 1]!],
      size: t.size[i * 2]!,
      strength: 0,
    };
    return list[i]!;
  }

  /** The marks of one record that are here, wherever the view is. */
  marks(id: string, of?: Atlas): Found[] {
    return (this.#ids.get(id) ?? [])
      .filter(({ leaf }) => !of || leaf.atlas === of)
      .map(({ leaf, i }) => this.#known(leaf, i));
  }

  /** Fetches the first few sheets of a list. The rest are asked for when these have come, if they are still needed. */
  #ask(wanted: readonly Leaf[]): void {
    for (const leaf of wanted) {
      if (this.#coming >= AT_ONCE) return;
      if (leaf.asked) continue;
      this.#coming++;
      void leaf.atlas.fetch(leaf, this.#now).then((came) => {
        this.#coming--;
        if (!came) return;
        this.version++;
        this.#learn(leaf);
        this.#kept.push(leaf);
        if (this.#kept.length > KEEP) this.#drop();
      });
    }
  }

  #drop(): void {
    this.#kept.sort((a, b) => b.used - a.used);
    for (const leaf of this.#kept.splice(KEEP * 0.75)) this.#forget(leaf);
  }

  /** How strongly one record is there, whatever the lens. It is for what is only seen through it, such as an idea. */
  strength(id: string, view: View): number {
    const eye = eyeOf(view, this.#radius);
    const [wide, long] = [Math.log2(view.across), Math.log2(view.stretch)];
    let most = 0;
    for (const { leaf, i } of this.#ids.get(id) ?? []) {
      const t = leaf.marks!;
      const worth = view.held?.has(id) ? 1 : scaleOf(t, i, view.year, wide, long);
      if (worth > most) most = Math.max(most, worth * then(t, i, view) * near(t, i, view.year, eye));
    }
    return most;
  }

  /**
   * How much changes in this view, at every date there is. Sheets that have come are counted mark by mark. For the others
   * it is enough to know how many marks they have and between which dates, so nothing is fetched for this.
   */
  change(view: Pick<View, 'at' | 'across' | 'reach' | 'tags'>): Change {
    const eye = eyeOf({ ...view, year: 0, stretch: 1e13 }, this.#radius);
    const wide = Math.log2(view.across);
    const parts: number[] = [];
    const waits: number[] = [];
    const row: Leaf[] = this.atlases.flatMap((a) => a.leaves[0] ?? []);
    while (row.length) {
      const leaf = row.pop()!;
      if (leaf.most <= wide - 1 || away(leaf.all, eye.x, eye.y, eye.z) >= eye.far) continue;
      const lens = eye.lens(leaf.atlas);
      if (!(leaf.holdsAll & lens.bits)) continue;
      for (const l of leaf.under) row.push(l);
      if (!(leaf.holds & lens.bits) || away(leaf.own, eye.x, eye.y, eye.z) >= eye.far) continue;
      if (leaf.marks) count(leaf.marks, chord(view.across / 4, this.#radius), eye, wide, lens, parts, waits);
      else guess(leaf, eye, wide, parts);
    }
    return new Change(parts, chosenOf(waits));
  }
}

/** The mark is not to be shown, or it only says how large something is that is shown by something else. */
const [LEFT, TOLD] = [8, 16];
const leave = (t: Table, i: number): void => {
  t.joins[i]! |= t.joins[i]! & 4 ? TOLD : LEFT;
};
/** Which sorts of an atlas a view takes in: one by one, and as the bits that a sheet has. */
interface Takes {
  readonly bits: number;
  readonly sorts: readonly boolean[];
}
/** A view in the terms of the boxes. */
interface Eye {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** How far off everything has faded out, and the square of it. */
  readonly edge: number;
  readonly far: number;
  readonly from: number;
  readonly to: number;
  lens(a: Atlas): Takes;
}
/** Whether something is at least one of these, by its type, its kind or its tags. */
export const isAny = (s: Sort, tags: readonly string[]): boolean =>
  tags.includes(s.type) || tags.includes(s.kind) || !!s.tags?.some((t) => tags.includes(t));

function eyeOf(v: Omit<View, 'room' | 'held'>, radius: number): Eye {
  const known = new Map<Atlas, Takes>();
  const edge = chord(v.reach * EDGE, radius);
  const [from, to] = [v.year - v.stretch * AFTER, v.year + v.stretch * BEFORE];
  return {
    x: x(...v.at),
    y: y(...v.at),
    z: z(v.at[1]),
    edge,
    far: edge ** 2,
    from: Math.min(from, v.soon ?? from),
    to: Math.max(to, v.soon ?? to),
    lens(a) {
      let takes = known.get(a);
      if (!takes) {
        const sorts = a.contents.sorts.map((s) => !v.tags || isAny(s, v.tags));
        takes = { sorts, bits: sorts.reduce((b, yes, i) => (yes ? b | bitOf(i) : b), 0) };
        known.set(a, takes);
      }
      return takes;
    },
  };
}

const meets = (b: Float64Array, from: number, to: number): boolean => b[6]! <= to && b[7]! >= from;
const moves = (t: Table, i: number): boolean =>
  t.at[i * 4] !== t.at[i * 4 + 2] || t.at[i * 4 + 1] !== t.at[i * 4 + 3];

/** How much of a mark is over at a date, from 0 to 1. */
const part = (t: Table, i: number, year: number): number =>
  Math.min(1, Math.max(0, (year - t.from[i]!) / (t.to[i]! - t.from[i]!))) || 0;
const sizeOf = (t: Table, i: number, year: number): number => {
  const [a, b] = [t.size[i * 2]!, t.size[i * 2 + 1]!];
  return a > 0 && b > 0 ? a * (b / a) ** part(t, i, year) : 0;
};

/** The sheets still to be opened, as a heap with the most important on top. */
function push(row: Leaf[], leaf: Leaf | undefined, eye: Eye, least: number): void {
  if (!leaf || leaf.most <= least || !(leaf.holdsAll & eye.lens(leaf.atlas).bits)) return;
  if (!meets(leaf.all, eye.from, eye.to) || away(leaf.all, eye.x, eye.y, eye.z) >= eye.far) return;
  let i = row.push(leaf) - 1;
  while (i > 0) {
    const up = (i - 1) >> 1;
    if (row[up]!.most >= leaf.most) break;
    row[i] = row[up]!;
    i = up;
  }
  row[i] = leaf;
}
function pull(row: Leaf[]): Leaf {
  const top = row[0]!;
  const end = row.pop()!;
  if (row.length) {
    let i = 0;
    for (;;) {
      let k = i * 2 + 1;
      if (k >= row.length) break;
      if (k + 1 < row.length && row[k + 1]!.most > row[k]!.most) k++;
      if (row[k]!.most <= end.most) break;
      row[i] = row[k]!;
      i = k;
    }
    row[i] = end;
  }
  return top;
}

/** How far a mark is from the middle of the view, as a share of what can be seen: 1 inside, and 0 past the edge. */
function near(t: Table, i: number, year: number, eye: Eye): number {
  const mid = middlesOf(t);
  let [px, py, pz] = [mid[i * 3]!, mid[i * 3 + 1]!, mid[i * 3 + 2]!];
  if (moves(t, i)) {
    const [from, to] = [
      [t.at[i * 4]!, t.at[i * 4 + 1]!] as const,
      [t.at[i * 4 + 2]!, t.at[i * 4 + 3]!] as const,
    ];
    const at = between(from, to, part(t, i, year));
    [px, py, pz] = [x(...at), y(...at), z(at[1])];
  }
  const [dx, dy, dz] = [px - eye.x, py - eye.y, pz - eye.z];
  const d = dx * dx + dy * dy + dz * dz;
  return d < eye.far ? byPlace(Math.sqrt(d), eye.edge) : 0;
}

/**
 * Where each mark is halfway through its time, as points on a ball of radius 1. That is asked of all of them whenever the
 * view changes, so it is worked out only once.
 */
const middles = new WeakMap<Table, Float64Array>();
function middlesOf(t: Table): Float64Array {
  let mid = middles.get(t);
  if (!mid) {
    mid = new Float64Array(t.count * 3);
    for (let i = 0; i < t.count; i++) {
      const [ax, ay, az, bx, by, bz] = ends(t, i);
      const [px, py, pz] = [ax + bx, ay + by, az + bz];
      const long = Math.hypot(px, py, pz) || 1;
      mid.set([px / long, py / long, pz / long], i * 3);
    }
    middles.set(t, mid);
  }
  return mid;
}

/** How much it matters at a date, as a power of 2. */
const muchOf = (t: Table, i: number, year: number): number => {
  const [a, b] = [t.across[i * 2]!, t.across[i * 2 + 1]!];
  return a === b ? a : a + (b - a) * part(t, i, year);
};
/** Whether it is worth showing in a view so wide and a clock so fast, both as powers of 2. */
const scaleOf = (t: Table, i: number, year: number, wide: number, long: number): number =>
  upTo(muchOf(t, i, year), wide) * upTo(t.over[i]!, long) * (t.close[i]! ? upTo(wide, t.close[i]!) : 1);

function gather(leaf: Leaf, v: View, eye: Eye, come: number, seen: Seen[]): void {
  const t = leaf.marks!;
  const [{ sorts }, wide, long] = [eye.lens(leaf.atlas), Math.log2(v.across), Math.log2(v.stretch)];
  for (let i = 0; i < t.count; i++) {
    if (v.year < t.from[i]! - v.stretch * BEFORE || v.year > t.to[i]! + v.stretch * AFTER) continue;
    if (!sorts[t.sort[i]!] || t.joins[i]! & LEFT || most(t, i) <= wide - 1 || v.held?.has(t.id(i))) continue;
    const place = near(t, i, v.year, eye);
    const here = place && come * place * then(t, i, v) * scaleOf(t, i, v.year, wide, long);
    const told = !!(t.joins[i]! & TOLD);
    if (here > 0) seen.push({ leaf, i, much: muchOf(t, i, v.year) + luck(leaf, i), part: here, told });
  }
}

/** Where another mark of the same record takes over, one of the two is always there, so neither fades. */
function then(t: Table, i: number, v: Pick<View, 'year' | 'stretch'>): number {
  const [from, to, joins] = [t.from[i]!, t.to[i]!, t.joins[i]!];
  if ((v.year < from && joins & 1) || (v.year > to && joins & 2)) return 0;
  return byTime(v.year, from, to, v.stretch, t.whole[i]! || to - from);
}

/**
 * How much a mark has to matter to be shown, so that no more are shown than there is room for. It is found from how
 * strongly each of them is there, so it moves smoothly when they come and go.
 */
function floorOf(seen: readonly Pick<Seen, 'much' | 'part' | 'told'>[], room: number, least: number): number {
  const shown = (floor: number): number => {
    let sum = 0;
    for (const s of seen) if (!s.told) sum += s.part * ease((s.much - floor) / SOFT);
    return sum;
  };
  if (seen.length <= room || shown(least - SOFT) <= room) return least - SOFT;
  let [low, high] = [least - SOFT, 65];
  for (let k = 0; k < 18; k++) {
    const mid = (low + high) / 2;
    if (shown(mid) > room) low = mid;
    else high = mid;
  }
  return high;
}

/** How much of a change something is: a small part of one if it only just matters in this view, and a whole one if it is great. */
const weigh = (over: number): number =>
  over <= -1 ? 0 : over >= GREAT ? 1 : upTo(over, 0) * Math.min(1, 2 ** over / SMALL);

/** Going as far as `far` is a small change of its own. */
function count(
  t: Table,
  far: number,
  eye: Eye,
  wide: number,
  { sorts }: Takes,
  parts: number[],
  waits: number[],
): void {
  const mid = middlesOf(t);
  for (let i = 0; i < t.count; i++) {
    // what most marks fail by comes first, because there are so many of them
    const over = (t.across[i * 2]! + t.across[i * 2 + 1]!) / 2 - wide;
    if (over <= -1) continue;
    const [dx, dy, dz] = [mid[i * 3]! - eye.x, mid[i * 3 + 1]! - eye.y, mid[i * 3 + 2]! - eye.z];
    const d = dx * dx + dy * dy + dz * dz;
    if (d >= eye.far || !sorts[t.sort[i]!] || t.joins[i]! & LEFT) continue;
    if (t.joins[i]! & 4 && !moves(t, i)) continue;
    const here = byPlace(Math.sqrt(d), eye.edge);
    const much = weigh(over) * here;
    if (much <= 0) continue;
    const [from, to, joins] = [t.from[i]!, t.to[i]!, t.joins[i]!];
    if (!(joins & 5) && from > -Infinity) waits.push(from, t.over[i]!, over, here);
    // what matters for a thousand years is not over in a day
    const soft = 2 ** t.over[i]! / 100;
    if (to - from < soft * 2) {
      const mid = (from + to) / 2;
      if (joins < 3) parts.push(mid - soft, mid + soft, much);
    } else {
      if (!(joins & 5) && from > -Infinity) parts.push(from - soft, from + soft, much);
      if (!(joins & 6) && to < Infinity) parts.push(to - soft, to + soft, much);
    }
    if (moves(t, i)) {
      const [ax, ay, az, bx, by, bz] = ends(t, i);
      // whoever goes further than across the view is out of it again
      const way = WAY * Math.min(6, Math.hypot(ax - bx, ay - by, az - bz) / far);
      parts.push(from, Math.max(to, from + 1e-4), much * way);
    }
  }
}

/** Of all that comes, what time waits for, each with the years in a second that it wants. */
function chosenOf(all: readonly number[]): number[] {
  const rank: number[] = [];
  for (let i = 0; i < all.length; i += 4) rank.push(all[i + 2]!);
  rank.sort((a, b) => b - a);
  const floor = Math.max(-1, rank[WAITS] ?? -1);
  const out: number[] = [];
  for (let i = 0; i < all.length; i += 4) {
    // what has only just come among them is hardly waited for
    const k = all[i + 3]! * ease(all[i + 2]! - floor);
    if (k > 0) out.push(all[i]!, (SLOWLY * 2 ** all[i + 1]!) / k ** 2);
  }
  return out;
}

const ends = (t: Table, i: number): [number, number, number, number, number, number] => {
  const [lonA, latA, lonB, latB] = [t.at[i * 4]!, t.at[i * 4 + 1]!, t.at[i * 4 + 2]!, t.at[i * 4 + 3]!];
  return [x(lonA, latA), y(lonA, latA), z(latA), x(lonB, latB), y(lonB, latB), z(latB)];
};

/** The same for a sheet that is not here, from how many changes of each rank it has. */
function guess(leaf: Leaf, eye: Eye, wide: number, parts: number[]): void {
  let much = 0;
  for (let r = 0; r < leaf.changes.length; r++) much += leaf.changes[r]! * weigh(r + 9.5 - wide);
  if (much <= 0) return;
  const b = leaf.own;
  const half = Math.hypot(b[1]! - b[0]!, b[3]! - b[2]!, b[5]! - b[4]!) / 2;
  const share = Math.min(1, eye.far / (half * half || 1e-12));
  parts.push(b[6]!, Math.max(b[7]!, b[6]! + 1e-3), much * share);
}
