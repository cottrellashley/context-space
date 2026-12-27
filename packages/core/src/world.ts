import {
  type View as Aim,
  atlasOf,
  byPlace,
  byTime,
  type Change,
  chord,
  EARTH,
  EDGE,
  isAny,
  type LonLat,
  type Mark,
  upTo,
  x,
  y,
  z,
} from '@hkp/finder';
import type { Asset, Loose, Spot } from './asset.ts';
import { type Journey, journeyIn, type View, type ViewGoal } from './state.ts';
import type { Things } from './things.ts';

/** What only whoever draws a world can know: the shape of the picture and the speed of its clock. */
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
  /**
   * Where it is on the ground of what is held, or on the map of the mind. What is out in space, or is only held by
   * something, has no such place.
   */
  readonly at?: LonLat;
  /** How large it is at this date, in what its kind is counted in, if anybody knows. */
  readonly size?: number;
  /** Who and what holds it, if it has no place of its own. */
  readonly by?: readonly string[];
}

/** How long a time the view is about where nothing is known to change, in years. */
const AGES = 1e10;
/** Half of an asset has to be there before it can be picked. */
export const CLEAR = 0.5;
/** An asset that is less there than this is not there. */
const FAINT = 0.004;

/** The name of the map of the mind, for what lies on it. */
export const MIND = 'mind';
/**
 * The same finder serves both worlds. It takes the map of the mind for a piece of ground of two degrees each way, which is
 * small enough to be flat, and so many metres wide.
 */
const MAP = (EARTH * Math.PI) / 90;
const FROM_US = { title: 'Written for this project', url: '', licence: 'ours' };

/** What a world has to know of the rest of the state. */
export interface About {
  readonly view: View;
  readonly picked: string | undefined;
  readonly lens: string;
  /** What the lens lets through, or nothing if that is everything. */
  readonly tags: readonly string[] | undefined;
}

/**
 * One of the two worlds, as it is looked at now: the universe, or the mind. The same rule says in both what can be seen.
 * Whoever draws a world carries the eye through it, and says where the eye is in every frame.
 */
export class World {
  readonly #things: Things;
  readonly #mind: boolean;
  readonly #about: () => About;
  readonly #tell: (now: ViewGoal, going: boolean) => void;
  #sight: Sight;
  #carry: ((to: Journey) => void) | undefined;
  /** Where a journey that has begun will end. */
  #bound: Journey | undefined;
  #spot: ((id: string) => Spot | undefined) | undefined;
  #seen: readonly Seen[] | undefined;
  #change: { key: string; is: Change } | undefined;
  #held: { of: string | undefined; ids: ReadonlySet<string> } = { of: undefined, ids: new Set() };

  constructor(
    things: Things,
    o: {
      readonly mind: boolean;
      readonly about: () => About;
      readonly tell: (now: ViewGoal, going: boolean) => void;
    },
  ) {
    this.#things = things;
    this.#mind = o.mind;
    this.#about = o.about;
    this.#tell = o.tell;
    // the map of the mind fills its part of the page, so its corners are always as far off as those of a square
    this.#sight = { corner: o.mind ? Math.SQRT1_2 : 0.9, off: 2, room: 40 };
  }

