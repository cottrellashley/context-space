import type { CoastMap } from '@hkp/nature';
import { add, type Mat, turned, type Vec } from '@hkp/solid';
import { GRADES } from './coasts.ts';
import type { Chip, Held } from './gl.ts';
import { type Lines, type Mesh, onBall } from './shapes.ts';

/** How large a thing as wide as the Earth's radius would be below the eye, in pixels, when the fine coasts come, and when they go again. */
const [COME, GO] = [2000, 1700];
/** How far a line may lie from the real shore, in pixels, before a finer grade is wanted. */
const OFF = 1.1;
/** How many seconds a square takes to come in over the coarser map, and that to go after it. */
const [IN, OUT] = [0.4, 0.3];
/** So many squares are asked for at once, and so many are kept. One that did not come is asked for again after so many seconds. */
const [MANY, KEPT, AGAIN] = [6, 110, 20];

interface Drawn {
  readonly mesh: Held | undefined;
  readonly lines: Held | undefined;
}
interface Square {
  readonly row: number;
  readonly column: number;
  readonly middle: Vec;
  /** How far its corners are from there, in radii of the Earth. */
  readonly round: number;
  readonly held: (Drawn | undefined)[];
  /** The grades that are drawn, each over the one before, and how much of each is there. */
  shown: { readonly grade: number; seen: number }[];
  /** How much of the coarser map is left there. */
  left: number;
  inView: boolean;
  used: number;
  lost: number;
}
export interface View {
  readonly frame: Mat;
  /** The middle of the Earth as the eye sees it, and the eye as the Earth does, both in radii of the Earth. */
  readonly c0: Vec;
  readonly eye: Vec;
  readonly lens: readonly [number, number, number, number];
  /** How many pixels of the page a thing fills that is as wide as it is far away. */
  readonly focal: number;
}

/** How many pixels of the page a radius of the Earth would fill on the ground right below the eye. */
export const scaleOf = ({ eye, focal }: Pick<View, 'eye' | 'focal'>): number =>
  focal / Math.max(1e-9, Math.hypot(...eye) - 1);
/** The coarsest grade that is fine enough at that scale. */
export const gradeFor = (scale: number, grades: readonly number[] = GRADES): number => {
  const k = grades.findIndex((g) => ((g * Math.PI) / 180) * scale < OFF);
  return k < 0 ? grades.length - 1 : k;
};
/** Whether any of a square can be on the page. */
export function onPage({ frame, c0, eye, lens }: View, m: Vec, round: number): boolean {
  if (m[0] * eye[0] + m[1] * eye[1] + m[2] * eye[2] + round * Math.hypot(...eye) < 1) return false;
  const at = add(c0, turned(frame, m));
  const z = -at[2];
  for (const i of [0, 1] as const) {
    const [scale, off] = [lens[i]!, lens[i + 2]!];
    const v = at[i] * scale + off * z;
    if ((v - z) / Math.hypot(scale, off - 1) > round || (-v - z) / Math.hypot(scale, off + 1) > round)
      return false;
  }
  return true;
}

/** The coasts of today for whoever comes near. Each square of the fine map comes in by itself and takes the place of the coarser one. */
export class Closer {
  readonly #chip: Chip;
  readonly #ask: (row: number, column: number, grade: number) => void;
  #squares: readonly Square[] = [];
  #across = 1;
  readonly #open = new Set<string>();
  readonly #left: Uint8Array;
  readonly #wide: number;
  /** One point for each square of the map: how much of the coarser coasts is left there. */
  readonly left: WebGLTexture;
  #on = false;
  #clock = 0;
  #time = 0;
  /** So many squares of the last view have not come yet. */
  behind = 0;

