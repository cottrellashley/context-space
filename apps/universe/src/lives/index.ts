import { clamp } from '@hkp/engine';
import {
  apart,
  DAY,
  type Entry,
  type LonLat,
  type Look,
  looks,
  open,
  opens,
  type PathPoint,
  readWhen,
  type Step,
  sayWhen,
  stretches,
  type Where,
} from '@hkp/records';
import type { Guest, Shown, Stroke, View, World } from '../guest.ts';
import type { Name } from '../names.ts';
import type { Span } from '../pace.ts';

/**
 * Whoever and whatever is in the records, in the world. Nothing in here knows of a person, a place or an event by name:
 * a record says where it is, how wide a view it is worth showing in, and what happens along its way.
 */
export const records = open();
const NOW = 2026;
/** How long a stretch of time is in view while the clock is held, in years. */
const OVER = 4;

interface Followed {
  readonly entry: Entry;
  readonly path: readonly PathPoint[];
  readonly steps: readonly Step[];
  readonly spans: readonly Span[];
  /** How wide the reader likes the view to be. A long journey is seen from further off. */
  across: number;
  /** The view as it is kept for the reader now. */
  wide: number;
  /** Whether the end has been reached and said. */
  ended: boolean;
}
let world: World;
let followed: Followed | undefined;
/** An event that the reader has gone to look at. */
let visited: Entry | undefined;
let asked = decodeURIComponent(location.hash.slice(1));

const inSpan = (e: Entry, year: number): boolean => {
  const s = records.span(e);
  return year >= s.from && year <= s.to;
};
/** The middle of an event, or the first days of a long one. */
const middle = (e: Entry): number => {
  const s = records.span(e);
  return (s.from + Math.min(s.to, s.from + 3 * DAY)) / 2;
};

const middleOf = (when: string): number => {
  const w = readWhen(when);
  return (w.from + w.to) / 2;
};

function follow(entry: Entry, from?: number): void {
  const v = world.view;
  const path = records.path(entry);
  const { from: born, to: died } = records.span(entry);
  const [first, last] = [path[0]?.year ?? born, path.at(-1)?.year ?? Math.min(died, NOW)];
  let year = from ?? v.year;
  if (year < first || year >= last - DAY)
    year = Number.isFinite(first) ? first + DAY : v.year < NOW ? v.year : NOW - 1;
  const at = records.where(entry, year)?.ground;
  if (!at) return;
  visited = undefined;
  const across = clamp(v.across, 1.4e6, entry.repeats ? 1.6e7 : v.phone ? 3e6 : 5e6);
  followed = {
    entry,
    path,
    steps: records.steps(entry),
    spans: stretches(records, entry).map((s) => ({
      from: NOW - s.from,
      to: NOW - s.to,
      speed: (s.to - s.from) / s.seconds,
      ease: 8,
    })),
    across,
    wide: across,
    ended: false,
  };
  world.go({ lon: at[0], lat: at[1], across, year, run: true });
}
function visit(event: Entry): void {
  const { from, to } = records.span(event);
  // what lasts for ages is looked at in the age that it says itself
  const year = to - from > 2 && event.arrive ? middleOf(event.arrive.when) : middle(event);
  const at = records.where(event, year)?.ground;
  if (!at) return;
  if (followed && !records.where(followed.entry, year)) followed = undefined;
  visited = event;
  const wide = (event.arrive?.across ?? 0) > 5e6 ? event.arrive!.across : 1.8e6;
  const across = clamp(world.view.across, 8e5, wide);
  if (followed) followed.across = followed.wide = across;
  world.go({ lon: at[0], lat: at[1], across, year, run: false });
}
const leave = (): void => {
  followed = undefined;
  visited = undefined;
};

/** What is going on now in the life that is followed. */
function stepAt({ steps }: Followed, year: number): Step | undefined {
  let now: Step | undefined;
  for (const s of steps) {
    if (s.year - 1.5 * DAY > year) break;
    now = s;
  }
  if (!now) return undefined;
  const lasts = now.of ? Math.max(records.span(now.of).to, now.year + 20 * DAY) : now.year + 120 * DAY;
  return year <= lasts ? now : undefined;
}
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const nameOf = (w: Where): string | undefined =>
  typeof w.stay.at === 'string' ? records.get(w.stay.at)?.name : w.stay.title;
const list = (names: readonly string[]): string =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/** The people at an event who can be followed from there. */
const others = (event: Entry | undefined): Entry[] =>
  event
    ? records.present(event).filter((e) => e !== followed?.entry && records.where(e, middle(event))?.ground)
    : [];

