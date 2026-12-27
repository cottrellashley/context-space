import {
  along,
  apart,
  EARTH,
  type Line,
  type LonLat,
  lineOf,
  type Metres,
  type Orbit,
  orbitAt,
  toward,
  UNIT,
} from './ground.ts';
import { type State, strength } from './rule.ts';
import { type Tags, upward } from './tags.ts';
import type { At, Entry, Lens, Link, Source, Stay, Sure } from './types.ts';
import { DAY, plain, readWhen, type Span, type Window } from './when.ts';

/** A stay with its dates as numbers. Those that share a doubtful date have been made to fit. */
interface Timed {
  readonly stay: Stay;
  from: number;
  to: number;
  readonly starts: Window;
  readonly ends: Window;
}
export interface Where {
  /** The body whose ground it is on, such as `earth` or `mars`. */
  readonly on?: string;
  /** On that ground, in degrees to the east and to the north. */
  readonly ground?: LonLat;
  /** In space, in metres from the middle of the Earth, in the directions of the sky. */
  readonly space?: Metres;
  readonly orbit?: Orbit;
  readonly everywhere?: true;
  readonly borders?: readonly string[];
  /** False while it is on the way from one known place to the next. */
  readonly known: boolean;
  readonly sure?: Sure;
  /** Nobody wrote down where it was, for longer than the way to the next place takes. It is left where it was last. */
  readonly lost?: true;
  /** The stay it is in, or the one it is on its way to. */
  readonly stay: Stay;
}
/** One point of a life, for drawing it. */
export interface PathPoint {
  readonly at: LonLat;
  readonly year: number;
  readonly known: boolean;
  readonly sure?: Sure;
}
/** Something that happens along the way of a record, and that is worth stopping for. */
export interface Step {
  readonly year: number;
  readonly title: string;
  readonly say: string;
  readonly when: string;
  readonly source: string;
  readonly sure?: Sure;
  readonly note?: string;
  /** The record it belongs to, when it is one of its own. Everybody there shares it. */
  readonly of?: Entry;
  /** How wide a view suits it, in metres. */
  readonly across: number;
}
export interface Plain {
  readonly id: string;
  readonly name: string;
  readonly say: string;
  readonly when?: string;
  readonly sure?: Sure;
  readonly note?: string;
  readonly sources: readonly Source[];
  readonly ties: readonly {
    readonly as: Link['as'];
    readonly id: string;
    readonly name: string;
    readonly type: string;
  }[];
}

/**
 * The world as records. It answers where a record is at a date, what happens along its way, and what is worth showing in
 * a view. No person, place or event has a line of its own in here.
 */
/** All that it has been called. */
export const namesOf = (e: Pick<Entry, 'name' | 'names'>): string[] => [
  e.name,
  ...(e.names ?? []).map((n) => n.name),
];

export class Records {
  readonly all: readonly Entry[];
  readonly lenses: readonly Lens[];
  readonly tags: Tags;
  readonly sources: Readonly<Record<string, Source>>;
  /** What cannot be true. A record with an entry here should not be shown. */
  readonly troubles: { readonly id: string; readonly say: string }[] = [];
  readonly #by = new Map<string, Entry>();
  readonly #tags = new Map<Entry, readonly string[]>();
  readonly #back = new Map<string, (Link & { readonly from: string })[]>();
  readonly #spans = new Map<string, Span>();
  readonly #ways = new Map<string, Timed[]>();
  readonly #lines = new Map<string, Line | null>();
  readonly #steps = new Map<string, readonly Step[]>();

  constructor(
    all: readonly Entry[],
    sources: Readonly<Record<string, Source>>,
    lenses: readonly Lens[],
    tags: Tags = {},
  ) {
    this.tags = tags;
    this.all = all;
    this.sources = sources;
    this.lenses = lenses;
    for (const e of all) {
      if (this.#by.has(e.id)) this.#wrong(e, 'has the name of another record');
      this.#by.set(e.id, e);
    }
    for (const e of all) {
      for (const l of e.links ?? []) {
        const list = this.#back.get(l.to) ?? [];
        list.push({ ...l, from: e.id });
        this.#back.set(l.to, list);
      }
    }
    for (const e of all) this.#spans.set(e.id, this.#spanOf(e));
    for (const e of all) this.#ways.set(e.id, this.#wayOf(e));
  }

  #wrong(e: Entry, say: string): void {
    this.troubles.push({ id: e.id, say });
  }
  get(id: string): Entry | undefined {
    return this.#by.get(id);
  }
  /** The dates that a record covers. */
  span(e: Entry): Span {
    return this.#spans.get(e.id)!;
  }

