import { type Grade, gradesOf, type Mat, roomOf, type Shape, STRIDE } from '@hkp/solid';
import type { Chip } from '../gl.ts';

/** Numbers of each thing: 3 for its place, 3 for its size, 3 for its turning, its chance and its rank, 3 for its colour, 2 for how the ground leans. */
export const EACH = 14;
/** A coarser version is taken when it is off by less than this, in pixels of the screen. */
const OFF = 0.35;
/** Fewer than this go with the ones that are drawn more finely. */
const FEW = 4;
/** What nobody has seen for so many pictures is taken off the chip. */
const LONG = 900;
/** For so long new shapes are made in one picture, in milliseconds. Whatever is left then waits for the next one. */
const MAKING = 4;

/** How a shape is drawn, wherever it stands. */
export interface Manner {
  /** 0 for wood and what is low, 1 for crowns, 2 for walls, 3 for a leaf, 4 for windows, 5 for animals, 6 for people, 7 for bark. */
  readonly kind: number;
  /** How thick its outline is, in pixels: near the ground, from a few hundred metres up, and from higher than that. */
  readonly outline: readonly [number, number, number];
  readonly sway?: number;
  readonly own?: Mat;
  /** It is seen from both sides. */
  readonly two?: true;
  /** How fast it walks, and when. */
  readonly pace?: number;
  readonly awake?: 'day' | 'night' | 'dusk' | 'any' | undefined;
  readonly person?: boolean;
  /** For what flies: how much of the time it beats its wings, and how broad they are in metres. */
  readonly beats?: number;
  readonly span?: number;
  /** Whether it is the one that was gone up to, which stands still and is always drawn as finely as can be. */
  readonly held?: true;
  /** The months in which it is in leaf. */
  readonly months?: readonly number[];
  /** Somebody in a story, who goes where the story says and not on a round of their own. */
  readonly steps?: Steps;
}
/** How an actor is in the middle of moving. It is another in every picture, so it is not part of the shape. */
export interface Steps {
  /** How far the legs have swung, as an angle, and how much of a stride they take, from 0 to 1. */
  walk: readonly [number, number];
  /** How a wheel has turned. */
  own?: Mat;
}

/** Some that are drawn in one go: how finely, and where they are among all that is sent. */
export interface Part {
  readonly grade: number;
  readonly first: number;
  count: number;
}

/** All that have one shape and are drawn in one manner, those of each grade by themselves. */
export class Crowd {
  readonly manner: Manner;
  readonly #make: () => Shape;
  #shape: Shape | undefined;
  /** A grade does for anything of which one unit is smaller than so many pixels of the screen. */
  #upTo: readonly number[] = [];
  rows: Float32Array[] = [];
  count: number[] = [];
  /** Those that are off the page themselves, but their shadows are not. */
  aside = new Float32Array(0);
  asides = 0;
  /** The coarsest grade that is fine enough for all of those. */
  coarse = 0;
  parts: Part[] = [];
  shade: Part | undefined;
  /** In which picture there was last anybody. */
  seen = 0;

  constructor(make: () => Shape, manner: Manner) {
    this.#make = make;
    this.manner = manner;
  }
  /** Whether its shape has been made. Before that nobody can be in it. */
  get begun(): boolean {
    return !!this.#shape;
  }
  begin(): void {
    this.#shape = this.#make();
    const all = gradesOf(this.#shape);
    const grades: readonly Grade[] = this.manner.held ? all.slice(0, 1) : all;
    this.#upTo = grades.map((g) => (g.off ? OFF / g.off : Number.POSITIVE_INFINITY));
    this.rows = grades.map(() => new Float32Array(0));
    this.count = grades.map(() => 0);
  }
  get shape(): Shape {
    return this.#shape!;
  }
  /** The coarsest grade that will do when one unit is so many pixels large. */
  grade(px: number): number {
    const upTo = this.#upTo;
    let g = 0;
    while (g + 1 < upTo.length && px < upTo[g + 1]!) g++;
    return g;
  }
  /** Makes room for one more in a grade, and says where its numbers go. */
  room(g: number): number {
    const k = this.count[g]! * EACH;
    this.count[g]!++;
    if (k + EACH > this.rows[g]!.length) this.rows[g] = longer(this.rows[g]!);
    return k;
  }
  roomAside(g: number): number {
    const k = this.asides * EACH;
    this.coarse = this.asides++ ? Math.min(this.coarse, g) : g;
    if (k + EACH > this.aside.length) this.aside = longer(this.aside);
    return k;
  }
  clear(): void {
    this.count.fill(0);
    this.asides = 0;
  }
}
function longer(old: Float32Array): Float32Array<ArrayBuffer> {
  const own = new Float32Array(Math.max(EACH * 16, old.length * 2));
  own.set(old);
  return own;
}

/** A shape on the chip: its corners once, and one list for each way to join them. */
interface Laid {
  readonly vao: WebGLVertexArrayObject;
  readonly buffers: readonly WebGLBuffer[];
  /** Where the list of each grade begins, in bytes, and how long it is. */
  readonly lists: readonly { readonly from: number; readonly count: number }[];
  used: number;
}

/** Everything that stands about in great numbers. What each picture needs of it is sent to the chip in one piece. */
export class Crowds {
  readonly #chip: Chip;
  readonly #all = new Map<string, Crowd>();
  readonly #laid = new Map<Float32Array, Laid>();
  readonly #each: WebGLBuffer;
  #sent = new Float32Array(EACH * 1024);
  #pictures = 0;
  /** How long it took to make those that were begun in this picture, and whether some have to wait for the next one. */
  #spent = 0;
  behind = false;
  /** For looking at a moment: nobody has to wait. */
  whole = false;
  /** Those that somebody is in, in this picture. */
  now: readonly Crowd[] = [];