  constructor(
    chip: Chip,
    wide: number,
    tall: number,
    ask: (row: number, column: number, grade: number) => void,
  ) {
    [this.#chip, this.#ask, this.#wide] = [chip, ask, wide];
    this.#left = new Uint8Array(wide * tall * 4).fill(255);
    this.left = chip.texture(wide, tall, this.#left);
  }
  /** From now on it is known where there is a shore. */
  knows({ rows, cell }: Pick<CoastMap, 'rows' | 'cell'>): void {
    this.#across = 360 / cell;
    this.#squares = rows.flatMap((all, row) =>
      [...all].flatMap((c, column): Square[] => {
        if (c !== 'x') return [];
        const [west, north] = [column * cell - 180, 90 - row * cell];
        const middle = onBall(west + cell / 2, north - cell / 2);
        const corners = [north, north - cell].map((lat) => onBall(west, lat));
        const round = Math.max(...corners.map((p) => Math.hypot(...p.map((v, i) => v - middle[i]!))));
        return [
          {
            ...{ row, column, middle, round, held: [], shown: [] },
            ...{ left: 1, inView: false, used: 0, lost: Number.NEGATIVE_INFINITY },
          },
        ];
      }),
    );
  }
  got(
    row: number,
    column: number,
    grade: number,
    made?: { readonly mesh: Mesh; readonly lines: Lines },
  ): void {
    this.#open.delete(`${row}-${column}.${grade}`);
    const own = this.#squares.find((s) => s.row === row && s.column === column);
    if (!own) return;
    if (!made) {
      own.lost = this.#time;
      return;
    }
    own.held[grade] = {
      mesh: made.mesh.order.length ? this.#chip.mesh(made.mesh) : undefined,
      lines: made.lines.ends.length ? this.#chip.lines(made.lines) : undefined,
    };
  }
  /** Lets so many seconds go by, and asks for what is in view. Whoever takes a picture gives it a whole one. */
  step(view: View, dt: number): void {
    this.#clock++;
    this.#time += dt;
    const { eye } = view;
    const scale = scaleOf(view);
    this.#on = scale > (this.#on ? GO : COME);
    const grade = gradeFor(scale);
    const near: { square: Square; off: number }[] = [];
    let [changed, behind] = [false, 0];
    for (const s of this.#squares) {
      const was = s.left;
      const before = s.inView;
      s.inView = (this.#on || s.shown.length > 0) && onPage(view, s.middle, s.round);
      if (s.inView) {
        s.used = this.#clock;
        // what comes in from the side of the page is there already
        this.#move(s, grade, dt >= 1 || !before ? Number.POSITIVE_INFINITY : dt);
        if (this.#on && !s.held[grade]) {
          behind++;
          near.push({
            square: s,
            off: -(s.middle[0] * eye[0] + s.middle[1] * eye[1] + s.middle[2] * eye[2]),
          });
        }
      } else if (s.shown.length) [s.shown, s.left] = [[], 1];
      if (s.left !== was) {
        this.#left[(s.row * this.#across + s.column) * 4] = Math.round(s.left * 255);
        changed = true;
      }
    }
    this.behind = behind;
    if (changed) this.#chip.texture(this.#wide, this.#left.length / this.#wide / 4, this.#left, this.left);
    near.sort((a, b) => a.off - b.off);
    for (const { square: s } of near) {
      if (this.#open.size >= MANY) break;
      const name = `${s.row}-${s.column}.${grade}`;
      if (this.#open.has(name) || this.#time - s.lost < AGAIN) continue;
      this.#open.add(name);
      this.#ask(s.row, s.column, grade);
    }
    this.#forget();
  }
  #move(s: Square, grade: number, dt: number): void {
    const top = s.shown.at(-1);
    if (!this.#on) {
      // first the coarser map comes back, and then what lies over it goes
      const missing = Math.min(1 - s.left, dt / OUT);
      s.left += missing;
      const rest = dt - missing * OUT;
      if (!top || rest <= 0) return;
      top.seen -= rest / IN;
      if (!(top.seen > 0)) s.shown = [];
      return;
    }
    let own = top;
    // until the one that is wanted has come, another that is there will do
    const next = s.held[grade] ? grade : top ? top.grade : s.held.findIndex((h) => h);
    if ((!top || top.seen >= 1) && next >= 0 && top?.grade !== next) {
      own = { grade: next, seen: 0 };
      s.shown.push(own);
    }
    if (!own) return;
    const missing = Math.min(1 - own.seen, dt / IN);
    own.seen += missing;
    if (own.seen < 1) return;
    if (s.shown.length > 1) s.shown = [own];
    s.left = Math.max(0, s.left - (dt - missing * IN) / OUT);
  }
  /** Everything that is to be drawn, with how much of it is there. */
  *each(): Generator<Drawn & { readonly seen: number }> {
    for (const s of this.#squares)
      if (s.inView) for (const { grade, seen } of s.shown) yield { ...s.held[grade]!, seen };
  }
  #forget(): void {
    const held = this.#squares.filter((s) => !s.inView && s.held.some((h) => h));
    if (held.length <= KEPT) return;
    held.sort((a, b) => a.used - b.used);
    for (const s of held.slice(0, held.length - KEPT)) {
      for (const h of s.held) for (const x of [h?.mesh, h?.lines]) if (x) this.#chip.drop(x);
      s.held.length = 0;
    }
  }
}