  #spanOf(e: Entry): Span {
    if (e.when) return readWhen(e.when);
    const w = e.repeats ? [] : (e.where ?? []).flatMap((s) => (s.when ? [readWhen(s.when)] : []));
    const from = w.length ? Math.min(...w.map((x) => x.from)) : -Infinity;
    const to = w.length ? Math.max(...w.map((x) => x.to)) : Infinity;
    const end = (at: number): Window => ({ from: at, to: at, doubt: false });
    return { from, to, starts: end(from), ends: end(to), doubt: false };
  }

  /** The point on the ground that a place means, if it is one that stays where it is. */
  #fixed(at: At | undefined): LonLat | undefined {
    if (typeof at === 'string') {
      const e = this.#by.get(at);
      return e?.where?.length === 1 ? this.#fixed(e.where[0]!.at) : undefined;
    }
    return at && 'point' in at ? at.point : undefined;
  }

  /** The body that a place is on the ground of. */
  #body(at: At | undefined, deep = 0): string | undefined {
    if (typeof at !== 'string') return at && 'on' in at ? at.on : undefined;
    return deep > 6 ? undefined : this.#body(this.#by.get(at)?.where?.[0]?.at, deep + 1);
  }
  /** The way from one place to another in metres, over the ground of the body that both are on. */
  #far(a: At, b: At): number | undefined {
    const [p, q] = [this.#fixed(a), this.#fixed(b)];
    const on = this.#body(a);
    return p && q && on === this.#body(b) ? (apart(p, q) * this.radius(on)) / EARTH : undefined;
  }
  /** Half of how wide a body is, in metres. */
  radius(body?: string): number {
    const size = body && body !== 'earth' ? this.#by.get(body)?.size : undefined;
    return size ? size / 2 : EARTH;
  }

  /** The stays in order. Being there at an event counts as a stay, so it is not written down twice. */
  #wayOf(e: Entry): Timed[] {
    const whole = this.span(e);
    if (e.repeats) {
      return (e.where ?? []).map((stay) => {
        const [a, b] = stay.when!.split('/').map((x) => readWhen(`2001-${x.replace('--', '')}`));
        const [starts, ends] = [a!, b ?? a!];
        return { stay, from: starts.from - 2001, to: ends.to - 2001, starts, ends };
      });
    }
    const way: Timed[] = (e.where ?? []).map((stay) => {
      const { from, to, starts, ends } = stay.when ? readWhen(stay.when) : whole;
      return { stay, from, to, starts, ends };
    });
    for (const l of this.#back.get(e.id) ?? []) {
      if (l.as === 'there') this.#attend(e, way, this.#by.get(l.from)!, l);
    }
    for (let i = 1; i < way.length; i++) this.#fit(e, way[i - 1]!, way[i]!);
    return way;
  }

  #attend(e: Entry, way: Timed[], event: Entry, link: Link): void {
    const at = event.where?.[0]?.at;
    const here = this.#fixed(at);
    const span = this.span(event);
    if (!here || span.to - span.from > 0.5) return;
    const sure = link.sure ?? event.where?.[0]?.sure;
    const stay: Stay = {
      at: at!,
      when: event.when!,
      source: link.source ?? event.source,
      ...(sure ? { sure } : {}),
    };
    const own: Timed = { stay, from: span.from, to: span.to, starts: span.starts, ends: span.ends };
    // stays with doubtful dates can overlap, so of those that fit the date it is the nearest one
    const near = way
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => s.from < span.to - DAY / 2 && s.to > span.from + DAY / 2)
      .map((o) => ({ ...o, far: this.#far(at!, o.s.stay.at) ?? Infinity }))
      .sort((p, q) => p.far - q.far)[0];
    if (!near) {
      const k = way.findIndex((s) => s.from >= span.to - DAY);
      way.splice(k < 0 ? way.length : k, 0, own);
      return;
    }
    const { s, i, far } = near;
    if (far === Infinity) return;
    if (far > 1.5e5) {
      this.#wrong(e, `was ${Math.round(far / 1000)} km away from ${event.id}, which says it was there`);
      return;
    }
    if (far < 1500) return;
    // a short trip out of a longer stay
    const cut: Timed[] = [];
    const sharp = (at_: number): Window => ({ from: at_, to: at_, doubt: false });
    if (span.from - DAY > s.from) cut.push({ ...s, to: span.from - DAY, ends: sharp(span.from - DAY) });
    cut.push(own);
    if (span.to + DAY < s.to) {
      const { say: _, via: __, title: ___, ...rest } = s.stay;
      cut.push({ ...s, stay: rest, from: span.to + DAY, starts: sharp(span.to + DAY) });
    }
    way.splice(i, 1, ...cut);
  }

  /**
   * Two stays may share a date that is known only to the month or the year. The one that is known less well gives way and
   * leaves time for the journey. It is a mistake only when the dates cannot be made to fit at all.
   */
  #fit(e: Entry, a: Timed, b: Timed): void {
    if (a.ends.from > b.starts.to + 1e-9) {
      this.#wrong(e, `is in two places at once, in ${a.stay.when} and in ${b.stay.when}`);
    }
    const far = this.#far(a.stay.at, b.stay.at) ?? 0;
    // nothing went more than about 600 km in a day before the railways
    if (b.from < 1830 && far > 1.5e5 && b.starts.to - a.ends.from < (far / 6e5) * DAY) {
      this.#wrong(e, `goes ${Math.round(far / 1000)} km too fast to be there in ${b.stay.when}`);
    }
    const short = a.to + Math.min(0.12, (far / 1.2e5) * DAY) - b.from;
    if (short <= 0) return;
    if (a.ends.to - a.ends.from >= b.starts.to - b.starts.from) a.to = Math.max(a.from, a.to - short);
    else b.from = Math.min(b.to, b.from + short);
    if (a.to > b.from) {
      const middle = (a.to + b.from) / 2;
      a.to = Math.max(a.from, middle);
      b.from = Math.max(a.to, middle);
    }
  }

  /** The way over the ground into the stay after number `i`. */
  #leg(e: Entry, way: readonly Timed[], i: number): Line | undefined {
    const key = `${e.id} ${i}`;
    let line = this.#lines.get(key);
    if (line === undefined) {
      const [a, b] = [way[i]!, way[(i + 1) % way.length]!];
      // from one body to another there is no way over the ground
      const same = this.#body(a.stay.at) === this.#body(b.stay.at);
      const from = this.#fixed(a.stay.at) ?? this.#carried(a.stay.at, a.to);
      const to = this.#fixed(b.stay.at) ?? this.#carried(b.stay.at, b.from);
      line = from && to && same ? lineOf([from, ...(b.stay.via ?? []), to]) : null;
      this.#lines.set(key, line);
    }
    return line ?? undefined;
  }
  #carried(at: At, year: number): LonLat | undefined {
    const by = typeof at === 'string' ? this.#by.get(at) : undefined;
    return by && this.where(by, year)?.ground;
  }

  /** Where a record is at a date, or nothing if it is not anywhere then. */
  where(e: Entry, year: number, deep = 0): Where | undefined {
    const way = this.#ways.get(e.id)!;
    if (!way.length || deep > 6) return undefined;
    if (e.repeats) return this.#round(e, way, year);
    const { from, to } = this.span(e);
    if (year < from || year > to) return undefined;
    if (way.length === 1 && !way[0]!.stay.when) return this.#place(way[0]!.stay, year, deep);
    const next = way.findIndex((s) => year < s.from);
    const s = way[(next < 0 ? way.length : next) - 1];
    if (!s) return undefined;
    if (year <= s.to) return this.#place(s.stay, year, deep);
    if (next < 0) return undefined;
    const line = this.#leg(e, way, next - 1);
    const b = way[next]!;
    if (!line) {
      const at = this.#place(s.stay, s.to, deep);
      return at && { ...at, known: false, lost: true };
    }
    const leaves = this.#leaves(s, b, line);
    if (year < leaves) return { ...this.#moving(s.stay, line.points[0]!), lost: true };
    return this.#moving(b.stay, along(line, (year - leaves) / (b.from - leaves)));
  }
  /** When it set out. A year between two places is not a year on the road, so the way is given the time it needs. */
  #leaves(a: Timed, b: Timed, line: Line): number {
    const needs = (line.run.at(-1)! / 5e4 + 3) * DAY;
    return b.from - a.to > Math.max(2 * needs, 60 * DAY) ? b.from - needs : a.to;
  }
  #moving(stay: Stay, ground: LonLat): Where {
    const on = this.#body(stay.at);
    return { ...(on && { on }), ground, known: false, stay, ...(stay.sure ? { sure: stay.sure } : {}) };
  }

  #place(stay: Stay, year: number, deep: number): Where | undefined {
    const { at } = stay;
    const own = { known: true, stay, ...(stay.sure ? { sure: stay.sure } : {}) };
    if (typeof at === 'string') {
      const by = this.#by.get(at);
      const w = by && this.where(by, year, deep + 1);
      return w && { ...w, ...own, known: w.known };
    }
    if ('point' in at)
      return { on: at.on, ground: at.point, ...(at.borders ? { borders: at.borders } : {}), ...own };
    if ('everywhere' in at) return { space: [0, 0, 0], everywhere: true, ...own };
    if ('round' in at) {
      const from = orbitAt(at.orbit, year - readWhen(at.orbit.closest).from);
      return {
        space: at.round === 'sun' ? this.#fromEarth(from, year) : from,
        orbit: at.orbit,
        ...own,
      };
    }
    const d = at.away[0] * UNIT[at.away[1]];
    const [x, y, z] = toward(at.toward);
    return { space: this.#fromEarth([x * d, y * d, z * d], year), ...own };
  }
  /** Where the Sun is, in metres from the Earth. The Earth's own path is a record like any other. */
  sun(year: number): Metres {
    const at = this.#by.get('earth')?.where?.[0]?.at;
    if (!at || typeof at === 'string' || !('round' in at)) return [0, 0, 0];
    const [x, y, z] = orbitAt(at.orbit, year - readWhen(at.orbit.closest).from);
    return [-x, -y, -z];
  }
  #fromEarth(p: Metres, year: number): Metres {
    const s = this.sun(year);
    return [p[0] + s[0], p[1] + s[1], p[2] + s[2]];
  }

  /** What comes round again every year. */
  #round(e: Entry, way: readonly Timed[], year: number): Where | undefined {
    const span = this.span(e);
    if (year < span.from || year > span.to) return undefined;
    const f = year - Math.floor(year);
    for (let i = 0; i < way.length; i++) {
      const [a, b] = [way[i]!, way[(i + 1) % way.length]!];
      const end = a.to < a.from ? a.to + 1 : a.to;
      const next = b.from < a.from ? b.from + 1 : b.from;
      const g = f < a.from ? f + 1 : f;
      if (g >= a.from && g <= end) return this.#place(a.stay, year, 0);
      if (g > end && g < next) {
        const line = this.#leg(e, way, i);
        return line && this.#moving(b.stay, along(line, (g - end) / (next - end)));
      }
    }
    return undefined;
  }

  /**
   * The whole way of a record over the ground, in order of time. A point is known if it is where the record is said to have
   * been, and lies between two of those if not. A stay gives two points, for its beginning and its end. It is the way over
   * one body, which is the Earth if no other is asked for.
   */
  path(e: Entry, on = 'earth'): PathPoint[] {
    const way = this.#ways.get(e.id)!;
    const out: PathPoint[] = [];
    if (e.repeats) return out;
    way.forEach((s, i) => {
      if ((this.#body(s.stay.at) ?? on) !== on) return;
      const at = this.#fixed(s.stay.at);
      const sure = s.stay.sure ? { sure: s.stay.sure } : {};
      if (at) out.push({ at, year: s.from, known: true, ...sure }, { at, year: s.to, known: true, ...sure });
      else if (typeof s.stay.at === 'string' && this.#by.has(s.stay.at)) {
        // it goes where the thing goes that carries it
        const carrier = this.#by.get(s.stay.at)!;
        for (const p of this.path(carrier, on)) {
          if (p.year >= s.from && p.year <= s.to) out.push({ ...p, ...sure });
        }
      }
      const b = way[i + 1];
      const line = b && b.from > s.to ? this.#leg(e, way, i) : undefined;
      if (!b || !line) return;
      const long = line.run.at(-1)! || 1;
      const leaves = this.#leaves(s, b, line);
      if (leaves > s.to) out.push({ at: line.points[0]!, year: leaves, known: false });
      line.points.slice(1, -1).forEach((p, k) => {
        const year = leaves + ((b.from - leaves) * line.run[k + 1]!) / long;
        out.push({ at: p, year, known: false, ...(b.stay.sure ? { sure: b.stay.sure } : {}) });
      });
    });
    return out;
  }

  /** What happens along the way of a record, in order of time. */
  steps(e: Entry): readonly Step[] {
    const held = this.#steps.get(e.id);
    if (held) return held;
    const life = this.span(e);
    const out: Step[] = [];
    for (const l of this.#back.get(e.id) ?? []) {
      const of = this.#by.get(l.from)!;
      if (!of.when || !of.where || !of.say) continue;
      const w = this.span(of);
      const sure = l.sure ?? of.where[0]!.sure;
      out.push({
        year: (Math.max(w.from, life.from) + Math.min(w.to, life.to, w.from + 3 * DAY)) / 2,
        title: of.name,
        say: of.say,
        when: of.when,
        source: of.source,
        of,
        across: of.arrive?.across ?? Math.min(9e5, Math.max(2.5e5, of.matters.across / 6)),
        ...(sure ? { sure } : {}),
        ...(of.note ? { note: of.note } : {}),
      });
    }
    for (const { stay, from, to } of e.repeats ? [] : this.#ways.get(e.id)!) {
      if (!stay.say) continue;
      const place = typeof stay.at === 'string' ? this.#by.get(stay.at) : undefined;
      out.push({
        year: Math.min(from + DAY / 2, (from + to) / 2),
        title: stay.title ?? (place ? this.nameAt(place, from) : e.name),
        say: stay.say,
        when: stay.when ?? e.when ?? '',
        source: stay.source ?? e.source,
        across: 9e5,
        ...(stay.sure ? { sure: stay.sure } : {}),
      });
    }
    out.sort((a, b) => a.year - b.year);
    this.#steps.set(e.id, out);
    return out;
  }

  /** The few that can be picked, and beside each other those of one type. */
  chosen(type?: string): Entry[] {
    return this.all.filter((e) => e.chosen && (!type || e.type === type));
  }

  /** Everything that a record is tied to, whichever of the two the tie is written on. */
  tied(e: Entry): { readonly as: Link['as']; readonly other: Entry; readonly link: Link }[] {
    const to = (e.links ?? []).flatMap((link) => {
      const other = this.#by.get(link.to);
      return other ? [{ as: link.as, other, link }] : [];
    });
    const from = (this.#back.get(e.id) ?? []).map((link) => ({
      as: link.as,
      other: this.#by.get(link.from)!,
      link,
    }));
    return [...to, ...from];
  }
  /** Who and what was there at an event. */
  present(event: Entry): Entry[] {
    return (event.links ?? []).flatMap((l) => (l.as === 'there' ? (this.#by.get(l.to) ?? []) : []));
  }
  /** All that an asset is tagged with, and every wider tag above those. */
  tagsOf(e: Entry): readonly string[] {
    let all = this.#tags.get(e);
    if (!all) {
      all = upward(this.tags, e.tags ?? [e.kind ?? e.type, e.type]);
      this.#tags.set(e, all);
    }
    return all;
  }
  /** What it was called at a date. In a year in which that changed, the newer name. */
  nameAt(e: Entry, year: number): string {
    const then = e.names?.findLast((n) => {
      const w = readWhen(n.when);
      return year >= w.from && year < w.to;
    });
    return then?.name ?? e.name;
  }
  /** Whether a lens takes it in. Every tag is a lens, and those in `lenses.json` are the ones that are offered. */
  through(e: Entry, lens?: string): boolean {
    if (!lens) return true;
    const named = this.lenses.find((l) => l.id === lens);
    const wanted = named ? named.tags : [lens];
    return !wanted || this.tagsOf(e).some((t) => wanted.includes(t));
  }
  /** Everything whose name or tags have all of these words in them. The best known come first. */
  search(words: string): Entry[] {
    const asked = plain(words).split(' ').filter(Boolean);
    if (!asked.length) return [];
    const hits = this.all.filter((e) => {
      const text = plain([...namesOf(e), ...this.tagsOf(e).map((t) => this.tags[t]?.name ?? t)].join(' '));
      return asked.every((w) => ` ${text}`.includes(` ${w}`));
    });
    const named = (e: Entry): number =>
      namesOf(e).some((n) => ` ${plain(n)}`.includes(` ${asked[0]}`)) ? 1 : 0;
    return hits.sort((a, b) => named(b) - named(a) || b.matters.across - a.matters.across);
  }
  /** Where a reader is taken to. What has no place of its own is met at something that has. */
  arrival(e: Entry): { readonly at: Entry; readonly year: number; readonly across: number } | undefined {
    const at = e.arrive?.at ? this.#by.get(e.arrive.at) : e.where ? e : this.holders(e)[0];
    if (!at) return undefined;
    const { from, to } = this.span(at);
    const w = e.arrive ? readWhen(e.arrive.when) : { from, to: Math.min(to, from + 1) };
    return { at, year: (w.from + w.to) / 2, across: e.arrive?.across ?? at.matters.across / 4 };
  }

  /** Who and what holds an idea at a date, or has an electron in it. What has no place is wherever they are. */
  holders(idea: Entry, year?: number): Entry[] {
    return (idea.links ?? []).flatMap((l) => {
      if (l.as !== 'held by' && l.as !== 'found in') return [];
      const w = l.when ? readWhen(l.when) : undefined;
      return w && year !== undefined && (year < w.from || year > w.to) ? [] : (this.#by.get(l.to) ?? []);
    });
  }

  /** The object that an asset belongs to. A person belongs to the Earth, and the Earth to the Solar System. */
  objectOf(e: Entry, deep = 0): string | undefined {
    if (e.within) return e.within;
    const at = e.where?.[0]?.at;
    if (at === undefined || deep > 6) return undefined;
    if (typeof at === 'string') {
      const by = this.#by.get(at);
      return by && this.objectOf(by, deep + 1);
    }
    if ('on' in at) return at.on;
    if ('round' in at) return at.round === 'sun' ? 'solar-system' : at.round;
    return 'toward' in at ? 'galaxy' : 'universe';
  }
  /** An object and all that hold it, from the inside out. */
  within(object: string): string[] {
    const out = [object];
    for (let e = this.#by.get(object); e; e = this.#by.get(out.at(-1)!)) {
      const next = this.objectOf(e);
      if (!next || out.includes(next)) break;
      out.push(next);
    }
    return out;
  }
  /** The ideas that an asset is tied to, at a date if there is one. If there are any, it lies on the border with the world of the mind. */
  minds(e: Entry, year?: number): Entry[] {
    const then = this.tied(e).filter(({ link }) => {
      const w = link.when && year !== undefined ? readWhen(link.when) : undefined;
      return !w || (year! >= w.from && year! <= w.to);
    });
    return [...new Set(then.flatMap((t) => (t.other.type === 'idea' ? [t.other] : [])))];
  }
  /** What a plain page needs, with every name looked up, for an asset that has no page of its own. */
  plain(id: string): Plain | undefined {
    const e = this.#by.get(id);
    if (!e) return undefined;
    const places = (e.where ?? []).flatMap((s) => s.source ?? []);
    const sources = [...new Set([e.source, ...places, ...(e.links ?? []).flatMap((l) => l.source ?? [])])];
    const sure = e.where?.length === 1 ? e.where[0]!.sure : undefined;
    return {
      id,
      name: e.name,
      say: e.say ?? '',
      ...(e.when && { when: e.when }),
      ...(sure && { sure }),
      ...(e.note && { note: e.note }),
      sources: sources.flatMap((s) => this.sources[s] ?? []),
      ties: this.tied(e).map((t) => ({ as: t.as, id: t.other.id, name: t.other.name, type: t.other.type })),
    };
  }

  /** What is worth showing, where it is and how strongly it is there, with what matters most first. */
  worth(s: State): { readonly entry: Entry; readonly where: Where; readonly strength: number }[] {
    const out: { entry: Entry; where: Where; strength: number }[] = [];
    for (const entry of this.all) {
      const k = strength(this, entry, s);
      if (k <= 0) continue;
      const w = this.span(entry);
      const where = this.where(entry, Math.max(w.from, Math.min(w.to, s.year)));
      if (where) out.push({ entry, where, strength: k });
    }
    return out.sort((a, b) => b.entry.matters.across - a.entry.matters.across);
  }
}
