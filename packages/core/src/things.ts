import { Finder, type LonLat } from '@hkp/finder';
import type { Asset, Held, Loose, Shelf } from './asset.ts';

/** Everything that there is, whoever looks at it and from wherever. */
export class Things {
  readonly objects: Readonly<Record<string, Held>>;
  readonly shelves: Shelf[] = [];
  readonly loose: Loose[] = [];
  readonly #finders = new Map<string, Finder>();
  readonly #byName = new Map<string, Loose>();
  /** What tells of a thing that another set has under this name, and the other way round. */
  readonly #told = new Map<string, readonly string[]>();
  readonly #called = new Map<string, readonly string[]>();
  readonly #now: () => number;
  readonly #sorted = new Map<string, readonly Asset[]>();

  constructor(objects: Readonly<Record<string, Held>>, now: () => number) {
    this.objects = objects;
    this.#now = now;
  }
  add(shelf: Shelf): void {
    for (const on of Object.keys(shelf.atlases ?? {})) this.finder(on).add(shelf.atlases![on]!);
    this.shelves.push(shelf);
    for (const l of shelf.loose ?? []) {
      this.loose.push(l);
      if (!this.#byName.has(l.asset.id)) this.#byName.set(l.asset.id, l);
    }
    const { same = {} } = shelf;
    for (const [name, by] of Object.entries(same)) {
      this.#told.set(name, [...(this.#told.get(name) ?? []), ...by]);
      for (const id of by) this.#called.set(id, [...(this.#called.get(id) ?? []), name]);
    }
    for (const f of this.#finders.values()) f.leave(Object.keys(same));
    this.#sorted.clear();
  }
  /** What finds things on the ground of one object. */
  finder(on: string): Finder {
    let f = this.#finders.get(on);
    if (!f) {
      f = new Finder(this.#now, this.objects[on]?.radius);
      f.leave(this.#told.keys());
      this.#finders.set(on, f);
      for (const s of this.shelves) if (s.atlases?.[on]) f.add(s.atlases[on]);
    }
    return f;
  }
  /** Takes away everything on one ground that is on no shelf. */
  clear(on: string): void {
    this.#finders.delete(on);
  }
  asset(id: string): Asset | undefined {
    for (const s of this.shelves) {
      const a = s.asset(id);
      if (a) return a;
    }
    return undefined;
  }
  /** The name of what tells of something here, if this is what another set calls it. Of several it goes by the date. */
  own(name: string, year: number): string {
    const far = (id: string): number => {
      const a = this.asset(id);
      return a ? apart(a, year) : Number.POSITIVE_INFINITY;
    };
    return this.#told.get(name)?.reduce((best, id) => (far(id) < far(best) ? id : best)) ?? name;
  }
  /** How large something is at a date, if it is there then and in an atlas that counts such things. */
  size(id: string, year: number): number {
    const names = this.#called.get(id);
    const on = names && this.lives(id, year) && this.asset(id)!.on;
    return on ? Math.max(...names.map((name) => this.finder(on).size(name, year))) : 0;
  }
  /** Every asset that somebody has written about, and none of the many in an atlas. */
  get all(): readonly Asset[] {
    return [...new Set(this.shelves.flatMap(written))];
  }
  /** What has no marks on any ground, by its name. */
  free(id: string): Loose | undefined {
    return this.#byName.get(id);
  }
  /** Where an asset is on the ground at a date. What has no place of its own is where the first is that holds it. */
  where(id: string, year: number): LonLat | undefined {
    for (const s of this.shelves) {
      const at = s.asset(id) && s.where(id, year);
      if (at) return at;
    }
    const by = this.free(id)?.holders?.(year)[0];
    return by === undefined ? undefined : this.where(by, year);
  }

  /** What the view can be held on by this name, or by the name of its record. */
  body(id: string): string | undefined {
    return this.objects[id] ? id : Object.keys(this.objects).find((o) => this.objects[o]!.record === id);
  }
  /** The nearest that can be held, of an object and all that hold it. */
  holding(id: string | undefined): string | undefined {
    if (id === undefined) return undefined;
    return this.body(id) ?? this.holding(this.asset(id)?.on);
  }
  /** An object and all that hold it, from the inside out. */
  within(object: string): readonly string[] {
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
  /** Whether it is there at a date, and somebody knows where. */
  placed(a: Asset, year: number): boolean {
    if (year < a.from || year > a.to) return false;
    const l = this.free(a.id);
    if (l) return !l.where || !!l.where(year);
    return (
      a.on === undefined ||
      this.finder(a.on)
        .marks(a.id)
        .some((m) => year >= m.from && year <= m.to)
    );
  }
  lives(id: string, year: number): boolean {
    const a = this.asset(id);
    return !!a && year >= a.from && year <= a.to;
  }
  /** The ideas that one asset holds at a date. */
  ideasOf(id: string, year: number): readonly Asset[] {
    return this.loose
      .filter((l) => l.asset.type === 'idea' && l.holders?.(year).includes(id))
      .map((l) => l.asset);
  }

  // ------------------------------------------------------------------------------------------------ what there is of a type

  /**
   * Everything of one type or of several that exists at a date, with what is most worth choosing first. A type is a tag,
   * and takes in all that is under it. An object that the view can be held on has the name that it is held by. With
   * `within`, what is no more than so many years away counts as well, for what lasts only for a moment.
   */
  kinds(types: string | readonly string[], year: number, { within = 0 } = {}): readonly Asset[] {
    return this.#of(types).filter((a) => apart(a, year) <= within);
  }
  /** The date nearest to this one at which there is anything of one type or of several. */
  nearest(types: string | readonly string[], year: number): number | undefined {
    let [best, off] = [undefined as number | undefined, Number.POSITIVE_INFINITY];
    for (const a of this.#of(types)) {
      const far = apart(a, year);
      if (far < off) [best, off] = [year < a.from ? year + far : year - far, far];
    }
    return best;
  }
  #of(types: string | readonly string[]): readonly Asset[] {
    const wanted = typeof types === 'string' ? [types] : types;
    const key = wanted.join();
    let all = this.#sorted.get(key);
    if (!all) {
      const had = new Set<string>();
      all = this.shelves
        .flatMap((s) => s.offers ?? [])
        .filter((a) => wanted.some((t) => a.tags.includes(t)))
        // the few that the view can be held on come first, in the order in which they are given
        .sort((a, b) => +!!b.held - +!!a.held || (a.held ? 0 : b.across - a.across))
        .flatMap((a) => {
          const id = this.body(a.id) ?? a.id;
          // what nobody can go to is not offered
          if (had.has(id) || (a.held && !this.objects[id])) return [];
          had.add(id);
          return id === a.id ? a : { ...a, id };
        });
      this.#sorted.set(key, all);
    }
    return all;
  }
  /** Since when there has been anything of one type or of several, whether or not one that old is here. */
  since(types: string | readonly string[]): number | undefined {
    const wanted = typeof types === 'string' ? [types] : types;
    const told = this.shelves.flatMap((s) => wanted.flatMap((t) => s.since?.[t] ?? []));
    const known = told.length ? told : this.#of(wanted).map((a) => a.since ?? a.from);
    return known.length ? Math.min(...known) : undefined;
  }
}
export const written = (s: Shelf): readonly Asset[] => [
  ...new Set([...(s.offers ?? []), ...(s.loose ?? []).map((l) => l.asset)]),
];
/** How many years a date is from when there is something. What stands for a kind is there since there have been such things. */
const apart = (a: Asset, year: number): number =>
  Math.max(0, Math.min(a.from, a.since ?? a.from) - year, year - a.to);
