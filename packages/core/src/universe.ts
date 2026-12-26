import { type Change, EARTH, Finder, type Found } from '@hkp/finder';
import { read, write } from './address.ts';
import type { Asset, Placeless, Shelf } from './asset.ts';
import { changed, type Goal, type Journey, journeyIn, type State } from './state.ts';

export interface Lens {
  readonly id: string;
  readonly name: string;
  /** The types that it shows. Without any, it shows everything. */
  readonly types?: readonly string[] | undefined;
}

/** The shape of the picture, which whoever draws it knows. It is all that the page adds to the state. */
export interface Sight {
  /** How far the corners are from the middle, as a share of the shorter side. */
  readonly corner: number;
  /** How far off the eye stands, as a share of the shorter side. From close by the ground bends out of sight sooner. */
  readonly off: number;
  /** How many assets there is room for. */
  readonly room: number;
}

/** How far from the middle of a view the ground can be seen, in metres along it, with the last of it left out. */
export function reachOf(across: number, { corner, off }: Sight): number {
  const horizon = EARTH * Math.acos(EARTH / (EARTH + across * off));
  return Math.min(across * corner, horizon * 0.92);
}

/** An asset that can be seen now. */
export interface Seen extends Found {
  /** It can be picked, because it is there clearly enough. */
  readonly touch: boolean;
}

/**
 * The one universe. It has one state, and one way to change it, which is to ask. Whoever draws it carries the eye through
 * space and time and says where it is in every frame. Everybody else only asks and looks, so a link on a page, a name in
 * the picture and a globe on the mini-map all move the world in the same way.
 */
export class Universe {
  readonly lenses: readonly Lens[];
  readonly #shelves: Shelf[] = [];
  readonly #finders = new Map<string, Finder>();
  readonly #placeless: Placeless[] = [];
  readonly #objects: ReadonlySet<string>;
  readonly #now: () => number;
  readonly #watchers = new Set<() => void>();
  readonly #left: State[] = [];
  #state: State;
  #sight: Sight = { corner: 0.9, off: 2, room: 40 };
  #carry: ((to: Journey) => void) | undefined;
  #seen: readonly Seen[] | undefined;
  #change: { key: string; is: Change } | undefined;
  #held: { of: string | undefined; ids: ReadonlySet<string> } = { of: undefined, ids: new Set() };

  constructor(o: {
    readonly start: State;
    readonly objects: readonly string[];
    readonly lenses: readonly Lens[];
    /** Seconds, for fading in what has just come. */
    readonly now?: () => number;
  }) {
    this.#state = o.start;
    this.#objects = new Set(o.objects);
    this.lenses = o.lenses;
    this.#now = o.now ?? (() => performance.now() / 1000);
  }

  get state(): State {
    return this.#state;
  }

