import { type Change, type Finder, isAny, type LonLat } from '@hkp/finder';
import { read, write } from './address.ts';
import type { Asset, Held, Shelf } from './asset.ts';
import {
  changed,
  type Goal,
  type Journey,
  type Start,
  type State,
  type View,
  type ViewGoal,
} from './state.ts';
import { Things, written } from './things.ts';
import { CLEAR, MIND, type Seen, type Sight, World } from './world.ts';

export interface Lens {
  readonly id: string;
  readonly name: string;
  /** It shows whatever has at least one of these. Without any, it shows everything. */
  readonly tags?: readonly string[] | undefined;
}

/** The mind is looked at as it is today, until somebody goes elsewhere in it. */
const TODAY = 2026;

/**
 * The one universe, and the world of the mind beside it. There is one state, and one way to change it, which is to ask.
 * Whoever draws a world carries the eye through it and says where it is in every frame. Everybody else only asks and looks,
 * so a link on a page, a name in the picture and a globe on the mini-map all move the worlds in the same way.
 *
 * What is said here of the picture is about the universe itself. The mind has the same things to say in `mind`.
 */
export class Universe {
  readonly lenses: readonly Lens[];
  readonly mind: World;
  readonly #sky: World;
  readonly #things: Things;
  readonly #watchers = new Set<() => void>();
  readonly #steps = new Set<(left: string, came: string) => void>();
  #written: (id: string) => boolean = () => false;
  #state: State;
  /** Whether what was picked has come into the picture. */
  #met = false;