  constructor(chip: Chip) {
    this.#chip = chip;
    this.#each = chip.gl.createBuffer()!;
  }
  /** The crowd of a name. It stays the same, and its shape is made when somebody is to be put in it. */
  of(name: string, make: () => Shape, manner: Manner): Crowd {
    let c = this.#all.get(name);
    if (!c) {
      c = new Crowd(make, manner);
      this.#all.set(name, c);
    }
    return c;
  }
  /**
   * Whether somebody can be put in it now. A new shape is made for that, unless this picture has made enough of them. The
   * one that is gone up to never waits.
   */
  open(c: Crowd): boolean {
    if (c.begun) return true;
    if (this.#spent > MAKING && !this.whole && !c.manner.held) {
      this.behind = true;
      return false;
    }
    const began = performance.now();
    c.begin();
    this.#spent += performance.now() - began;
    return true;
  }
  clear(): void {
    for (const c of this.#all.values()) c.clear();
    this.#spent = 0;
    this.behind = false;
  }

  /** Sends all of them to the chip, one after another. */
  send(): void {
    this.#pictures++;
    let n = 0;
    const now: Crowd[] = [];
    for (const c of this.#all.values()) {
      const all = c.count.reduce((a, b) => a + b, c.asides);
      if (!all) continue;
      n += all;
      c.seen = this.#pictures;
      now.push(c);
    }
    if (n * EACH > this.#sent.length)
      this.#sent = new Float32Array(Math.max(n * EACH, this.#sent.length * 2));
    let first = 0;
    for (const c of now) {
      c.parts = [];
      let last: Part | undefined;
      for (let g = 0; g < c.rows.length; g++) {
        const count = c.count[g]!;
        if (!count) continue;
        this.#sent.set(c.rows[g]!.subarray(0, count * EACH), first * EACH);
        if (last && count < FEW) last.count += count;
        else {
          last = { grade: g, first, count };
          c.parts.push(last);
        }
        first += count;
      }
      c.shade = c.asides ? { grade: c.coarse, first, count: c.asides } : undefined;
      if (c.asides) this.#sent.set(c.aside.subarray(0, c.asides * EACH), first * EACH);
      first += c.asides;
    }
    this.now = now;
    const { gl } = this.#chip;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.#each);
    gl.bufferData(gl.ARRAY_BUFFER, this.#sent.subarray(0, n * EACH), gl.STREAM_DRAW);
    this.#forget();
  }

  /** Draws some of a crowd. It can be told to join the corners more coarsely than they need. */
  draw(c: Crowd, { grade, first, count }: Part, coarser = 0): void {
    const { gl } = this.#chip;
    const own = this.#lay(c.shape);
    own.used = this.#pictures;
    gl.bindVertexArray(own.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.#each);
    const at = first * EACH * 4;
    for (let i = 0; i < 4; i++) gl.vertexAttribPointer(5 + i, 3, gl.FLOAT, false, EACH * 4, at + i * 12);
    gl.vertexAttribPointer(9, 2, gl.FLOAT, false, EACH * 4, at + 48);
    const list = own.lists[Math.min(own.lists.length - 1, grade + coarser)]!;
    gl.drawElementsInstanced(gl.TRIANGLES, list.count, gl.UNSIGNED_SHORT, list.from, count);
  }

  #lay(shape: Shape): Laid {
    let own = this.#laid.get(shape.corners);
    if (own) return own;
    const { gl } = this.#chip;
    const [vao, corners, order] = [gl.createVertexArray()!, gl.createBuffer()!, gl.createBuffer()!];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, shape.corners, gl.STATIC_DRAW);
    let from = 0;
    [3, 3, 3, 2, 3].forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, from);
      from += n * 4;
    });
    for (let i = 5; i < 10; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribDivisor(i, 1);
    }
    const grades = gradesOf(shape);
    const lists: { from: number; count: number }[] = [];
    const all = new Uint16Array(grades.reduce((n, g) => n + g.order.length, 0));
    let n = 0;
    for (const { order } of grades) {
      lists.push({ from: n * 2, count: order.length });
      all.set(order, n);
      n += order.length;
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, all, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    own = { vao, buffers: [corners, order], lists, used: this.#pictures };
    this.#laid.set(shape.corners, own);
    return own;
  }
  #forget(): void {
    if (this.#pictures % LONG) return;
    const { gl } = this.#chip;
    for (const [corners, l] of this.#laid) {
      if (l.used > this.#pictures - LONG) continue;
      gl.deleteVertexArray(l.vao);
      for (const b of l.buffers) gl.deleteBuffer(b);
      this.#laid.delete(corners);
    }
  }
}

/** How far a thing reaches: how high its middle is and how far it goes from there up and to the side, against its size. */
export interface Reach {
  readonly middle: number;
  readonly up: number;
  readonly side: number;
}
/** The room that several shapes take up together, turned any way round their upright line. */
export function reachOf(shapes: readonly Shape[]): Reach {
  let [low, top, side] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0];
  for (const s of shapes) {
    const { middle, half } = roomOf(s);
    low = Math.min(low, middle[1] - half[1]);
    top = Math.max(top, middle[1] + half[1]);
    side = Math.max(side, Math.hypot(Math.abs(middle[0]) + half[0], Math.abs(middle[2]) + half[2]));
  }
  return { middle: (low + top) / 2, up: (top - low) / 2, side };
}
