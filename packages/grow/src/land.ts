import {
  type Cell,
  EARTH,
  frameAt,
  fromLonLat,
  inFrame,
  type LonLat,
  middleOf,
  nameOf,
  outOf,
  toLonLat,
  type Vec,
  wideOf,
} from './cells.ts';
import type { Nature, Setting } from './rules.ts';
import { Seeds } from './seeds.ts';
import { shown } from './show.ts';
import { levelOf } from './sown.ts';
import type { Kept, Tile } from './tile.ts';

/** Where somebody looks at the ground, when, and how closely. */
export interface Look {
  /** The spot in the middle of the view. */
  readonly at: LonLat;
  /** Where the eye is, in metres east, north and up from there. */
  readonly eye: Vec;
  /** How large one pixel looks from the eye: how wide it is at a distance of one metre, in metres. */
  readonly fine: number;
  /** How far from the spot anything is wanted, in metres. */
  readonly reach: number;
  /** The date, as a year of the calendar with its fraction. */
  readonly year: number;
  /** How many years go by in a second, less than nothing when time runs back. Nobody sees a tree while centuries go by. */
  readonly speed?: number;
  /** Whether a ball can be in the picture, by its middle in metres from the spot, and by its size. Left out, all are. */
  sees?(at: Vec, wide: number): boolean;
}
/** What a reader who goes straight on will get into: something that stands there, or else the ground. */
export interface Aim {
  readonly kind: string;
  /** What one meets first when one goes into it, such as a leaf or a skin. */
  readonly made: string;
  /** The number that is only its own. Everything inside it can be made from that, always the same. */
  readonly seed: number;
  /** Where it stands, and how high and wide it is, in metres. */
  readonly at: LonLat;
  readonly ground: number;
  readonly high: number;
  readonly wide: number;
  readonly turn: number;
  readonly from: number;
  readonly to: number;
}

/** So close no square is cut any more: it is a few centimetres wide. */
const LAST = 27;
/** So many squares are kept, and so many levels above the finest one in a view there is a coarser one to fall back on. */
const [KEEP, BACK] = [160, 3];
/** The next finer squares are grown a little before they are wanted, in levels. */
const AHEAD = 0.4;
/** A thing is chosen when the view is so many metres wide, if it is no further from the middle than this part of it. */
const [CHOOSE, WITHIN, GROUND] = [600, 0.35, 3];

/** What is in hand for one square: what holds now, and what will hold in the next few seconds while time goes by. */
interface Have {
  tile: Tile | undefined;
  next: { readonly tile: Tile | undefined; readonly from: number; readonly to: number } | undefined;
  from: number;
  to: number;
  brief: number;
  used: number;
}
interface Want {
  readonly cell: Cell;
  readonly far: number;
  /** 0 when there is nothing to show for it, 1 when what there is has grown old, and 2 when it can wait. */
  readonly when: 0 | 1 | 2;
  readonly from: number;
}
interface Eye {
  see(cell: Cell): { readonly far: number; readonly seen: boolean };
}

/**
 * The land as it would have been: for any place on the ground and any date, from the whole Earth down to blades of grass.
 * It is grown where somebody looks, a few squares in every frame, and forgotten behind them. As nothing in it is really left
 * to chance, whoever comes back finds everything as it was.
 */
export class Land {
  readonly #seeds: Seeds;
  readonly #nature: Nature;
  readonly #radius: number;
  readonly #now: () => number;
  /** How long it may take in one frame, in thousandths of a second. */
  readonly #budget: number;
  readonly #known: ((at: LonLat, reach: number, year: number) => readonly Kept[]) | undefined;
  readonly #squares = new Map<string, Have>();
  readonly #wants: Want[] = [];
  #out: Tile[] = [];
  #frames = 0;
  #aim: Aim | undefined;
  /** The view of this frame, and how long a square holds in it, in years. */
  #look: Look = { at: [0, 0], eye: [0, 0, 1], fine: 1, reach: 0, year: 0 };
  #span = 1;
  /** How many squares have nothing to show yet, and how many are missing or have grown old. */
  missing = 0;
  behind = 0;

  constructor(
    nature: Nature,
    o: {
      readonly radius?: number;
      readonly budget?: number;
      readonly now?: () => number;
      /** What the records know to have been somewhere. It has the place to itself. */
      readonly known?: (at: LonLat, reach: number, year: number) => readonly Kept[];
    } = {},
  ) {
    this.#nature = nature;
    this.#radius = o.radius ?? EARTH;
    this.#seeds = new Seeds(nature, this.#radius);
    this.#budget = o.budget ?? 4;
    this.#now = o.now ?? (() => performance.now());
    this.#known = o.known;
  }

