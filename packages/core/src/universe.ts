import {
  byPlace,
  byTime,
  type Change,
  chord,
  EARTH,
  EDGE,
  Finder,
  isAny,
  type LonLat,
  upTo,
  type View,
  x,
  y,
  z,
} from '@hkp/finder';
import { read, write } from './address.ts';
import type { Asset, Held, Loose, Shelf } from './asset.ts';
import { changed, type Goal, type Journey, journeyIn, type State } from './state.ts';

export interface Lens {
  readonly id: string;
  readonly name: string;
  /** It shows whatever has at least one of these. Without any, it shows everything. */
  readonly tags?: readonly string[] | undefined;
}

/** What only whoever draws the universe can know: the shape of the picture and the speed of its clock. */
export interface Sight {
  /** How far the corners are from the middle, as a share of the shorter side. */
  readonly corner: number;
  /** How far off the eye stands, as a share of the shorter side. From close by the ground bends out of sight sooner. */
  readonly off: number;
  /** How many assets there is room for on the ground. */
  readonly room: number;
  /** How many years the clock is about here, if it goes faster than what is known to change would allow. */
  readonly stretch?: number;
}

/** How far from the middle of a view the ground can be seen, in metres along it, with the last of it left out. */
export function reachOf(across: number, { corner, off }: Sight, radius = EARTH): number {
  const horizon = radius * Math.acos(radius / (radius + across * off));
  return Math.min(across * corner, horizon * 0.92);
}

/** An asset that can be seen now. */
export interface Seen {
  readonly asset: Asset;
  readonly id: string;
  /** From 0 to 1. It rises and falls smoothly, so nothing pops in. */
  readonly strength: number;
  /** It can be picked, because it is there clearly enough and there is something to open. */
  readonly touch: boolean;
  /** Where it is on the ground of what is held. What is out in space, or is only held by something, has no such place. */
  readonly at?: LonLat;
  /** How large it is at this date, in what its kind is counted in, if anybody knows. */
  readonly size?: number;
  /** Who and what holds it, if it has no place of its own. */
  readonly by?: readonly string[];
}

/** How long a time the view is about where nothing is known to change, in years. */
const AGES = 1e10;
/** Half of an asset has to be there before it can be picked. */
const CLEAR = 0.5;
/** An asset that is less there than this is not there. */
const FAINT = 0.004;

/**
 * The one universe. It has one state, and one way to change it, which is to ask. Whoever draws it carries the eye through
 * space and time and says where it is in every frame. Everybody else only asks and looks, so a link on a page, a name in
 * the picture and a globe on the mini-map all move the world in the same way.
 */
export class Universe {
  readonly lenses: readonly Lens[];
  readonly objects: Readonly<Record<string, Held>>;
  readonly #shelves: Shelf[] = [];
  readonly #finders = new Map<string, Finder>();
  readonly #loose: Loose[] = [];
  readonly #same: string[] = [];
  readonly #now: () => number;
  readonly #watchers = new Set<() => void>();
  readonly #steps = new Set<(left: string, came: string) => void>();
  #written: (id: string) => boolean = () => false;
  #state: State;
  /** Where a journey that has begun will end. */
  #bound: Journey | undefined;
  #sight: Sight = { corner: 0.9, off: 2, room: 40 };
  #carry: ((to: Journey) => void) | undefined;
  /** Whether what was picked has come into the picture. */
  #met = false;
  #seen: readonly Seen[] | undefined;
  #change: { key: string; is: Change } | undefined;
  #held: { of: string | undefined; ids: ReadonlySet<string> } = { of: undefined, ids: new Set() };

  constructor(o: {
    readonly start: State;
    readonly objects: Readonly<Record<string, Held>>;
    readonly lenses: readonly Lens[];
    /** Seconds, for fading in what has just come. */
    readonly now?: () => number;
  }) {
    this.#state = o.start;
    this.objects = o.objects;
    this.lenses = o.lenses;
    this.#now = o.now ?? (() => performance.now() / 1000);
  }

  get state(): State {
    return this.#state;
  }