function heading(year: number): Shown['heading'] {
  if (visited) {
    const who = others(visited);
    const say = `${sayWhen(visited.when!)}. ${visited.say ?? ''}`;
    return { name: visited.name, say: who.length ? `${say} Touch a name to go on with them.` : say };
  }
  if (!followed) return undefined;
  const { entry } = followed;
  const step = stepAt(followed, year);
  if (step) {
    const who = others(step.of);
    const say = who.length
      ? `${step.say} ${list(who.map((e) => e.name))} ${who.length > 1 ? 'are' : 'is'} there too.`
      : step.say;
    return { name: step.of ? step.title : entry.name, say };
  }
  const w = records.where(entry, year);
  if (!w) return { name: entry.name, say: followed.ended ? 'The record ends here.' : (entry.say ?? '') };
  if (entry.repeats) return { name: entry.name, say: entry.say ?? '' };
  const place = nameOf(w);
  if (!place && w.lost) return { name: entry.name, say: 'Nobody wrote down where.' };
  if (!place) return { name: entry.name, say: w.known ? '' : 'On the way.' };
  if (w.lost) return { name: entry.name, say: `Last known in ${place}.` };
  const sure = w.sure === 'guess' ? 'perhaps ' : w.sure === 'likely' ? 'probably ' : '';
  return {
    name: entry.name,
    say: capital(w.known ? `${sure}in ${place}.` : `${sure}on the way to ${place}.`),
  };
}

// ----------------------------------------------------------------------------------------------------------- the drawing
/** The way of a life so far. What lies between two known places is broken, because nobody wrote down where it went. */
function trail(f: Followed, view: View, at: LonLat): Stroke[] {
  const out: Stroke[] = [];
  const mpp = view.across / view.width;
  // a dash is about six pixels, and never shorter than the points that it is made of
  const each = Math.max(1, Math.round((mpp * 6) / 1.2e5));
  const add = (a: LonLat, b: LonLat, from: number, to: number, dark: number): void => {
    out.push({ from: part(a, b, from), to: part(a, b, to), wide: 1.7, dark });
  };
  const path = f.entry.repeats ? round(f.entry, view.year) : f.path;
  let n = 0;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    if (a.at[0] === b.at[0] && a.at[1] === b.at[1]) continue;
    if (a.year > view.year) break;
    const end: LonLat = b.year > view.year ? at : b.at;
    n++;
    const long = apart(a.at, end) / mpp;
    if (each > 1) {
      if (Math.floor(n / each) % 2 === 0) add(a.at, end, 0, 1, 0.85);
      continue;
    }
    // close by, each piece is long enough to be broken up itself
    const pieces = Math.max(1, Math.round(long / 11));
    for (let k = 0; k < pieces; k++) add(a.at, end, k / pieces, (k + 0.55) / pieces, 0.85);
  }
  // each place that is written down
  const seen = new Set<string>();
  for (const p of f.path) {
    if (!p.known || p.year > view.year) continue;
    const key = p.at.join();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(spot(p.at, 5.5));
  }
  return out;
}
const part = (a: LonLat, b: LonLat, u: number): LonLat => {
  const d = ((b[0] - a[0] + 540) % 360) - 180;
  return [a[0] + d * u, a[1] + (b[1] - a[1]) * u];
};
const spot = (at: LonLat, wide: number, pen?: 'hi'): Stroke => ({
  from: at,
  to: [at[0], at[1] + 1e-4],
  wide,
  dark: 1,
  ...(pen && { pen }),
});
/** The last year of something that comes round every year. */
function round(e: Entry, year: number): PathPoint[] {
  const out: PathPoint[] = [];
  for (let i = 0; i <= 180; i++) {
    const y = year - 0.92 + (0.92 * i) / 180;
    const w = records.where(e, y);
    if (w?.ground) out.push({ at: w.ground, year: y, known: false });
  }
  return out;
}

/** How a type is marked, and what a touch on it does. A type that is new is marked as an event is. */
const lookOf = (e: Entry): Look => looks[e.type] ?? {};
const touch = (e: Entry): void => (lookOf(e).touch === 'follow' ? follow(e) : visit(e));

/** Goes to anything in the records, by the way that suits it. What has no place is met at something that has. */
function openIt(id: string, ago?: number): boolean {
  const entry = records.get(id);
  const to = entry && records.arrival(entry);
  if (!entry || !to) return false;
  const e = to.at;
  const year = ago === undefined ? undefined : NOW - ago;
  if (lookOf(e).drawn) {
    const at = records.where(e, year ?? to.year)?.ground;
    if (!at) return false;
    leave();
    world.go({ lon: at[0], lat: at[1], across: to.across, year: year ?? to.year, run: false });
  } else if (lookOf(e).touch === 'follow')
    follow(e, year ?? (e === entry ? Math.max(records.span(e).from, -1e5) + DAY : to.year));
  else visit(e);
  return true;
}

/** How long a stretch the clock is about. While it is held there is time to look at anything. */
let over = OVER;
let last = 0;
function clock(v: View): number {
  const speed = v.dt > 0 && v.running ? Math.abs(v.year - last) / v.dt : 0;
  last = v.year;
  over += (Math.max(OVER, speed * 3) - over) * clamp(v.dt * 3);
  return over;
}

