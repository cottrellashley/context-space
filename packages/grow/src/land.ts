import {
  type Cell,
  cellAt,
  EARTH,
  frameAt,
  fromLonLat,
  inFrame,
  type LonLat,
  middleOf,
  outOf,
  toLonLat,
  type Vec,
  wideOf,
} from './cells.ts';
import { type Ruled, ruled } from './ground.ts';
import type { Hand } from './hands.ts';
import { known, type Nature } from './rules.ts';
import { Seeds } from './seeds.ts';
import { shown } from './show.ts';
import { levelOf } from './sown.ts';
import { ALWAYS, type Kept, type Tile } from './tile.ts';

/** Where somebody looks at the ground, when, and how closely. */
export interface Look {
  /** The spot in the middle of the view. */
  readonly at: LonLat;
  /** Where the eye is, in metres east, north and up from the ground there, however high that lies over the sea. */
  readonly eye: Vec;
  /** How large one pixel looks from the eye: how wide it is at a distance of one metre, in metres. */
  readonly fine: number;
  /** How far from the spot anything is wanted, in metres. */
  readonly reach: number;
  /**
   * The level of the squares, for whoever only wants to know how the land lies there. Left out, each is as fine as can be told
   * apart from the eye.
   */
  readonly level?: number;
  /** The date, as a year of the calendar with its fraction. */
  readonly year: number;
  /**
   * The exact date, if `year` only follows it in steps, so that the woods are not grown anew all the time. What is known, such
   * as towns and dams, goes by this one.
   */
  readonly date?: number;
  /** How many years go by in a second, less than nothing when time runs back. Nobody sees a tree while centuries go by. */
  readonly speed?: number;
  /**
   * Whether a ball can be in the picture, by its middle in metres from the spot, and by its size. Left out, all are.
   */
  sees?(at: Vec, wide: number): boolean;
  /** For a picture of one moment: all of it is grown before `look` comes back, however long that takes. */
  readonly whole?: boolean;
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
/** So many squares are given to one hand at a time, so that it never has to wait for the next. */
const HANDFUL = 2;
/** A thing is chosen when the view is so many metres wide, if it is no further from the middle than this part of it. */
const [CHOOSE, WITHIN, GROUND] = [600, 0.35, 3];

/** The level of the squares that are about 300 km wide. */
const NEAR = 5;

/** What is in hand for one square: what holds now, and what will hold in the next few seconds while time goes by. */
interface Have {
  tile: Tile | undefined;
  next: { readonly tile: Tile | undefined; readonly from: number; readonly to: number } | undefined;
  from: number;
  to: number;
  brief: number;
  used: number;
}
/**
 * A square of the ground with what is in hand for it, and how it looks from the eye in one frame. The four in it are only
 * made once somebody comes so close.
 */
interface Square {
  readonly cell: Cell;
  readonly middle: Vec;
  readonly round: number;
  /** How high its middle lies over the sea, and how far the highest and the lowest of it are from that, as far as it is known. */
  high: number;
  tall: number;
  four: readonly Square[] | undefined;
  have: Have | undefined;
  /** A hand is growing it. */
  sent: boolean;
  frame: number;
  far: number;
  seen: boolean;
}
interface Want {
  readonly square: Square;
  /** 0 when there is nothing to show for it, 1 when what there is has grown old, and 2 when it can wait. */
  readonly when: 0 | 1 | 2;
  readonly from: number;
}

/**
 * The land as it would have been: for any place on the ground and any date, from the whole Earth down to blades of grass.
 * It is grown where somebody looks, a few squares in every frame, and forgotten behind them. As nothing in it is really left
 * to chance, whoever comes back finds everything as it was.
 */
export class Land {
  /** Only made if something has to be grown here, and not by a hand. */
  #own: Seeds | undefined;
  readonly #hands: readonly Hand[];
  #nature: Nature;
  #reading: Promise<void> | undefined;
  readonly #radius: number;
  readonly #now: () => number;
  /** How long it may take in one frame, in thousandths of a second. */
  readonly #budget: number;
  readonly #known: ((at: LonLat, reach: number, year: number) => readonly Kept[]) | undefined;
  /** The six sides of the cube, and all squares that there is something in hand for. */
  readonly #sides: readonly Square[];
  readonly #held = new Set<Square>();
  readonly #wants: Want[] = [];
  #see: (square: Square) => boolean = () => false;
  #out: Tile[] = [];
  #frames = 0;
  #aim: Aim | undefined;
  /** The view of this frame, and how long a square holds in it, in years. */
  #look: Look = { at: [0, 0], eye: [0, 0, 1], fine: 1, reach: 0, year: 0 };
  #span = 1;
  /** How high the spot lies over the sea. */
  #base = 0;
  /** So many squares are kept. Whoever has more of them grown before somebody is there has to say so. */
  keep = KEEP;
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
      /** Who grows the squares. Without any they are grown here, a few in every frame. `hands()` makes some. */
      readonly hands?: readonly Hand[];
    } = {},
  ) {
    this.#nature = nature;
    this.#radius = o.radius ?? EARTH;
    this.#hands = o.hands ?? [];
    this.#budget = o.budget ?? 4;
    this.#now = o.now ?? (() => performance.now());
    this.#known = o.known;
    this.#sides = [0, 1, 2, 3, 4, 5].map((side) => this.#square({ side, level: 0, i: 0, j: 0 }));
  }
  #square(cell: Cell): Square {
    return {
      ...{ cell, middle: middleOf(cell), round: wideOf(cell.level, this.#radius) * 0.95 },
      ...{ high: 0, tall: 0, four: undefined, have: undefined, sent: false, frame: -1, far: 0, seen: false },
    };
  }
  #fourOf(square: Square): readonly Square[] {
    if (!square.four) {
      const { side, level, i, j } = square.cell;
      square.four = [0, 1, 2, 3].map((k) =>
        this.#square({ side, level: level + 1, i: i * 2 + (k & 1), j: j * 2 + (k >> 1) }),
      );
      this.#lift(square);
    }
    return square.four;
  }
  /** Tells the four in a square how high they lie, as far as it knows. */
  #lift({ four, have, high, tall }: Square): void {
    const ground = have?.tile?.ground;
    four?.forEach((c, k) => {
      if (c.have?.tile) return;
      const [a, b] = [(ground?.n ?? 1) * (k & 1 ? 0.75 : 0.25), (ground?.n ?? 1) * (k >> 1 ? 0.75 : 0.25)];
      c.high = ground ? ground.at[(Math.floor(b) * ground.n + Math.floor(a)) * 3 + 2]! : high;
      c.tall = tall / 2;
      this.#lift(c);
    });
  }

  get #seeds(): Seeds {
    this.#own ??= new Seeds(this.#nature, this.#radius);
    return this.#own;
  }

  /**
   * Whether everything is there that is known about a year. If there is more about older times, it is read when somebody first
   * goes there, and until then nothing grows. So it is with the shores near a place, but a picture of one moment does with
   * coarser ones. Who needs everything to be there can wait for `ready`.
   */
  #knows(year: number): boolean {
    const { older } = this.#nature;
    if (!older || year >= older.before) return true;
    const done = (nature: Nature): void => {
      [this.#nature, this.#own] = [known(nature), undefined];
    };
    // if it does not come, the land is as it would be without it
    this.#reading ??= older.read().then(done, () => done(this.#nature));
    return false;
  }
  /** `at` is the spot that somebody is about to look at. What is within about 150 km of it is read as well. */
  async ready(year: number, at?: LonLat): Promise<void> {
    if (!this.#knows(year)) await this.#reading;
    if (at) await this.#seeds.reads(cellAt(fromLonLat(at), NEAR), year);
  }

  /**
   * What is written about one spot at one date, for whoever wants to read the rules that it is grown from. If hands do the
   * growing, it is only known for what is in view.
   */
  rules(at: LonLat, year: number): Ruled | undefined {
    if (!this.#hands.length) return this.#knows(year) ? this.#seeds.rules(at, year) : undefined;
    const { tile, k } = this.#spot(at, year) ?? {};
    if (!tile) return undefined;
    const { whose, patch } = tile.ground;
    const setting = tile.settings[whose[k!]!];
    return setting && ruled(setting, patch[k!]!, tile.above);
  }
  /**
   * The finest square over a spot that has been grown, and the point of its net that is nearest. One that was grown for
   * another year only counts if there is none for this one.
   */
  #spot(at: LonLat, year: number): { tile: Tile; k: number } | undefined {
    const p = fromLonLat(at);
    let best: Tile | undefined;
    let right = false;
    let square: Square | undefined = this.#sides[cellAt(p, 0).side];
    while (square) {
      const { have } = square;
      const holds = !!have && year >= have.from && year < have.to;
      if (have?.tile && (holds || !right)) [best, right] = [have.tile, holds];
      const { i, j } = cellAt(p, square.cell.level + 1);
      square = square.four?.[(i & 1) + 2 * (j & 1)];
    }
    if (!best) return undefined;
    const { n, at: points } = best.ground;
    const [x, y] = inFrame(frameAt(fromLonLat(best.at)), p, this.#radius);
    let [near, k] = [Number.POSITIVE_INFINITY, 0];
    for (let i = 0; i < n * n; i++) {
      const far = Math.hypot(points[i * 3]! - x, points[i * 3 + 1]! - y);
      if (far < near) [near, k] = [far, i];
    }
    return { tile: best, k };
  }
  /** How high the ground lies over the sea at a spot, in metres, as finely as it has been grown there. */
  high(at: LonLat): number {
    const { tile, k } = this.#spot(at, this.#look.year) ?? {};
    return tile ? tile.ground.at[k! * 3 + 2]! : 0;
  }

  /**
   * The squares of land that are in view. None lies on another, and each is as fine as can be told apart from the eye, or as
   * fine as there has been time for.
   */
  look(look: Look): readonly Tile[] {
    // each time there can be one more level to be seen
    for (let i = 0; this.#view(look) && look.whole && i < LAST * 2; i++);
    return this.#out;
  }
  /** Puts the view together from what there is, and has more of it grown. Says how much of it was missing or old. */
  #view(look: Look): number {
    this.#frames++;
    this.#look = look;
    // while time goes by, a square holds for the next few seconds
    this.#span = 4 ** Math.ceil(Math.log2(Math.max(Math.abs(look.speed ?? 0) * 3, 0.05)) / 2);
    this.#wants.length = 0;
    this.#out = [];
    this.#base = this.high(look.at);
    const sees = eyeOf(look, this.#radius, this.#base);
    this.#see = (square) => {
      if (square.frame !== this.#frames) {
        square.frame = this.#frames;
        sees(square);
      }
      return square.seen;
    };
    for (const side of this.#sides) this.#cover(side);
    for (const tile of this.#out as { since: number }[]) tile.since ||= this.#now();
    const some = this.#wants.filter((w) => w.when < 2).length;
    this.#grow();
    return some;
  }

  /** Puts together what there is for a square, and asks for what is not there. Says whether all of it is covered. */
  #cover(square: Square): boolean {
    if (!this.#see(square)) return true;
    const { level } = square.cell;
    const { year, fine, level: only } = this.#look;
    const due = (only ?? levelOf(square.far * fine, this.#radius)) - level;
    const finer = due > 0 && level < LAST;
    // far above the finest ones there is no need for it
    const own = due <= (only === undefined ? BACK : 0) ? this.#have(square) : undefined;
    const start = this.#out.length;
    if (finer) {
      let all = true;
      for (const c of this.#fourOf(square)) if (!this.#cover(c)) all = false;
      if (all) return true;
      // what is there of the finer ones is better than nothing, but one that is whole is better than that
      if (!own) {
        // far too coarse, but the eye came down faster than anything finer could grow, and no ground at all is worse
        const { have } = square;
        if (!have?.tile || year < have.from || year >= have.to) return false;
        have.used = this.#frames;
        this.#out.length = start;
        this.#out.push(have.tile);
        return true;
      }
      this.#out.length = start;
    } else if (!own) {
      // on the way out, the finer ones stay until this one is there
      return !!square.four && square.four.filter((c) => !this.#stands(c, 2)).length === 0;
    } else if (only === undefined && due > -AHEAD && level < LAST) {
      for (const c of this.#fourOf(square)) {
        if (!this.#see(c)) continue;
        // those that are there have to stay, or they would be forgotten and grown again all the time
        if (c.have) c.have.used = this.#frames;
        else this.#want(c, 2);
      }
    }
    if (own.tile) this.#out.push(own.tile);
    return true;
  }
  #stands(square: Square, deep: number): boolean {
    const own = square.have;
    if (own) {
      own.used = this.#frames;
      if (own.tile) this.#out.push(own.tile);
      return true;
    }
    if (!this.#see(square)) return true;
    return deep > 0 && !!square.four && square.four.filter((c) => !this.#stands(c, deep - 1)).length === 0;
  }

  /** What there is for a square. If it is missing or has grown old, it is asked for. */
  #have(square: Square): Have | undefined {
    const own = square.have;
    const { year, date, speed = 0 } = this.#look;
    if (!own) {
      this.#want(square, 0);
      return undefined;
    }
    own.used = this.#frames;
    if (own.next && year >= own.next.from && year < own.next.to) {
      this.#take(own, own.next.tile, own.next.from, own.next.to);
    }
    const [since, until] = own.tile?.quiet ?? ALWAYS;
    const right = date === undefined || (date >= since && date < until);
    const holds = year >= own.from && year < own.to && right && own.brief <= this.#span / 3;
    if (!holds) this.#want(square, 1);
    else if (speed && !own.next) this.#want(square, 2, speed > 0 ? own.to : own.from - this.#span);
    return own;
  }
  #take(own: Have, tile: Tile | undefined, from: number, to: number): void {
    // what was there before does not fade in again
    if (tile && own.tile) (tile as { since: number }).since = own.tile.since;
    Object.assign(own, { tile, from, to, brief: tile?.brief ?? 0, next: undefined });
  }
  #want(square: Square, when: 0 | 1 | 2, from?: number): void {
    const { year } = this.#look;
    this.#wants.push({ square, when, from: from ?? Math.floor(year / this.#span) * this.#span });
  }

  /** Grows as many squares as there is time for in one frame, and at least one, or gives them to whoever has a hand free. */
  #grow(): void {
    const wants = this.#wants;
    this.missing = wants.filter((w) => w.when === 0).length;
    this.behind = wants.filter((w) => w.when < 2).length;
    if (!wants.length) return;
    // the coarse ones first, so that there is soon something everywhere, and then the nearest
    wants.sort(
      ({ square: a, when }, { square: b, when: other }) =>
        when - other || a.cell.level - b.cell.level || a.far - b.far,
    );
    const start = this.#now();
    const [span, brief] = [this.#span, this.#span / 3];
    const { date: exact } = this.#look;
    const here = this.#look.whole || !this.#hands.length;
    for (const { square, when, from } of wants) {
      const { cell, middle } = square;
      const hand = here ? undefined : this.#free();
      if (!here && !hand) break;
      if (hand ? square.sent : !this.#knows(from)) continue;
      if (!hand && !this.#look.whole && this.#seeds.reads(cell, from)) continue;
      const kept = this.#known?.(toLonLat(middle), wideOf(cell.level, this.#radius), from) ?? [];
      const to = from + span;
      const date = exact ?? (from + to) / 2;
      if (hand) {
        square.sent = true;
        hand.grow({ cell, from, to, brief, kept, date }, (tile) => {
          square.sent = false;
          this.#put(square, when, tile, from, to, brief);
        });
        continue;
      }
      this.#put(square, when, this.#seeds.grow(cell, from, to, brief, kept, date), from, to, brief);
      if (when === 0) this.missing--;
      if (when < 2) this.behind--;
      if (!this.#look.whole && this.#now() - start > this.#budget) break;
    }
    this.#forget();
  }
  /** The hand that has the least to do, if it can take one more. */
  #free(): Hand | undefined {
    const hand = this.#hands.reduce((a, b) => (b.busy < a.busy ? b : a));
    return hand.busy < HANDFUL ? hand : undefined;
  }
  #put(
    square: Square,
    when: 0 | 1 | 2,
    tile: Tile | undefined,
    from: number,
    to: number,
    brief: number,
  ): void {
    const own = square.have;
    if (tile) {
      const { at, n } = tile.ground;
      square.high = at[((n * n) >> 1) * 3 + 2]!;
      square.tall = 0;
      for (let k = 2; k < at.length; k += 3)
        square.tall = Math.max(square.tall, Math.abs(at[k]! - square.high));
    }
    if (!own) {
      square.have = { tile, next: undefined, from, to, brief, used: this.#frames };
      this.#held.add(square);
    } else if (when === 2) own.next = { tile, from, to };
    else this.#take(own, tile, from, to);
    this.#lift(square);
  }
  #forget(): void {
    const many = this.#held.size;
    if (many <= this.keep) return;
    // those that nobody has looked at for the longest time are forgotten
    const old = [...this.#held].filter(({ have }) => have!.used < this.#frames);
    old.sort((a, b) => a.have!.used - b.have!.used);
    for (const square of old.slice(0, many - Math.floor(this.keep * 0.8))) {
      square.have = undefined;
      this.#held.delete(square);
    }
    for (const side of this.#sides) this.#prune(side);
  }
  /** Lets go of squares that hold nothing. Says whether there is anything left in this one. */
  #prune(square: Square): boolean {
    let some = !!square.have || square.sent;
    if (square.four) {
      const kept = square.four.map((c) => this.#prune(c)).some(Boolean);
      if (!kept) square.four = undefined;
      some ||= kept;
    }
    return some;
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
    const { made, patch } = this.rules(at, year) ?? {};
    if (!made) return undefined;
    const none = { ground: this.high(at), high: 0, wide: 0, turn: 0, from: -Infinity, to: Infinity };
    return { kind: patch?.cover ?? made, made, seed: 1, at, ...none };
  }
}

/** Whatever stands beside the eye, no ground is taken for nearer than this part of how high the eye is over the spot. */
const NEAREST = 0.35;
/** The eye over the ball. It says of a square how far it is, and whether any of it can be seen. */
function eyeOf(look: Look, radius: number, base: number): (square: Square) => void {
  const p = fromLonLat(look.at);
  const frame = frameAt(p);
  const eye = [0, 1, 2].map(
    (k) => p[k]! * (radius + look.eye[2]) + frame.east[k]! * look.eye[0] + frame.north[k]! * look.eye[1],
  ) as unknown as Vec;
  const high = Math.hypot(...eye);
  const up = Math.max(0.05, high - radius);
  const [ex, ey, ez] = eye;
  const [px, py, pz] = p;
  return (square) => {
    const { middle, tall } = square;
    const [x, y, z] = middle;
    // it lies so much higher than the spot, and what stands up from it needs room as well
    const lift = square.high - base;
    const round = Math.hypot(square.round, tall);
    const r = radius + lift;
    const far = Math.sqrt((x * r - ex) ** 2 + (y * r - ey) ** 2 + (z * r - ez) ** 2);
    const away = Math.sqrt((x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2) * radius;
    // what is behind the edge of the ball can not be seen
    const over = (x * ex + y * ey + z * ez) * radius;
    square.far = Math.max(up * NEAREST, up - lift - tall, far - round);
    square.seen = away - round < look.reach && over + round * high > radius * radius * 0.999;
    if (!square.seen || !look.sees) return;
    const [a, b, c] = inFrame(frame, middle, radius);
    square.seen = look.sees([a, b, c + lift], round);
  };
}
