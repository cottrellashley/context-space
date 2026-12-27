import {
  type Cell,
  cellAt,
  EARTH,
  type Frame,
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
import type { Kind, Nature, Setting } from './rules.ts';
import { levelOf } from './sown.ts';
import { type Kept, Seeds, type Tile } from './tile.ts';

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
  /** How many years go by in a second. Nobody sees a tree while centuries go by. */
  readonly speed?: number;
  /** Whether a ball can be in the picture, by its middle in metres from the spot, and by its size. Left out, all are. */
  sees?(at: Vec, wide: number): boolean;
}
/** The thing that a reader who goes straight on will get into. */
export interface Aim {
  readonly kind: string;
  readonly rule: Kind;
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
const KEEP = 220;
/** A thing is chosen when the view is so many metres wide, if it is no further from the middle than this part of it. */
const [CHOOSE, WITHIN] = [600, 0.35];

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
  readonly #tiles = new Map<string, { tile: Tile | undefined; used: number }>();
  #frames = 0;
  #aim: Aim | undefined;
  /** How many squares are wanted and not there yet. */
  missing = 0;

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
  ): { setting: Setting; patch: Setting['patches'][number] | undefined } | undefined {
    return this.#seeds.rules(at, year);
  }

  /** The squares of land that are in view. None lies on another, and each is as fine as can be told apart from the eye. */
  look(look: Look): readonly Tile[] {
    this.#frames++;
    const view = viewOf(look, this.#radius);
    // while time goes by, a tile holds for the next few seconds
    const speed = Math.abs(look.speed ?? 0);
    const span = 4 ** Math.ceil(Math.log2(Math.max(speed * 3, 0.05)) / 2);
    const from = Math.floor(look.year / span) * span;
    const wanted: { cell: Cell; far: number }[] = [];
    const out: Tile[] = [];
    const has = (cell: Cell): Tile | undefined | null => {
      const kept = this.#tiles.get(`${nameOf(cell)} ${from} ${span}`);
      if (!kept) return null;
      kept.used = this.#frames;
      return kept.tile;
    };
    const cover = (cell: Cell, only: boolean): boolean => {
      const { far, seen } = view.see(cell);
      if (!seen) return true;
      const finer = cell.level < LAST && levelOf(far * look.fine, this.#radius) > cell.level;
      if (finer) {
        const start = out.length;
        // all four are asked for, even if the first of them is not there
        const all = fourOf(cell).map((c) => cover(c, only));
        if (all.every(Boolean)) return true;
        out.length = start;
      }
      const tile = has(cell);
      if (tile !== null) {
        if (tile) out.push(tile);
        return true;
      }
      if (!finer && !only) wanted.push({ cell, far });
      return false;
    };
    for (let side = 0; side < 6; side++) cover({ side, level: 0, i: 0, j: 0 }, false);
    this.missing = wanted.length;
    if (!wanted.length) return out;
    // the nearest first, as many as there is time for, and at least one
    wanted.sort((a, b) => b.cell.level - a.cell.level || a.far - b.far);
    const start = this.#now();
    for (const { cell } of wanted) {
      const wide = wideOf(cell.level, this.#radius);
      const known = this.#known?.(toLonLat(middleOf(cell)), wide, look.year) ?? [];
      const tile = this.#seeds.grow(cell, from, from + span, speed * 2, known);
      this.#tiles.set(`${nameOf(cell)} ${from} ${span}`, { tile, used: this.#frames });
      this.missing--;
      if (this.#now() - start > this.#budget) break;
    }
    if (this.#tiles.size > KEEP) this.#forget();
    return out;
  }
  #forget(): void {
    const all = [...this.#tiles].sort((a, b) => b[1].used - a[1].used);
    for (const [name] of all.slice(Math.floor(KEEP * 0.7))) this.#tiles.delete(name);
  }

  /**
   * What the reader is coming to. It is chosen while there is still some way to go, from what is near the middle of the
   * view, and stays the same until they turn to something else.
   */
  aim(look: Look): Aim | undefined {
    const across = Math.hypot(...look.eye);
    const p = fromLonLat(look.at);
    const far = (a: LonLat): number => {
      const q = fromLonLat(a);
      return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * this.#radius;
    };
    if (this.#aim) {
      const { at, wide, from, to } = this.#aim;
      const stays = across < CHOOSE * 1.5 && far(at) < Math.max(across, wide);
      if (stays && look.year >= from && look.year <= to) return this.#aim;
      this.#aim = undefined;
    }
    if (across > CHOOSE) return undefined;
    let best = Number.POSITIVE_INFINITY;
    const level = Math.floor(levelOf(Math.max(across, 60) * look.fine, this.#radius));
    const tile = this.#near(cellAt(p, Math.min(18, level)), look.year);
    if (!tile) return undefined;
    const { things } = tile;
    const frame = frameAt(fromLonLat(tile.at));
    const [x, y] = inFrame(frame, p, this.#radius);
    for (const { kind, first, count } of things.runs) {
      const rule = this.#nature.kinds[kind]!;
      if (!rule.made) continue;
      for (let i = first; i < first + count; i++) {
        if (look.year < things.from[i]! || look.year > things.to[i]!) continue;
        const [a, b] = [things.at[i * 3]!, things.at[i * 3 + 1]!];
        const off = Math.hypot(a - x, b - y);
        if (off > across * WITHIN) continue;
        // what is large can be a little further away
        const cost = off - things.wide[i]! * 0.7;
        if (cost >= best) continue;
        best = cost;
        this.#aim = {
          ...{ kind, rule, seed: things.seed[i]!, at: toLonLat(outOf(frame, a, b, this.#radius)) },
          ...{
            ground: things.at[i * 3 + 2]!,
            high: things.high[i]!,
            wide: things.wide[i]!,
            turn: things.turn[i]!,
          },
          ...{ from: things.from[i]!, to: things.to[i]! },
        };
      }
    }
    return this.#aim;
  }
  /** One tile with everything on it, for whoever wants to know what is there and not only what can be seen. */
  #near(cell: Cell, year: number): Tile | undefined {
    const known = this.#known?.(toLonLat(middleOf(cell)), wideOf(cell.level, this.#radius), year) ?? [];
    return this.#seeds.grow(cell, year, year, 0, known);
  }
}

const fourOf = ({ side, level, i, j }: Cell): Cell[] =>
  [0, 1, 2, 3].map((k) => ({ side, level: level + 1, i: i * 2 + (k & 1), j: j * 2 + (k >> 1) }));

/** The eye over the ball, and what it can see of it. */
function viewOf(look: Look, radius: number): { see(cell: Cell): { far: number; seen: boolean } } {
  const p = fromLonLat(look.at);
  const frame: Frame = frameAt(p);
  const eye = [0, 1, 2].map(
    (k) => p[k]! * (radius + look.eye[2]) + frame.east[k]! * look.eye[0] + frame.north[k]! * look.eye[1],
  ) as unknown as Vec;
  const up = Math.max(0.05, Math.hypot(...eye) - radius);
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
        over + round * Math.hypot(...eye) > radius * radius * 0.999 &&
        (!look.sees || look.sees(inFrame(frame, c, radius), round));
      return { far: Math.max(up, far - round), seen };
    },
  };
}