function show(view: View): Shown {
  if (asked) {
    // an address with the name of a record in it begins there
    openIt(asked);
    asked = '';
  }
  if (view.lens === 'land') return {};
  const { year } = view;
  const about = clock(view);
  if (visited && view.running) {
    const { from, to } = records.span(visited);
    if (year < from - 0.2 || year > Math.min(to, from + (to - from > 2 ? Infinity : 0.2)) + 0.2)
      visited = undefined;
  }
  // far enough off is the way out
  if (followed && view.across > 4.5e7 && view.idle < 1) leave();
  const strokes: Stroke[] = [];
  const found = new Map<Entry, LonLat>();

  if (followed) {
    const f = followed;
    const last = f.path.at(-1)?.year ?? Infinity;
    const at = records.where(f.entry, year)?.ground;
    if (at) {
      found.set(f.entry, at);
      strokes.push(...trail(f, view, at), spot(at, 17, 'hi'), spot(at, 6));
      keep(f, view, at);
      f.ended = false;
    } else if (year > last) {
      const end = f.path.at(-1)!.at;
      strokes.push(...trail(f, view, end), spot(end, 6));
      if (!f.ended && view.running && year < last + 3) world.run(false);
      else if (view.running && year > last + 3) leave();
      f.ended = true;
    }
  }
  const step = followed && stepAt(followed, year);
  const event = visited ?? step?.of;
  if (event && (visited || inSpan(event, year) || Math.abs(year - middle(event)) < 20 * DAY)) {
    const t = clamp(year, records.span(event).from, records.span(event).to);
    const at = records.where(event, t)?.ground;
    if (at) for (const e of others(event)) found.set(e, at);
    if (at && visited) {
      found.set(event, at);
      strokes.push(spot(at, 17, 'hi'), spot(at, 6));
    }
  }
  const met = found.size;
  if (view.lens === 'all' || followed) {
    for (const { entry, where, strength } of records.worth({
      object: 'earth',
      year,
      across: view.across,
      stretch: about,
    })) {
      if (strength > 0.4 && where.ground && !lookOf(entry).drawn && !found.has(entry))
        found.set(entry, where.ground);
    }
  }

  // those at the same place stand under each other
  const names: Name[] = [];
  const taken = new Map<string, number>();
  let i = 0;
  for (const [e, at] of found) {
    const first = i++ < met;
    const look = lookOf(e);
    const p = view.put(at[0], at[1]);
    if (!p) continue;
    const key = `${Math.round(p.x / 24)} ${Math.round(p.y / 24)}`;
    const n = taken.get(key) ?? 0;
    // a crowd is not a list
    if (n > (first ? 6 : 3)) continue;
    taken.set(key, n + 1);
    const mine = e === followed?.entry;
    const face = look.face ?? 'italic';
    const size =
      face === 'italic' ? (view.phone ? 14.5 : 16) : e.type === 'place' ? 13 : view.phone ? 15 : 17;
    names.push({
      key: `r ${e.id}`,
      text: e.name,
      x: p.x + 12,
      y: p.y + (n ? 4 + n * (view.phone ? 23 : 20) : 0) - (n ? 0 : 1),
      size: mine ? size + 2 : size,
      rank: mine ? 1000 : first ? 500 - n : (look.rank ?? 9) - n,
      face,
      align: 'left',
      ...(mine
        ? { to: leave }
        : opens(e) && {
            to: () => {
              touch(e);
              world.chose(e.id);
            },
          }),
    });
    if (!mine && !(e === visited)) strokes.push(spot(at, e.type === 'place' ? 3.5 : 5));
  }
  const said = heading(year);
  return { names, strokes, ...(said && { heading: said }) };
}

/** Keeps the one who is followed in view, and stands further off for a long journey than for a short one. */
function keep(f: Followed, view: View, at: LonLat): void {
  if (view.idle < 0.3) {
    // the reader has another view in mind, and it is theirs
    f.across = f.wide = view.across;
    return;
  }
  if (!view.running || view.idle < 5 || visited) return;
  let far = 0;
  if (!f.entry.repeats) {
    const next = f.path.findIndex((p) => p.year > view.year);
    if (next > 0 && !(f.path[next - 1]!.known && f.path[next]!.known)) {
      let [a, b] = [next - 1, next];
      while (a > 0 && !f.path[a]!.known) a--;
      while (b < f.path.length - 1 && !f.path[b]!.known) b++;
      far = apart(f.path[a]!.at, f.path[b]!.at);
    }
  }
  f.wide = clamp(far * (view.phone ? 1.1 : 1.5), f.across, 1.6e7);
  world.hold({ lon: at[0], lat: at[1], across: f.wide }, view.dt * (far > 1e6 ? 0.8 : 0.5));
}

export const lives: Guest = {
  wake(w) {
    world = w;
    addEventListener('hashchange', () => {
      asked = decodeURIComponent(location.hash.slice(1));
    });
  },
  show,
  open: openIt,
  leave,
  get now() {
    return visited?.id ?? followed?.entry.id;
  },
  spans() {
    if (!visited) return followed?.spans ?? [];
    // nothing happens in one day of a thing that lasts for ages
    if (records.span(visited).to - records.span(visited).from > 2) return followed?.spans ?? [];
    const at = NOW - middle(visited);
    return [...(followed?.spans ?? []), { from: at + DAY, to: at - DAY, speed: DAY / 2, ease: 8 }];
  },
  get mood() {
    return `${followed?.entry.id} ${visited?.id}`;
  },
};
