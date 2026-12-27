import { clamp } from '@hkp/engine';
import {
  apart,
  DAY,
  type Entry,
  type LonLat,
  looks,
  type PathPoint,
  type Step,
  sayWhen,
  stretches,
  type Where,
} from '@hkp/records';
import type { Guest, Shown, Stroke, View, World } from '../guest.ts';
import type { Span } from '../pace.ts';
import { NOW, records, universe } from '../universe.ts';

/**
 * Whoever the view goes along with, and the event that the reader has gone to look at. Nothing in here knows of a person or
 * an event by name: a record says where it is and what happens along its way.
 */
interface Followed {
  readonly entry: Entry;
  readonly path: readonly PathPoint[];
  readonly steps: readonly Step[];
  readonly spans: readonly Span[];
  /** How wide the reader likes the page to be. A long journey is seen from further off. It is not known on the way there. */
  across?: number;
  /** Whether the end has been reached and said. */
  ended: boolean;
}
let world: World;
let followed: Followed | undefined;
universe.watch(
  (s) => s.track,
  (id) => {
    const entry = id === undefined ? undefined : records.get(id);
    followed = entry && {
      entry,
      path: records.path(entry),
      steps: records.steps(entry),
      spans: stretches(records, entry).map((s) => ({
        from: NOW - s.from,
        to: NOW - s.to,
        speed: (s.to - s.from) / s.seconds,
        ease: 8,
      })),
      ended: false,
    };
  },
);
/** The event that was picked, if it is one that somebody wrote about. */
function visited(): Entry | undefined {
  const { picked, track } = universe.state;
  const e = picked === undefined || picked === track ? undefined : records.get(picked);
  return e && looks[e.type]?.touch === 'visit' ? e : undefined;
}
/** Everybody and everything that is in the middle of the story now, and where. They are named before the others. */
export const met = new Map<string, LonLat>();

const inSpan = (e: Entry, year: number): boolean => {
  const s = records.span(e);
  return year >= s.from && year <= s.to;
};
/** The middle of an event, or the first days of a long one. */
const middle = (e: Entry): number => {
  const s = records.span(e);
  return (s.from + Math.min(s.to, s.from + 3 * DAY)) / 2;
};
/** Stops going along with somebody. The reader has only moved, so it is not a step to take back. */
export const leave = (): void => universe.moved({ track: null, picked: null });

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
const nameOf = (w: Where, year: number): string | undefined => {
  if (typeof w.stay.at !== 'string') return w.stay.title;
  const at = records.get(w.stay.at);
  return at && records.nameAt(at, year);
};
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const list = (names: readonly string[]): string =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/** The people at an event who can be followed from there. */
const others = (event: Entry | undefined): Entry[] =>
  event
    ? records.present(event).filter((e) => e !== followed?.entry && records.where(e, middle(event))?.ground)
    : [];

function heading(year: number): Shown['heading'] {
  const event = visited();
  if (event) {
    const who = others(event);
    const say = `${event.when ? `${capital(sayWhen(event.when))}. ` : ''}${event.say ?? ''}`;
    return {
      name: records.nameAt(event, year),
      say: who.length ? `${say} Touch a name to go on with them.` : say,
    };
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
  const place = nameOf(w, year);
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
export const spot = (at: LonLat, wide: number, pen?: 'hi'): Stroke => ({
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

function show(view: View): Shown {
  met.clear();
  const { year } = view;
  // far enough off is the way out
  if (followed && view.across > 4.5e7 && view.idle < 1) leave();
  const strokes: Stroke[] = [];
  const f = followed;
  if (f) {
    const last = f.path.at(-1)?.year ?? Infinity;
    const at = records.where(f.entry, year)?.ground;
    if (at) {
      met.set(f.entry.id, at);
      strokes.push(...trail(f, view, at), spot(at, 17, 'hi'), spot(at, 6));
      keep(f, view, at);
      f.ended = false;
    } else if (year > last) {
      const end = f.path.at(-1)!.at;
      strokes.push(...trail(f, view, end), spot(end, 6));
      if (!f.ended && view.running && year < last + 3) universe.go({ running: false });
      else if (view.running && year > last + 3) leave();
      f.ended = true;
    }
  }
  const event = visited();
  const now = event ?? (f && stepAt(f, year)?.of);
  if (now && (event || inSpan(now, year) || Math.abs(year - middle(now)) < 20 * DAY)) {
    const { from, to } = records.span(now);
    const at = records.where(now, clamp(year, from, to))?.ground;
    if (at) for (const e of others(now)) met.set(e.id, at);
    if (at && event) met.set(event.id, at);
  }
  return { strokes, heading: heading(year) };
}

/** Keeps the one who is followed in view, and stands further off for a long journey than for a short one. */
function keep(f: Followed, view: View, at: LonLat): void {
  if (view.going) return;
  if (f.across === undefined || view.idle < 0.3) {
    // the reader has another view in mind, and it is theirs
    f.across = view.across;
    return;
  }
  if (!view.running || view.idle < 5 || visited()) return;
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
  const across = clamp(far * (view.phone ? 1.1 : 1.5), f.across, 1.6e7);
  world.hold({ lon: at[0], lat: at[1], across }, view.dt * (far > 1e6 ? 0.8 : 0.5));
}

export const lives: Guest = {
  wake(w) {
    world = w;
  },
  show,
  spans() {
    const mine = followed?.spans ?? [];
    const event = visited();
    // nothing happens in one day of a thing that lasts for ages
    if (!event || records.span(event).to - records.span(event).from > 2) return mine;
    const at = NOW - middle(event);
    return [...mine, { from: at + DAY, to: at - DAY, speed: DAY / 2, ease: 8 }];
  },
  get mood() {
    return `${followed?.entry.id} ${visited()?.id}`;
  },
};