  /** Puts a set of assets into the universe. That is all there is to adding anything. */
  add(shelf: Shelf): void {
    this.#shelves.push(shelf);
    this.#loose.push(...(shelf.loose ?? []));
    this.#same.push(...(shelf.same ?? []));
    for (const [on, atlas] of Object.entries(shelf.atlases)) this.finder(on).add(atlas);
    if (shelf.same) for (const f of this.#finders.values()) f.leave(shelf.same);
    this.#seen = undefined;
    this.#held = { of: undefined, ids: new Set() };
  }
  /** What finds things on the ground of one object. */
  finder(on: string): Finder {
    let f = this.#finders.get(on);
    if (!f) {
      f = new Finder(this.#now, this.objects[on]?.radius);
      f.leave(this.#same);
      this.#finders.set(on, f);
    }
    return f;
  }
  asset(id: string): Asset | undefined {
    for (const s of this.#shelves) {
      const a = s.asset(id);
      if (a) return a;
    }
    return undefined;
  }
  /** Where an asset is on the ground at a date. What has no place of its own is where the first is that holds it. */
  where(id: string, year: number): LonLat | undefined {
    for (const s of this.#shelves) {
      const at = s.asset(id) && s.where(id, year);
      if (at) return at;
    }
    const by = this.#loose.find((l) => l.asset.id === id)?.holders?.(year)[0];
    return by === undefined ? undefined : this.where(by, year);
  }

  // ---------------------------------------------------------------------------------------------------------- changing it

  /**
   * Asks for another state. What can be done at once is done, and the rest is given to whoever carries the eye. If nobody
   * does, the universe is simply there.
   */
  go(goal: Goal): void {
    this.#go(goal, true);
  }
  #go(goal: Goal, step: boolean): void {
    const journey = journeyIn(goal);
    // a reader can take back what they opened, closed or went to, and not each turn of the ball
    const left =
      step && ('page' in goal || 'picked' in goal || 'mind' in goal || goal.object)
        ? this.address
        : undefined;
    if (!journey || !this.#carry) this.#set(goal);
    else {
      const { object, across, year, at, running, ...rest } = goal;
      this.#set(rest);
      this.#bound = journey;
      this.#carry(journey);
    }
    if (left === undefined) return;
    const came = this.address;
    if (came !== left) for (const tell of this.#steps) tell(left, came);
  }
  /**
   * Goes to an object or an asset, to where and when it is seen best. What is in the picture already is met at the date
   * that the reader has come to, and so is anybody who is alive then, and the view goes along with them from there. A page
   * that is open turns to it, if there is one about it.
   */
  visit(id: string, goal: Goal = {}): void {
    this.#visit(id, goal, true);
  }
  #visit(id: string, goal: Goal, step: boolean): void {
    const s = this.#state;
    const a = this.asset(id);
    const held = this.#body(id);
    const name = (held && this.objects[held]?.record) ?? id;
    const nothing = {
      ...{ picked: null, track: null, mind: null },
      ...(s.page && this.#written(name) && { page: name }),
      // a date that somebody names is a moment to look at
      ...(goal.year !== undefined && { running: false }),
    } as const;
    if (held) {
      this.#go({ ...nothing, object: held, ...goal }, step);
      return;
    }
    if (!a) {
      this.#go({ ...nothing, picked: id, ...goal }, step);
      return;
    }
    const here = this.seen.some((o) => o.id === id && o.strength >= CLEAR);
    const stays = this.#placed(a, s.year) && (a.goes || here);
    const year = goal.year ?? (stays ? s.year : a.arrive.year);
    // an idea is reached through somebody who held it
    const by = a.arrive.at ?? this.#loose.find((l) => l.asset === a)?.holders?.(year)[0];
    const object = this.#holding(a.on ?? (by === undefined ? undefined : this.asset(by)?.on));
    const at = this.where(by ?? id, year);
    const wide = a.arrive.across;
    // nobody is taken further away from what they see, and nobody is left too close to what they have not seen yet
    const across =
      object === s.object ? Math.min(wide, here ? s.across : Math.max(wide * 0.3, s.across)) : wide;
    const along = s.track !== undefined && this.#lives(s.track, year);
    this.#go(
      {
        running: !!a.goes,
        ...nothing,
        ...(object && { object, across, year }),
        ...(at && { at }),
        picked: id,
        track: a.goes ? id : along ? s.track! : null,
        ...goal,
      },
      step,
    );
  }
  /** The nearest that can be held, of an object and all that hold it. */
  #holding(id: string | undefined): string | undefined {
    if (id === undefined) return undefined;
    return this.#body(id) ?? this.#holding(this.asset(id)?.on);
  }
  /** What the view can be held on by this name, or by the name of its record. */
  #body(id: string): string | undefined {
    return this.objects[id] ? id : Object.keys(this.objects).find((o) => this.objects[o]!.record === id);
  }
  /** Whether it is there at a date, and somebody knows where. */
  #placed(a: Asset, year: number): boolean {
    if (year < a.from || year > a.to) return false;
    const l = this.#loose.find((o) => o.asset === a);
    if (l) return !l.where || !!l.where(year);
    return (
      a.on === undefined ||
      this.finder(a.on)
        .marks(a.id)
        .some((m) => year >= m.from && year <= m.to)
    );
  }
  #lives(id: string, year: number): boolean {
    const a = this.asset(id);
    return !!a && year >= a.from && year <= a.to;
  }
  /** Picks what is already in the picture, or lets go of it. The universe stays where it is. */
  pick(id: string | null): void {
    if (id === (this.#state.picked ?? null)) return;
    this.go({ picked: id, ...(id && this.#state.page && this.#written(id) && { page: id }) });
  }
  /** Follows a link. It says whether the link led into the universe. A step that is taken back is not told again. */
  follow(link: string, back = false): boolean {
    const to = read(link);
    if (!to || (!this.#body(to.id) && !this.asset(to.id) && !to.at)) return false;
    const { id, ...goal } = to;
    // what is not in the link was not there, unless it is somebody whom the view goes along with anyway
    const none = { page: null, ...(!this.asset(id)?.goes && { track: null }) };
    this.#visit(id, back ? { ...none, ...goal } : goal, !back);
    return true;
  }
  /**
   * This very view as a link, or the one that the reader is on the way to. Following it leads back here, so whoever wants
   * to return to where they were only has to keep it.
   */
  get address(): string {
    const { running: _, picked, page, track, across, at, ...rest } = this.#state;
    const { running: __, ...bound } = this.#bound ?? {};
    const object = bound.object ?? rest.object;
    const id = picked ?? object;
    return write({
      ...rest,
      // where a journey leads only to an object, how close to stand there is for whoever draws it to say
      ...(!bound.object && { across, ...(this.objects[object]?.radius && { at }) }),
      ...bound,
      object,
      id,
      ...(page && { page }),
      ...(track && track !== id && { track }),
    });
  }
  /**
   * Tells whoever keeps the steps of the reader, such as the history of a browser: where they left from and where they went,
   * as links.
   */
  onstep(tell: (left: string, came: string) => void): void {
    this.#steps.add(tell);
  }
  /** Says which things have a page about them, so that an open page can turn to what is picked. */
  pages(written: (id: string) => boolean): void {
    this.#written = written;
  }

  // ------------------------------------------------------------------------------------------------------ for who draws it

  /** Takes over the journeys. There is one eye, so there is one of these. */
  carry(by: (to: Journey) => void): void {
    this.#carry = by;
  }
  /**
   * Says where the eye is now, and anything else that came about without a step of the reader's. It is called in every
   * frame, and `going` is true for as long as a journey lasts.
   */
  moved(now: Goal, sight?: Sight, going = false): void {
    if (sight) this.#sight = sight;
    if (!going) this.#bound = undefined;
    this.#set(now);
    const { picked } = this.#state;
    if (going || picked === undefined) return;
    // what was picked is let go when it is out of the picture, by its date or by its place
    const here = this.seen.some((s) => s.id === picked);
    if (this.#met && !here) this.#set({ picked: null });
    else this.#met = here;
  }

  #set(goal: Goal): void {
    const was = this.#state;
    this.#state = changed(was, goal);
    if (this.#state.picked !== was.picked) this.#met = false;
    this.#seen = undefined;
    for (const w of [...this.#watchers]) w();
  }
  /** Tells somebody whenever one thing about the universe is another. It is told once at the start as well. */
  watch<T>(pick: (s: State) => T, tell: (is: T, was: T | undefined) => void): () => void {
    let was: T | undefined;
    let first = true;
    const look = (): void => {
      const is = pick(this.#state);
      if (!first && Object.is(is, was)) return;
      const old = was;
      [was, first] = [is, false];
      tell(is, old);
    };
    this.#watchers.add(look);
    look();
    return () => this.#watchers.delete(look);
  }

  // ----------------------------------------------------------------------------------------------------- what can be seen

  get #tags(): readonly string[] | undefined {
    const { lens } = this.#state;
    const named = this.lenses.find((l) => l.id === lens);
    // every tag is a lens as well, and those with a name are the ones that are offered
    return named ? named.tags : [lens];
  }
  /** The lenses through which there is anything to see on what is held, at one date or another. */
  get offered(): readonly Lens[] {
    const { object } = this.#state;
    const sorts = this.#shelves.flatMap((s) => s.atlases[object]?.contents.sorts ?? []);
    // on a world it is what is on the ground that counts, and not what goes round it
    const ground = sorts.length > 0;
    const loose = this.#loose.filter((l) =>
      l.holders ? ground : l.asset.on === object && (!ground || l.where !== undefined),
    );
    const here = [...sorts, ...loose.map((l) => l.asset)];
    return this.lenses.filter(({ tags }) => !tags || here.some((h) => isAny(h, tags)));
  }
  /** Whether the lens shows things of this sort. */
  shows(...tags: string[]): boolean {
    const wanted = this.#tags;
    return !wanted || tags.some((t) => wanted.includes(t));
  }
  /** What was picked and everything that is tied to it, and whoever the view goes along with. */
  get held(): ReadonlySet<string> {
    const { picked, track } = this.#state;
    const of = `${picked ?? ''} ${track ?? ''}`;
    if (of !== this.#held.of) {
      const a = picked === undefined ? undefined : this.asset(picked);
      this.#held = {
        of,
        ids: new Set([picked, track, ...(a?.links ?? []).map((l) => l.to)].flatMap((i) => i ?? [])),
      };
    }
    return this.#held.ids;
  }

  /** How far from the middle anything can be seen, in metres along the ground. */
  get reach(): number {
    return reachOf(this.#state.across, this.#sight, this.objects[this.#state.object]?.radius);
  }

  /** How much changes in this view, at every date. A clock can take its speed from it. */
  get change(): Change {
    const { object, across, at, lens } = this.#state;
    const f = this.finder(object);
    // it is worked out again when the view has changed by about a tenth of itself
    const step = Math.max(1e-6, across / 1.1e6);
    const key = [
      object,
      lens,
      f.version,
      Math.round(Math.log2(across) * 6),
      Math.round(at[0] / step),
      Math.round(at[1] / step),
      this.#sight.corner.toFixed(1),
      this.#sight.off.toFixed(1),
    ].join();
    if (this.#change?.key !== key) {
      const view = { at, across, reach: this.reach };
      const is = f.change({ ...view, tags: this.#tags });
      // through a lens for ideas nothing on the ground changes, and the clock goes by those who hold them
      this.#change = { key, is: is.total ? is : f.change(view) };
    }
    return this.#change.is;
  }
  /** For how many years on either side of the date there is as much to see as a person can take in at a time. */
  get stretch(): number {
    return Math.min(AGES, this.#sight.stretch ?? AGES, this.change.stretch(this.#state.year));
  }

  /** Everything that can be seen in this state and nothing else, with what matters most first. */
  get seen(): readonly Seen[] {
    if (this.#seen) return this.#seen;
    const { object, across, at, year, running } = this.#state;
    const { stretch, held, reach } = this;
    const tags = this.#tags;
    const view: View = {
      ...{ at, across, year, stretch, held, reach, tags },
      room: this.#sight.room,
      ...(running && { soon: year + Math.min(stretch * 2.5, 1e9) }),
    };
    const all = new Map<string, Seen>();
    const put = (asset: Asset, strength: number, more: Pick<Seen, 'at' | 'size' | 'by'>): void => {
      if (strength <= FAINT || strength <= (all.get(asset.id)?.strength ?? 0)) return;
      const opens = asset.say || asset.page || asset.goes || more.size;
      all.set(asset.id, { asset, id: asset.id, strength, touch: strength >= CLEAR && !!opens, ...more });
    };
    for (const f of this.finder(object).look(view)) {
      const asset = this.asset(f.id);
      if (asset) put(asset, f.strength, { at: f.at, ...(f.size && { size: f.size }) });
    }
    for (const l of this.#loose) {
      const k = this.#away(l) ? 0 : this.#worthy(l.asset, view);
      if (k <= 0) continue;
      if (l.holders) {
        // whoever holds it is asked whatever the lens, or a lens for ideas would show none
        const by = l
          .holders(year)
          .map((id) => ({ id, is: this.#holds(id, view) }))
          .filter((h) => h.is > FAINT)
          .sort((a, b) => b.is - a.is);
        if (by[0]) put(l.asset, k * by[0].is, { by: by.map((h) => h.id) });
      } else {
        const place = l.where?.(year);
        const here = this.#here(l.asset, view) * (place ? this.#near(place) : l.where ? 0 : 1);
        put(l.asset, k * here, place ? { at: place } : {});
      }
    }
    this.#seen = [...all.values()].sort((a, b) => b.asset.across - a.asset.across);
    return this.#seen;
  }
  /** Whether one asset is worth showing in a view, by its scale, its clock and the lens. */
  #worthy(a: Asset, v: View, lens = true): number {
    if (v.held?.has(a.id)) return 1;
    if (lens && v.tags && !isAny(a, v.tags)) return 0;
    const [wide, long] = [Math.log2(v.across), Math.log2(v.stretch)];
    return (
      upTo(Math.log2(a.across), wide) *
      upTo(Math.log2(a.over), long) *
      (a.close ? upTo(wide, Math.log2(a.close)) : 1)
    );
  }
  /** Whether one asset is there, by its date and by the object that it belongs to. */
  #here(a: Asset, v: View): number {
    const { object } = this.#state;
    if (a.id !== object && !this.#within(object).includes(a.on ?? '')) return 0;
    return byTime(v.year, a.from, a.to, v.stretch);
  }
  /** What is on the ground of something else is not seen from here, even if that holds this, as the Earth holds the Moon. */
  #away(l: Loose): boolean {
    return !!l.where && l.asset.on !== this.#state.object;
  }
  #near(place: LonLat): number {
    const { at, object } = this.#state;
    const far = Math.hypot(x(...place) - x(...at), y(...place) - y(...at), z(place[1]) - z(at[1]));
    return byPlace(far, chord(this.reach * EDGE, this.objects[object]?.radius));
  }
  /** An object and all that hold it, from the inside out. */
  #within(object: string): string[] {
    const out = [object];
    for (
      let next = this.objects[object]?.within;
      next && !out.includes(next);
      next = this.objects[next]?.within
    ) {
      out.push(next);
    }
    return out;
  }
  /** How strongly somebody who holds something is there, whatever the lens. */
  #holds(id: string, v: View): number {
    const onGround = this.finder(this.#state.object).strength(id, v);
    if (onGround) return onGround;
    const l = this.#loose.find((o) => o.asset.id === id);
    if (!l || l.holders || this.#away(l)) return 0;
    const place = l.where?.(v.year);
    return (
      this.#worthy(l.asset, v, false) * this.#here(l.asset, v) * (place ? this.#near(place) : l.where ? 0 : 1)
    );
  }

  /** The ideas that something in view holds at this date. The border to the world of the mind is there if there are any. */
  get ideas(): readonly Seen[] {
    return this.seen.filter((s) => s.by && s.asset.type === 'idea');
  }
  /** The ideas that one asset holds, at the date of the universe if no other is given. */
  ideasOf(id: string, year = this.#state.year): readonly Asset[] {
    return this.#loose
      .filter((l) => l.asset.type === 'idea' && l.holders?.(year).includes(id))
      .map((l) => l.asset);
  }
}