  /** Puts a set of assets into the universe. That is all there is to adding anything. */
  add(shelf: Shelf, placeless: readonly Placeless[] = []): void {
    this.#shelves.push(shelf);
    this.#placeless.push(...placeless);
    this.finder(shelf.on).add(shelf.atlas);
    this.#seen = undefined;
  }
  /** What finds things around one object. */
  finder(on: string): Finder {
    let f = this.#finders.get(on);
    if (!f) {
      f = new Finder(this.#now);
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

  // ---------------------------------------------------------------------------------------------------------- changing it

  /**
   * Asks for another state. What can be done at once is done, and the rest is given to whoever carries the eye. If nobody
   * does, the universe is simply there.
   */
  go(goal: Goal): void {
    const journey = journeyIn(goal);
    // a page and what it is about are left together, and come back together
    if ('page' in goal || 'picked' in goal || goal.object) this.#left.push(this.#state);
    const { object, across, year, at, ...rest } = goal;
    this.#set(journey && !this.#carry ? goal : rest);
    if (journey) this.#carry?.(journey);
  }
  /** Goes to an asset, to the date and the width in which it is seen best, and opens its page. */
  visit(id: string, goal: Goal = {}): void {
    if (this.#objects.has(id)) {
      this.go({ object: id, picked: null, page: null, ...goal });
      return;
    }
    const a = this.asset(id);
    this.go({ ...(a && { object: a.on, ...a.arrive }), picked: id, page: id, ...goal });
  }
  /** Picks what is already in the picture. The universe stays where it is. */
  pick(id: string | null): void {
    this.go({ picked: id, page: id });
  }
  /** Goes back to where the universe was left, with the page that was open there. It says whether there was anything. */
  back(): boolean {
    const s = this.#left.pop();
    if (!s) return false;
    const { picked = null, page = null, running: _, ...where } = s;
    const kept = this.#left.length;
    this.go({ ...where, picked, page });
    this.#left.length = kept;
    return true;
  }
  /** Follows a link. It says whether the link led into the universe. */
  follow(link: string): boolean {
    const to = read(link);
    if (!to || (!this.#objects.has(to.id) && !this.asset(to.id) && !to.at)) return false;
    const { id, ...goal } = to;
    this.visit(id, goal);
    return true;
  }
  /** This very view as a link. */
  get address(): string {
    const { picked, object, running: _, ...rest } = this.#state;
    return write({ ...rest, id: picked ?? object, object, ...(picked && { picked }) });
  }

  // ------------------------------------------------------------------------------------------------------ for who draws it

  /** Takes over the journeys. There is one eye, so there is one of these. */
  carry(by: (to: Journey) => void): void {
    this.#carry = by;
  }
  /** Says where the eye is now. It is called in every frame. */
  moved(now: Partial<Pick<State, 'object' | 'across' | 'year' | 'at' | 'running'>>, sight?: Sight): void {
    if (sight) this.#sight = sight;
    this.#set(now);
  }

  #set(goal: Goal): void {
    this.#state = changed(this.#state, goal);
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

  get #types(): readonly string[] | undefined {
    return this.lenses.find((l) => l.id === this.#state.lens)?.types;
  }
  /** What was picked, and everything that is tied to it. */
  get held(): ReadonlySet<string> {
    const { picked } = this.#state;
    if (picked !== this.#held.of || (picked && !this.#held.ids.size)) {
      const a = picked ? this.asset(picked) : undefined;
      this.#held = { of: picked, ids: new Set(a ? [a.id, ...a.links.map((l) => l.to)] : []) };
    }
    return this.#held.ids;
  }

  /** How far from the middle anything can be seen, in metres along the ground. */
  get reach(): number {
    return reachOf(this.#state.across, this.#sight);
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
      const types = this.#types;
      this.#change = { key, is: f.change({ at, across, reach: this.reach, ...(types && { types }) }) };
    }
    return this.#change.is;
  }

  /** Everything that can be seen in this state and nothing else, with what matters most first. */
  get seen(): readonly Seen[] {
    if (this.#seen) return this.#seen;
    const { object, across, at, year } = this.#state;
    const types = this.#types;
    const stretch = this.change.stretch(year);
    const found = this.finder(object).look({
      at,
      across,
      year,
      stretch,
      held: this.held,
      reach: this.reach,
      room: this.#sight.room,
      ...(types && { types }),
      ...(this.#state.running && { soon: year + Math.min(stretch * 2.5, 1e9) }),
    });
    this.#seen = found.map((f) => Object.assign(f, { touch: f.strength >= 0.5 }));
    return this.#seen;
  }

  /** The ideas that something in view holds at this date, each as strongly as the strongest that holds it. */
  get ideas(): readonly {
    readonly asset: Asset;
    readonly strength: number;
    readonly by: readonly string[];
  }[] {
    const there = new Map<string, number>();
    for (const s of this.seen) there.set(s.id, Math.max(there.get(s.id) ?? 0, s.strength));
    return this.#placeless
      .map(({ asset, holders }) => {
        const by = holders(this.#state.year).filter((id) => there.has(id));
        return { asset, by, strength: Math.max(0, ...by.map((id) => there.get(id)!)) };
      })
      .filter((i) => i.strength > 0);
  }
}