  get view(): View {
    return this.#about().view;
  }
  /** What everything lies on here, and how many metres of it make up one of the measure that the view is told in. */
  get #ground(): string {
    return this.#mind ? MIND : this.view.object;
  }
  get #unit(): number {
    return this.#mind ? MAP : 1;
  }

  // ------------------------------------------------------------------------------------------------------ for who draws it

  /**
   * Takes over the journeys in this world. There is one eye in it, so there is one of these. If this world is not on the
   * page, the eye should be there at once.
   */
  carry(by: (to: Journey) => void): void {
    this.#carry = by;
  }
  /**
   * Says where the eye is now, and anything else that came about without a step of the reader's. It is called in every
   * frame, and `going` is true for as long as a journey lasts.
   */
  moved(now: ViewGoal, sight?: Sight, going = false): void {
    if (sight) this.#sight = sight;
    if (!going) this.#bound = undefined;
    this.#seen = undefined;
    this.#tell(now, going);
  }
  /**
   * Lays out the map of the mind, by saying where each concept is on it. It is asked about every asset that is not from an
   * atlas, and gives nothing for those that have no place there.
   */
  places(spot: (id: string) => Spot | undefined): void {
    this.#spot = spot;
    this.#things.clear(MIND);
    this.lay(this.#things.all);
  }
  /** Where a concept is on the map of the mind. */
  spot(id: string): Spot | undefined {
    return this.#spot?.(id);
  }

  // ------------------------------------------------------------------------------------------------------- for the universe

  /** Puts assets on the map, those of them that have a place there. */
  lay(assets: readonly Asset[]): void {
    const marks = assets.flatMap((a): Mark | [] => {
      const spot = this.spot(a.id);
      if (!spot || spot.wide === 0) return [];
      return {
        of: a.id,
        name: a.name,
        sort: { type: a.type, kind: a.kind, tags: a.tags },
        ...{ from: a.from, to: a.to, at: spot.at },
        across: (spot.wide ?? spot.across * 4) * MAP,
        // what is thought for longer than the view is about is not too short for it
        over: Math.max(a.over, a.to - a.from),
      };
    });
    if (marks.length) this.#things.finder(MIND).add(atlasOf(marks, { name: 'The mind', source: FROM_US }));
    this.forget();
  }
  /** What of a goal can be done at once, and the journey that is left if there is somebody to make it. */
  parts<G extends ViewGoal>(goal: G): { readonly now: Partial<G>; readonly away?: Journey } {
    const away = this.#carry && journeyIn(goal);
    if (!away) return { now: goal };
    const { object: _, across: __, year: ___, at: ____, running: _____, ...now } = goal;
    return { now: now as Partial<G>, away };
  }
  leave(to: Journey): void {
    this.#bound = to;
    this.#carry?.(to);
  }
  /** Where the eye is on its way to, if it is on its way. */
  get bound(): Journey | undefined {
    return this.#bound;
  }
  /** The state is another one, so what was seen in the last one is no more. */
  forget(): void {
    this.#seen = undefined;
  }
  sees(id: string, least = 0): boolean {
    return this.seen.some((s) => s.id === id && s.strength >= least);
  }

  // ----------------------------------------------------------------------------------------------------- what can be seen

  /** What was picked and everything that is tied to it, and whoever the view goes along with. */
  get held(): ReadonlySet<string> {
    const { picked, view } = this.#about();
    const of = `${picked ?? ''} ${view.track ?? ''}`;
    if (of !== this.#held.of) {
      const links = picked === undefined ? [] : (this.#things.asset(picked)?.links ?? []);
      const ids = [picked, view.track, ...links.map((l) => l.to)];
      this.#held = { of, ids: new Set(ids.flatMap((i) => i ?? [])) };
    }
    return this.#held.ids;
  }
  /** What was tied to the one that was picked may be something else now. */
  untie(): void {
    this.#held = { of: undefined, ids: new Set() };
  }

  /** How far from the middle anything can be seen, in the measure of the view, along the ground. */
  get reach(): number {
    const { across } = this.view;
    if (this.#mind) return across * this.#sight.corner;
    // no place is known that well, and the ground has moved by metres since, so what is there stays there from close by
    return Math.max(100, reachOf(across, this.#sight, this.#radius));
  }
  get #radius(): number | undefined {
    return this.#things.objects[this.#ground]?.radius;
  }
  /** The view as the finder takes it. */
  get #aim(): Pick<Aim, 'at' | 'across' | 'reach' | 'tags'> {
    const { view, tags } = this.#about();
    return { at: view.at, across: view.across * this.#unit, reach: this.reach * this.#unit, tags };
  }

  /** How much changes in this view, at every date. A clock can take its speed from it. */
  get change(): Change {
    const f = this.#things.finder(this.#ground);
    const aim = this.#aim;
    // it is worked out again when the view has changed by about a tenth of itself
    const step = Math.max(1e-6, aim.across / 1.1e6);
    const key = [
      this.#ground,
      this.#about().lens,
      f.version,
      Math.round(Math.log2(aim.across) * 6),
      Math.round(aim.at[0] / step),
      Math.round(aim.at[1] / step),
      this.#sight.corner.toFixed(1),
      this.#sight.off.toFixed(1),
    ].join();
    if (this.#change?.key !== key) {
      const is = f.change(aim);
      // through a lens for ideas nothing on the ground changes, and the clock goes by those who hold them
      this.#change = { key, is: is.total ? is : f.change({ ...aim, tags: undefined }) };
    }
    return this.#change.is;
  }
  /** For how many years on either side of the date there is as much to see as a person can take in at a time. */
  get stretch(): number {
    return Math.min(AGES, this.#sight.stretch ?? AGES, this.change.stretch(this.view.year));
  }

  /** Everything that can be seen in this state and nothing else, with what matters most first. */
  get seen(): readonly Seen[] {
    if (this.#seen) return this.#seen;
    const { year, running } = this.view;
    const { stretch, held } = this;
    const aim: Aim = {
      ...this.#aim,
      ...{ year, stretch, held, room: this.#sight.room },
      ...(running && { soon: year + Math.min(stretch * 2.5, 1e9) }),
    };
    const all = new Map<string, Seen>();
    const put = (asset: Asset, strength: number, more: Pick<Seen, 'at' | 'size' | 'by'>): void => {
      if (strength <= FAINT || strength <= (all.get(asset.id)?.strength ?? 0)) return;
      const opens = asset.say || asset.page || asset.goes || more.size;
      all.set(asset.id, { asset, id: asset.id, strength, touch: strength >= CLEAR && !!opens, ...more });
    };
    for (const f of this.#things.finder(this.#ground).look(aim)) {
      const id = this.#things.own(f.id, year);
      const asset = this.#things.asset(id);
      if (!asset) continue;
      // an atlas may say how much something mattered by its size, but it is told by what is written about it
      const told = id !== f.id;
      const here = told ? byTime(year, asset.from, asset.to, stretch) : 1;
      const at = (told && this.#things.where(id, year)) || f.at;
      const size = this.#things.size(id, year) || (told ? 0 : f.size);
      const by = this.#mind && this.#things.free(id)?.holders?.(year);
      put(asset, f.strength * here, { at, ...(size && { size }), ...(by && { by }) });
    }
    if (!this.#mind) for (const l of this.#things.loose) this.#inSpace(l, aim, put);
    this.#seen = [...all.values()].sort((a, b) => b.asset.across - a.asset.across);
    return this.#seen;
  }
  #inSpace(l: Loose, v: Aim, put: (a: Asset, k: number, more: Pick<Seen, 'at' | 'by'>) => void): void {
    const k = this.#away(l) ? 0 : this.#worthy(l.asset, v);
    if (k <= 0) return;
    if (l.holders) {
      // whoever holds it is asked whatever the lens, or a lens for ideas would show none
      const by = l
        .holders(v.year)
        .map((id) => ({ id, is: this.#holds(id, v) }))
        .filter((h) => h.is > FAINT)
        .sort((a, b) => b.is - a.is);
      if (by[0]) put(l.asset, k * by[0].is, { by: by.map((h) => h.id) });
      return;
    }
    const place = l.where?.(v.year);
    const here = this.#here(l.asset, v) * (place ? this.#near(place) : l.where ? 0 : 1);
    put(l.asset, k * here, place ? { at: place } : {});
  }
  /** Whether one asset is worth showing in a view, by its scale, its clock and the lens. */
  #worthy(a: Asset, v: Aim, lens = true): number {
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
  #here(a: Asset, v: Aim): number {
    const { object } = this.view;
    if (a.id !== object && !this.#things.within(object).includes(a.on ?? '')) return 0;
    return byTime(v.year, a.from, a.to, v.stretch);
  }
  /** What is on the ground of something else is not seen from here, even if that holds this, as the Earth holds the Moon. */
  #away(l: Loose): boolean {
    return !!l.where && l.asset.on !== this.view.object;
  }
  #near(place: LonLat): number {
    const { at } = this.view;
    const far = Math.hypot(x(...place) - x(...at), y(...place) - y(...at), z(place[1]) - z(at[1]));
    return byPlace(far, chord(this.reach * EDGE, this.#radius));
  }
  /** How strongly somebody who holds something is there, whatever the lens. */
  #holds(id: string, v: Aim): number {
    const onGround = this.#things.finder(this.#ground).strength(id, v);
    if (onGround) return onGround;
    const l = this.#things.free(id);
    if (!l || l.holders || this.#away(l)) return 0;
    const place = l.where?.(v.year);
    return (
      this.#worthy(l.asset, v, false) * this.#here(l.asset, v) * (place ? this.#near(place) : l.where ? 0 : 1)
    );
  }
}