  /** What is written about one spot at one date, for whoever wants to read the rules that it is grown from. */
  rules(
    at: LonLat,
    year: number,
  ): { readonly setting: Setting; readonly patch: Setting['patches'][number] | undefined } | undefined {
    return this.#seeds.rules(at, year);
  }

  /**
   * The squares of land that are in view. None lies on another, and each is as fine as can be told apart from the eye, or as
   * fine as there has been time for.
   */
  look(look: Look): readonly Tile[] {
    this.#frames++;
    this.#look = look;
    // while time goes by, a square holds for the next few seconds
    this.#span = 4 ** Math.ceil(Math.log2(Math.max(Math.abs(look.speed ?? 0) * 3, 0.05)) / 2);
    this.#wants.length = 0;
    this.#out = [];
    const eye = eyeOf(look, this.#radius);
    for (let side = 0; side < 6; side++) this.#cover({ side, level: 0, i: 0, j: 0 }, eye);
    for (const tile of this.#out as { since: number }[]) tile.since ||= this.#now();
    this.#grow();
    return this.#out;
  }

  /** Puts together what there is for a square, and asks for what is not there. Says whether all of it is covered. */
  #cover(cell: Cell, eye: Eye): boolean {
    const { far, seen } = eye.see(cell);
    if (!seen) return true;
    const due = levelOf(far * this.#look.fine, this.#radius) - cell.level;
    const finer = due > 0 && cell.level < LAST;
    // far above the finest ones there is no need for it
    const own = due <= BACK ? this.#have(cell, far) : undefined;
    const start = this.#out.length;
    if (finer) {
      let all = true;
      for (const c of fourOf(cell)) if (!this.#cover(c, eye)) all = false;
      if (all) return true;
      // what is there of the finer ones is better than nothing, but one that is whole is better than that
      if (!own) return false;
      this.#out.length = start;
    } else if (!own) {
      // on the way out, the finer ones stay until this one is there
      return fourOf(cell).filter((c) => !this.#stands(c, eye, 2)).length === 0;
    } else if (due > -AHEAD && cell.level < LAST) {
      for (const c of fourOf(cell)) {
        const four = eye.see(c);
        if (four.seen && !this.#squares.has(nameOf(c))) this.#want(c, four.far, 2);
      }
    }
    if (own.tile) this.#out.push(own.tile);
    return true;
  }
  #stands(cell: Cell, eye: Eye, deep: number): boolean {
    const own = this.#squares.get(nameOf(cell));
    if (own) {
      own.used = this.#frames;
      if (own.tile) this.#out.push(own.tile);
      return true;
    }
    if (!eye.see(cell).seen) return true;
    return deep > 0 && fourOf(cell).filter((c) => !this.#stands(c, eye, deep - 1)).length === 0;
  }

  /** What there is for a square. If it is missing or has grown old, it is asked for. */
  #have(cell: Cell, far: number): Have | undefined {
    const own = this.#squares.get(nameOf(cell));
    const { year, speed = 0 } = this.#look;
    if (!own) {
      this.#want(cell, far, 0);
      return undefined;
    }
    own.used = this.#frames;
    if (own.next && year >= own.next.from && year < own.next.to) {
      this.#take(own, own.next.tile, own.next.from, own.next.to);
    }
    const holds = year >= own.from && year < own.to && own.brief <= this.#span / 3;
    if (!holds) this.#want(cell, far, 1);
    else if (speed && !own.next) this.#want(cell, far, 2, speed > 0 ? own.to : own.from - this.#span);
    return own;
  }
  #take(own: Have, tile: Tile | undefined, from: number, to: number): void {
    // what was there before does not fade in again
    if (tile && own.tile) (tile as { since: number }).since = own.tile.since;
    Object.assign(own, { tile, from, to, brief: tile?.brief ?? 0, next: undefined });
  }
  #want(cell: Cell, far: number, when: 0 | 1 | 2, from?: number): void {
    const { year } = this.#look;
    this.#wants.push({ cell, far, when, from: from ?? Math.floor(year / this.#span) * this.#span });
  }

  /** Grows as many squares as there is time for in one frame, and at least one. */
  #grow(): void {
    const wants = this.#wants;
    this.missing = wants.filter((w) => w.when === 0).length;
    this.behind = wants.filter((w) => w.when < 2).length;
    if (!wants.length) return;
    // the coarse ones first, so that there is soon something everywhere, and then the nearest
    wants.sort((a, b) => a.when - b.when || a.cell.level - b.cell.level || a.far - b.far);
    const start = this.#now();
    const [span, brief] = [this.#span, this.#span / 3];
    for (const { cell, when, from } of wants) {
      const name = nameOf(cell);
      const wide = wideOf(cell.level, this.#radius);
      const known = this.#known?.(toLonLat(middleOf(cell)), wide, from) ?? [];
      const to = from + span;
      const tile = this.#seeds.grow(cell, from, to, brief, known);
      const own = this.#squares.get(name);
      if (!own) {
        this.#squares.set(name, { tile, next: undefined, from, to, brief, used: this.#frames });
      } else if (when === 2) {
        own.next = { tile, from, to };
      } else {
        this.#take(own, tile, from, to);
      }
      if (when === 0) this.missing--;
      if (when < 2) this.behind--;
      if (this.#now() - start > this.#budget) break;
    }
    if (this.#squares.size <= KEEP) return;
    // those that nobody has looked at for the longest time are forgotten
    const old = [...this.#squares].filter(([, h]) => h.used < this.#frames);
    old.sort((a, b) => a[1].used - b[1].used);
    for (const [name] of old.slice(0, this.#squares.size - Math.floor(KEEP * 0.8)))
      this.#squares.delete(name);
  }

  /**
   * What the reader is coming to. It is chosen while there is still some way to go, from what can be seen near the middle of
   * the view, and stays the same until they turn to something else. Call it after `look`, with the same view.
   */
  aim(look: Look): Aim | undefined {
    const across = Math.hypot(...look.eye);
    const p = fromLonLat(look.at);
    if (this.#aim) {
      const { at, wide, from, to } = this.#aim;
      const [x, y] = inFrame(frameAt(p), fromLonLat(at), this.#radius);
      const stays = across < CHOOSE * 1.5 && Math.hypot(x, y) < Math.max(across, wide);
      if (stays && look.year >= from && look.year <= to) return this.#aim;
      this.#aim = undefined;
    }
    if (across > CHOOSE) return undefined;
    let best = Number.POSITIVE_INFINITY;
    for (const { at, wide, things } of this.#out) {
      const frame = frameAt(fromLonLat(at));
      const [x, y] = inFrame(frame, p, this.#radius);
      if (Math.hypot(x, y) > wide + across * WITHIN) continue;
      for (const { kind, first, count } of things.runs) {
        const { made } = this.#nature.kinds[kind]!;
        if (!made) continue;
        for (let i = first; i < first + count; i++) {
          const [a, b] = [things.at[i * 3]!, things.at[i * 3 + 1]!];
          const off = Math.hypot(a - x, b - y);
          // what is large can be a little further away
          const cost = off - things.wide[i]! * 0.7;
          if (off > across * WITHIN || cost >= best) continue;
          const [from, to] = [things.from[i]!, things.to[i]!];
          if (look.year < from || look.year > to) continue;
          if (shown(things.rank[i]!, across, look.fine, this.#radius) < 0.5) continue;
          best = cost;
          this.#aim = {
            ...{ kind, made, seed: things.seed[i]!, at: toLonLat(outOf(frame, a, b, this.#radius)) },
            ...{ ground: things.at[i * 3 + 2]!, high: things.high[i]!, wide: things.wide[i]! },
            ...{ turn: things.turn[i]!, from, to },
          };
        }
      }
    }
    return this.#aim ?? (across < GROUND ? this.#under(look) : undefined);
  }
  /** Where nothing stands, the reader goes into the ground. */
  #under({ at, year }: Look): Aim | undefined {
    const patch = this.rules(at, year)?.patch;
    if (!patch?.made) return undefined;
    const none = { ground: 0, high: 0, wide: 0, turn: 0, from: -Infinity, to: Infinity };
    return { kind: patch.cover, made: patch.made, seed: 1, at, ...none };
  }
}

const fourOf = ({ side, level, i, j }: Cell): Cell[] =>
  [0, 1, 2, 3].map((k) => ({ side, level: level + 1, i: i * 2 + (k & 1), j: j * 2 + (k >> 1) }));

/** The eye over the ball, and what it can see of it. */
function eyeOf(look: Look, radius: number): Eye {
  const p = fromLonLat(look.at);
  const frame = frameAt(p);
  const eye = [0, 1, 2].map(
    (k) => p[k]! * (radius + look.eye[2]) + frame.east[k]! * look.eye[0] + frame.north[k]! * look.eye[1],
  ) as unknown as Vec;
  const high = Math.hypot(...eye);
  const up = Math.max(0.05, high - radius);
  return {
    see(cell) {
      const c = middleOf(cell);
      const round = wideOf(cell.level, radius) * 0.95;
      const far = Math.hypot(c[0] * radius - eye[0], c[1] * radius - eye[1], c[2] * radius - eye[2]);
      const away = Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) * radius;
      // what is behind the edge of the ball can not be seen
      const over = (c[0] * eye[0] + c[1] * eye[1] + c[2] * eye[2]) * radius;
      const seen =
        away - round < look.reach &&
        over + round * high > radius * radius * 0.999 &&
        (!look.sees || look.sees(inFrame(frame, c, radius), round));
      return { far: Math.max(up, far - round), seen };
    },
  };
}
