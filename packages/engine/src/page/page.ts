import { type Angle, fromPlan, leanOf, onPlan, type Point, slantOf, type Vec3, wideAt } from '@hkp/contract';
import { clamp, eased, STRAIGHT } from '../maths.ts';
import { deepOf, looking, type Room } from '../where/room.ts';

/** How many dots a plate is wide. */
export const DOTS = 512;
/** So many more are kept round each plate, so that a picture can be smooth across its edge. */
export const RIM = 1;
/** So many more are laid down round it, because the outline at its edge follows from what lies just outside. */
export const SPARE = 6;

/** One plate of the page: its level, and how many plates of that level lie to its left and before it. */
export interface Place {
  readonly level: number;
  readonly i: number;
  readonly j: number;
}
export const nameOf = ({ level, i, j }: Place): string => `${level}/${i}/${j}`;

/** The part of the page that a view shows. Everything is told in widths of the whole plan. */
export interface Seen {
  readonly right: number;
  readonly ahead: number;
  /** Half its width and half its depth. */
  readonly half: readonly [number, number];
  /** How wide a pixel is. */
  readonly pixel: number;
}

/** A block of plates of one level: the one nearest to the left and to the eye, and how many there are each way. */
export interface Block extends Place {
  readonly across: number;
  readonly along: number;
}

/**
 * The page of a globe, as the one angle sees it. `right` runs to the right on the screen and `ahead` up it, so a plate is
 * square to the screen for any angle. A spot that is high is seen farther ahead.
 */
export class Page {
  readonly radii: readonly [number, number];
  readonly angle: Angle;
  /** How many dots a plate is high. On the screen the page is squeezed, and so are its plates. */
  readonly rows: number;
  readonly slant: number;
  readonly #cos: number;
  readonly #sin: number;

  constructor(radii: readonly [number, number], angle: Angle) {
    this.radii = radii;
    this.angle = angle;
    this.slant = slantOf(angle);
    this.rows = Math.round(DOTS * this.slant);
    const turn = (angle.turn * Math.PI) / 180;
    [this.#cos, this.#sin] = [Math.cos(turn), Math.sin(turn)];
  }

  /** Where a spot is seen. */
  on(at: Point): readonly [right: number, ahead: number] {
    const [x, y] = onPlan(at[0], at[1]);
    const away = ((at[2] ?? 0) * leanOf(this.angle)) / wideAt(at[1], this.radii[0]);
    return [x * this.#cos + y * this.#sin, x * this.#sin - y * this.#cos + away];
  }

  /** The longitude and latitude of what is seen there at the height of 0. */
  back(right: number, ahead: number): readonly [lon: number, lat: number] {
    return fromPlan(right * this.#cos + ahead * this.#sin, right * this.#sin - ahead * this.#cos);
  }

  /** What a view shows of it. The room has to be flat. */
  seen(room: Room, [w]: readonly [number, number]): Seen {
    const { at, wide } = room.globe!;
    const one = room.pose.by / wide;
    const [right, ahead] = this.on(at);
    return {
      ...{ right, ahead, half: [one / room.wide, one / room.high / this.slant] },
      pixel: (2 / (room.wide * w)) * one,
    };
  }

  /**
   * The level whose dots are about as large as pixels, and how much of it is shown. The rest is shown of the level before
   * it, so that one turns into the other while a view comes closer.
   */
  level(pixel: number, finest: number, lat: number): { readonly level: number; readonly much: number } {
    const most = Math.max(1, Math.floor(Math.log2(wideAt(lat, this.radii[0]) / (DOTS * finest))));
    const exact = -Math.log2(DOTS * pixel);
    const level = clamp(Math.round(exact), 1, most);
    return { level, much: eased(0, 0.35, exact - (level - 0.5)) };
  }

  /** The plates of a level that lie under a view. */
  under({ right, ahead, half: [w, d] }: Pick<Seen, 'right' | 'ahead' | 'half'>, level: number): Block {
    const n = 2 ** level;
    const [i, j] = [Math.floor((right - w) * n), Math.floor((ahead - d) * n)];
    return {
      ...{ level, i, j },
      across: Math.floor((right + w) * n) - i + 1,
      along: Math.floor((ahead + d) * n) - j + 1,
    };
  }

  /**
   * Whether something is seen on a plate. It stands at `at` and reaches so many metres from there in every direction.
   */
  touches({ level, i, j }: Place, at: Point, reach: number): boolean {
    const n = 2 ** level;
    const [right, ahead] = this.on(at);
    const r = (reach / wideAt(at[1], this.radii[0])) * n;
    const rim = SPARE / DOTS;
    const [x, y] = [right * n - i, ahead * n - j];
    const d = r / this.slant;
    return x + r > -rim && x - r < 1 + rim && y + d > -rim && y - d < 1 + rim;
  }

  /** The room of one plate, for laying it down. `base` is how high the ground there is, roughly. */
  room(frame: string, { level, i, j }: Place, base: number): Room {
    const n = 2 ** level;
    const [right, ahead] = [(i + 0.5) / n, (j + 0.5) / n];
    // the middle of the plate is seen where the ground at that height is, so it stands a little nearer
    const [, near] = this.back(right, ahead);
    const away = (base * leanOf(this.angle)) / wideAt(near, this.radii[0]);
    const [lon, lat] = this.back(right, ahead - away);
    const wide = wideAt(lat, this.radii[0]);
    // as high as it takes to be seen in the very middle
    const [, there] = this.on([lon, lat, 0]);
    const at: Vec3 = [lon, lat, ((ahead - there) * wide) / leanOf(this.angle) || 0];
    return {
      ...{ in: frame, pose: { at: [0, 0, 0], axes: STRAIGHT, by: wide / n }, flat: 1, near: 0 },
      ...looking(this.angle),
      wide: (2 * DOTS) / (DOTS + 2 * SPARE),
      high: (2 * this.rows) / (this.slant * (this.rows + 2 * SPARE)),
      deep: deepOf(0, FAR),
      globe: { radii: this.radii, at, plan: onPlan(lon, lat), wide },
    };
  }
}

/** So many widths of a plate before and behind its middle there may be something to see. */
const FAR = 256;