  constructor(o: {
    readonly start: Start;
    readonly objects: Readonly<Record<string, Held>>;
    readonly lenses: readonly Lens[];
    /** Seconds, for fading in what has just come. */
    readonly now?: () => number;
  }) {
    this.#state = {
      shown: 'universe',
      mind: { object: MIND, across: 1, at: [0, 0], year: TODAY, running: false },
      ...o.start,
    };
    this.lenses = o.lenses;
    this.#things = new Things(o.objects, o.now ?? (() => performance.now() / 1000));
    const about = (view: View) => ({
      view,
      picked: this.#state.picked,
      lens: this.#state.lens,
      tags: this.#tags,
    });
    this.#sky = new World(this.#things, {
      mind: false,
      about: () => about(this.#state),
      tell: (now, going) => this.#moved(now, going),
    });
    this.mind = new World(this.#things, {
      mind: true,
      about: () => about(this.#state.mind),
      tell: (mind, going) => this.#moved({ mind }, going),
    });
  }

  get state(): State {
    return this.#state;
  }
  get objects(): Readonly<Record<string, Held>> {
    return this.#things.objects;
  }

  /** Puts a set of assets into the universe. That is all there is to adding anything. */
  add(shelf: Shelf): void {
    this.#things.add(shelf);
    this.mind.lay(written(shelf));
    for (const w of [this.#sky, this.mind]) {
      w.untie();
      w.forget();
    }
  }
  asset(id: string): Asset | undefined {
    return this.#things.asset(id);
  }
  /** Where an asset is on the ground at a date. What has no place of its own is where the first is that holds it. */
  where(id: string, year: number): LonLat | undefined {
    return this.#things.where(id, year);
  }
  /** What finds things on the ground of one object. */
  finder(on: string): Finder {
    return this.#things.finder(on);
  }
  /** The ideas that one asset holds, at the date of the universe if no other is given. */
  ideasOf(id: string, year = this.#state.year): readonly Asset[] {
    return this.#things.ideasOf(id, year);
  }
  /**
   * Everything of one type or of several that exists at a date, with what is most worth choosing first. A type is a tag,
   * and takes in all that is under it. What stands for a kind is there since there have been such things. With `within`,
   * what is no more than so many years away counts as well, because an event is over in a moment.
   */
  kinds(types: string | readonly string[], year: number, more?: { within?: number }): readonly Asset[] {
    return this.#things.kinds(types, year, more);
  }
  /** The date nearest to this one at which there is anything of a type. */
  nearest(types: string | readonly string[], year: number): number | undefined {
    return this.#things.nearest(types, year);
  }
  /** Since when there has been anything of a type, whether or not one that old is here. */
  since(types: string | readonly string[]): number | undefined {
    return this.#things.since(types);
  }

  // ---------------------------------------------------------------------------------------------------------- changing it

  /**
   * Asks for another state. What can be done at once is done, and the rest is given to whoever carries the eye. If nobody
   * does, the eye is simply there. What is asked of the mind is in `mind`, and leaves the universe where it is.
   */
  go(goal: Goal): void {
    this.#go(goal, true);
  }
  #go(goal: Goal, step: boolean): void {
    const { mind, ...own } = goal;
    // a reader can take back what they opened, closed or went to, and not each turn of the ball
    const left =
      step && ('page' in goal || 'picked' in goal || goal.shown || goal.object || mind?.object)
        ? this.address
        : undefined;
    const [here, there] = [this.#sky.parts(own), mind && this.mind.parts(mind)];
    this.#set({ ...here.now, ...(there && { mind: there.now }) });
    if (here.away) this.#sky.leave(here.away);
    if (there?.away) this.mind.leave(there.away);
    if (left === undefined) return;
    const came = this.address;
    if (came !== left) for (const tell of this.#steps) tell(left, came);
  }
  /**
   * Makes something the concept that the reader is with. Each world goes to where and when it is seen best, and stays as
   * it is if there is nothing of it there. If it is in neither of those that are on the page, the other one is shown. What
   * is in the picture already is met at the date that the reader has come to, and so is anybody who is alive then, and the
   * view goes along with them from there. A page that is open turns to it, if there is one about it.
   */
  visit(id: string, goal: Goal = {}): void {
    this.#visit(id, goal, true);
  }
  #visit(called: string, { mind: aim, ...goal }: Goal, step: boolean): void {
    const { page, shown, year } = this.#state;
    const id = this.#things.own(called, goal.year ?? year);
    const body = this.#things.body(id);
    const name = (body && this.objects[body]?.record) ?? id;
    const here = body ? { object: body, track: null } : this.#way(id, goal.year ?? undefined);
    const there = this.#wayInMind(id);
    const only = here ? !there && 'universe' : there && 'mind';
    this.#go(
      {
        picked: body ? null : id,
        ...(page && this.#written(name) && { page: name }),
        ...(only && shown !== 'both' && { shown: only }),
        ...here,
        // a date that somebody names is a moment to look at
        ...(goal.year !== undefined && { running: false }),
        ...goal,
        ...((there || aim) && { mind: { ...there, ...aim } }),
      },
      step,
    );
  }
  /** The way to an asset in the universe, if it has a place there. */
  #way(id: string, date: number | undefined): Goal | undefined {
    const s = this.#state;
    const a = this.asset(id);
    if (!a) return this.mind.spot(id) ? undefined : { track: null };
    const seen = this.#sky.sees(id, CLEAR);
    const stays = this.#things.placed(a, s.year) && (a.goes || seen);
    const year = date ?? (stays ? s.year : a.arrive.year);
    // an idea is reached through somebody who held it
    const by = a.arrive.at ?? this.#things.free(id)?.holders?.(year)[0];
    const object = this.#things.holding(a.on ?? (by === undefined ? undefined : this.asset(by)?.on));
    if (!object) return undefined;
    const at = this.where(by ?? id, year);
    const wide = a.arrive.across;
    // nobody is taken further away from what they see, and nobody is left too close to what they have not seen yet
    const across =
      object === s.object ? Math.min(wide, seen ? s.across : Math.max(wide * 0.3, s.across)) : wide;
    const along = s.track !== undefined && this.#things.lives(s.track, year);
    return {
      ...{ object, across, year, running: !!a.goes },
      ...(at && { at }),
      track: a.goes ? id : along ? s.track! : null,
    };
  }
  /** The way to it on the map of the mind. Its date stays, unless nobody had thought of it by then. */
  #wayInMind(id: string): ViewGoal | undefined {
    const spot = this.mind.spot(id);
    if (!spot) return undefined;
    const { year, across } = this.#state.mind;
    const a = this.asset(id);
    return {
      ...{ object: spot.object, at: spot.at },
      across: this.mind.sees(id, CLEAR) ? Math.min(across, spot.across) : spot.across,
      ...(a && (year < a.from || year > a.to) && { year: a.arrive.year, running: false }),
    };
  }
  /** Picks what is already in the picture, or lets go of it. Both worlds stay where they are. */
  pick(id: string | null): void {
    if (id === (this.#state.picked ?? null)) return;
    this.go({ picked: id, ...(id && this.#state.page && this.#written(id) && { page: id }) });
  }
  /** Follows a link. It says whether the link led into the universe. A step that is taken back is not told again. */
  follow(link: string, back = false): boolean {
    const to = read(link);
    if (!to) return false;
    const { id, ...goal } = to;
    const own = this.#things.own(id, goal.year ?? this.#state.year);
    const known = this.#things.body(id) || this.asset(own) || this.mind.spot(id);
    if (!known && !to.at && !to.mind) return false;
    // what is not in the link was not there, unless it is somebody whom the view goes along with anyway
    const none = { page: null, shown: 'universe', ...(!this.asset(id)?.goes && { track: null }) } as const;
    this.#visit(id, back ? { ...none, ...goal } : goal, !back);
    return true;
  }
  /**
   * This very view as a link, or the one that the reader is on the way to. Following it leads back here, so whoever wants
   * to return to where they were only has to keep it. The mind is only in it while it is on the page.
   */
  get address(): string {
    const { running: _, picked, page, track, across, at, mind, shown, ...rest } = this.#state;
    const { running: __, ...bound }: Journey = this.#sky.bound ?? {};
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
      ...(shown !== 'universe' && { shown, mind: { ...mind, ...this.mind.bound } }),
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

  #moved(goal: Goal, going: boolean): void {
    this.#set(goal);
    const { picked, shown } = this.#state;
    if (going || picked === undefined) return;
    const worlds = [this.#sky, this.mind].filter((w) => shown === 'both' || w === this.#world(shown));
    if (worlds.some((w) => w.bound)) return;
    // what was picked is let go when it is in none of the pictures any more, by its date or by its place
    const here = worlds.some((w) => w.sees(picked));
    if (this.#met && !here) this.#set({ picked: null });
    else this.#met = here;
  }
  #world(shown: 'universe' | 'mind'): World {
    return shown === 'mind' ? this.mind : this.#sky;
  }

  #set(goal: Goal): void {
    const was = this.#state;
    this.#state = changed(was, goal);
    const { mind, ...own } = goal;
    if (this.#state.picked !== was.picked) this.#met = false;
    if (Object.keys(own).length) this.#sky.forget();
    if (mind || this.#state.picked !== was.picked || this.#state.lens !== was.lens) this.mind.forget();
    for (const w of [...this.#watchers]) w();
  }
  /** Tells somebody whenever one thing about the state is another. It is told once at the start as well. */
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

  // ------------------------------------------------------------------------------------------------------------- the lens

  get #tags(): readonly string[] | undefined {
    const { lens } = this.#state;
    const named = this.lenses.find((l) => l.id === lens);
    // every tag is a lens as well, and those with a name are the ones that are offered
    return named ? named.tags : [lens];
  }
  /** The lenses through which there is anything to see on what is held, at one date or another. */
  get offered(): readonly Lens[] {
    const { object, shown } = this.#state;
    const { shelves, loose } = this.#things;
    const sorts = shelves.flatMap((s) => s.atlases?.[object]?.contents.sorts ?? []);
    // on a world it is what is on the ground that counts, and not what goes round it
    const ground = sorts.length > 0;
    const here = loose.filter((l) =>
      l.holders ? ground : l.asset.on === object && (!ground || l.where !== undefined),
    );
    const inMind = shown === 'universe' ? [] : this.finder(MIND).atlases.flatMap((a) => a.contents.sorts);
    const all = [...sorts, ...here.map((l) => l.asset), ...inMind];
    return this.lenses.filter(({ tags }) => !tags || all.some((h) => isAny(h, tags)));
  }
  /** Whether the lens shows things of this sort. */
  shows(...tags: string[]): boolean {
    const wanted = this.#tags;
    return !wanted || tags.some((t) => wanted.includes(t));
  }

  // ------------------------------------------------------------------------------------------------ the universe as a world

  /** Takes over the journeys through the universe. */
  carry(by: (to: Journey) => void): void {
    this.#sky.carry(by);
  }
  /** Says where the eye is in the universe now, in every frame. */
  moved(now: Goal, sight?: Sight, going = false): void {
    this.#sky.moved(now, sight, going);
  }
  get held(): ReadonlySet<string> {
    return this.#sky.held;
  }
  get reach(): number {
    return this.#sky.reach;
  }
  get change(): Change {
    return this.#sky.change;
  }
  get stretch(): number {
    return this.#sky.stretch;
  }
  /** Everything that can be seen of the universe in this state and nothing else, with what matters most first. */
  get seen(): readonly Seen[] {
    return this.#sky.seen;
  }
  /** The ideas that something in view holds at this date. */
  get ideas(): readonly Seen[] {
    return this.seen.filter((s) => s.by && s.asset.type === 'idea');
  }
}
