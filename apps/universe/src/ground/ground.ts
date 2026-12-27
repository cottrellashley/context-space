import { clamp } from '@hkp/engine';
import { frameAt, fromLonLat, grown, inFrame, Land, type Nature, type Tile } from '@hkp/grow';
import { type Mat, type Shape, STILL, type Vec } from '@hkp/solid';
import { smooth } from '../eye.ts';
import type { Chip, Program } from '../gl.ts';
import { house, leaf, leaves, models, twig } from './models.ts';
import { type Found, gather } from './nature.ts';
import { CORNER, chance, FIELD, type Setting, SPOT } from './setting.ts';
import { BANKS, LAND, STAND } from './shaders.ts';

const EARTH = 6.371e6;
/** Where on the twig the leaf hangs that the eye goes into, from the ground at the spot, in metres. */
const UP = 2.7;
/** How far the light falls in from the straight way down, which is how the leaf lies. */
export const LEAN = 0.72;

/** What the ground is told for each picture. */
export interface Look {
  /** From the ground's own ways, east, up and south, to those of the eye. */
  readonly view: Mat;
  readonly high: number;
  readonly focal: number;
  readonly lens: readonly [number, number, number, number];
  readonly page: readonly [number, number];
  readonly sec: number;
  readonly inks: Readonly<Record<string, Vec>>;
  /** Where the middle of the view is, in metres east and south of the spot. */
  readonly at: readonly [number, number];
  readonly fade: number;
  /** The date, in years before 2026. */
  readonly ago: number;
}
interface Crowd {
  readonly shape: Shape;
  readonly kind: number;
  /** Numbers of each: 3 place, 3 size, 3 turn and chance, 3 colour. */
  readonly data: number[];
  readonly outline: number;
  readonly sway: number;
  readonly reach: number;
  readonly own?: Mat;
  readonly two?: true;
}
const EACH = 12;
/** Numbers for each point of the ground: 3 place, 3 normal, 4 cover, how far the bank is, and how soft the borders are. */
const POINT = 12;
/** From so many pixels on a thing is drawn with all its leaves, and below so many without an outline. */
const [FINE, SMALL] = [110, 7];
/** What lies round the tree over the spot is left free. */
const FREE = 5;
/** Points along one side of a tile, with one more all round that hangs down, so that no gap opens between two tiles. */
const NET = 35;
interface Laid {
  readonly vao: WebGLVertexArrayObject;
  readonly points: WebGLBuffer;
  readonly own: Mat;
  readonly off: Vec;
  used: number;
}
type Three = [number, number, number];
const blend = (a: Vec, b: Vec, u: number): Vec => [
  a[0] + (b[0] - a[0]) * u,
  a[1] + (b[1] - a[1]) * u,
  a[2] + (b[2] - a[2]) * u,
];

/** The known waters of a setting, as pieces of line in metres east and south of the spot, each with half its width. */
interface Waters {
  readonly at: Float32Array;
  readonly wides: Float32Array;
  readonly many: number;
}
function watersOf(s: Nature['settings'][number]): Waters {
  const home = frameAt(fromLonLat([SPOT.lon, SPOT.lat]));
  const parts = (s.known ?? []).flatMap((k) => {
    if (!k.line || (k.cover !== 'river' && k.cover !== 'sea')) return [];
    const flat = k.line.map((p) => {
      const [east, north] = inFrame(home, fromLonLat(p), EARTH);
      return [east, -north] as const;
    });
    return flat.slice(1).map((b, i) => ({ at: [...flat[i]!, ...b], half: (k.wide ?? 0) / 2 }));
  });
  if (parts.length > BANKS)
    throw new Error(`The waters of ${s.id} have ${parts.length} pieces, more than the ground can draw`);
  const wides = new Float32Array(BANKS);
  parts.forEach((p, i) => {
    wides[i] = p.half;
  });
  return { at: new Float32Array(parts.flatMap((p) => p.at)), wides, many: parts.length };
}
/** What has been read from the tables of nature. */
interface Known {
  readonly land: Land;
  readonly nature: Nature;
  readonly looks: Found['looks'];
  readonly best: Found['best'];
  readonly waters: ReadonlyMap<string, Waters>;
}
const tint = (hex: string): Vec =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as unknown as Vec;

/** The ground and all that stands on it, grown from the place and the date alone. */
export class Ground {
  readonly #chip: Chip;
  readonly #land: Program;
  readonly #stand: Program;
  readonly #order: { readonly buffer: WebGLBuffer; readonly count: number };
  readonly #shapes = new Map<
    string,
    { buffer: WebGLBuffer; count: number; vao: WebGLVertexArrayObject; each: WebGLBuffer }
  >();
  #known: Known | undefined;
  /** Until the tables of nature are there, nothing can be grown. */
  readonly came: Promise<void> = gather().then(({ nature, looks, best }) => {
    this.#known = {
      ...{ nature, looks, best },
      land: new Land(nature, { known: () => [{ at: [SPOT.lon, SPOT.lat], wide: FREE }] }),
      waters: new Map(nature.settings.map((s) => [s.id, watersOf(s)])),
    };
  });
  get ready(): boolean {
    return !!this.#known;
  }
  readonly #home = frameAt(fromLonLat([SPOT.lon, SPOT.lat]));
  readonly #laid = new Map<Tile, Laid>();
  #frames = 0;
  #stood = '';
  #crowds: Crowd[] = [];
  /** How high the ground is at the spot. It follows the tiles as they get finer. */
  #base: number | undefined;

  constructor(chip: Chip) {
    this.#chip = chip;
    this.#land = chip.program(LAND);
    this.#stand = chip.program(STAND);
    const { gl } = chip;
    const g: number[] = [];
    for (let i = 0; i < NET - 1; i++)
      for (let j = 0; j < NET - 1; j++) {
        const [a, b] = [i * NET + j, i * NET + j + 1];
        g.push(a, b, a + NET, b, b + NET, a + NET);
      }
    const buffer = gl.createBuffer()!;
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g), gl.STATIC_DRAW);
    this.#order = { buffer, count: g.length };
  }
  /** For looking at a moment: everything is grown before it is drawn, however long that takes. */
  whole = false;

  /** The place that is looked at: the ground below the middle of the view, and from close by the leaf over the spot. */
  #aim(at: readonly [number, number], high: number): Vec {
    const u = smooth(900, 60, high);
    return [at[0] * (1 - u), (this.#base ?? 0) + UP * u, at[1] * (1 - u)];
  }

  /** From the flat plane of a tile to the ways at the spot: east, up and south. */
  #place(tile: Tile): { own: Mat; off: Vec } {
    const t = frameAt(fromLonLat(tile.at));
    const { at, east, north } = this.#home;
    const to = (v: Vec): Vec => {
      const d = (a: Vec): number => a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
      return [d(east), d(at), -d(north)];
    };
    const [e, u, n] = [to(t.east), to(t.at), to(t.north)];
    const [x, y, z] = inFrame(this.#home, t.at, EARTH);
    return { own: [e[0], u[0], -n[0], e[1], u[1], -n[1], e[2], u[2], -n[2]], off: [x, z, -y] };
  }

  /** Sends the net of a tile to the chip, once. */
  #lay(tile: Tile): Laid {
    const kept = this.#laid.get(tile);
    if (kept) {
      kept.used = this.#frames;
      return kept;
    }
    const { gl } = this.#chip;
    const { n, at, cover, soft, bank } = tile.ground;
    const g = new Float32Array(NET * NET * POINT);
    const inner = (v: number): number => clamp(v - 1, 0, n - 1);
    const p = (i: number, j: number, c: number): number =>
      at[(clamp(i, 0, n - 1) * n + clamp(j, 0, n - 1)) * 3 + c]!;
    for (let i = 0; i < NET; i++)
      for (let j = 0; j < NET; j++) {
        const [a, b] = [inner(i), inner(j)];
        const k = (a * n + b) * 3;
        const [x, y, h] = [at[k]!, at[k + 1]!, at[k + 2]!];
        const edge = i === 0 || j === 0 || i === NET - 1 || j === NET - 1;
        const [ux, uy, uh] = [0, 1, 2].map((c) => p(a, b + 1, c) - p(a, b - 1, c)) as Three;
        const [vx, vy, vh] = [0, 1, 2].map((c) => p(a + 1, b, c) - p(a - 1, b, c)) as Three;
        const m: Three = [uy * vh - uh * vy, uh * vx - ux * vh, ux * vy - uy * vx];
        const l = (Math.hypot(...m) || 1) * (m[2] < 0 ? -1 : 1);
        const c = (a * n + b) * 4;
        g.set(
          [
            ...[x, h - (x * x + y * y) / 2 / EARTH - (edge ? tile.wide * 0.02 : 0), -y],
            ...[m[0] / l, m[2] / l, -m[1] / l],
            ...[0, 1, 2, 3].map((q) => cover[c + q]! / 255),
            clamp(bank[a * n + b]!, -1e6, 1e6),
            soft[a * n + b]! / 255,
          ],
          (i * NET + j) * POINT,
        );
      }
    const [vao, points] = [gl.createVertexArray()!, gl.createBuffer()!];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    gl.bufferData(gl.ARRAY_BUFFER, g, gl.STATIC_DRAW);
    let from = 0;
    [3, 3, 4, 2].forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, POINT * 4, from);
      from += size * 4;
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.#order.buffer);
    gl.bindVertexArray(null);
    const laid = { vao, points, ...this.#place(tile), used: this.#frames };
    this.#laid.set(tile, laid);
    return laid;
  }
  #forget(): void {
    if (this.#laid.size < 1200) return;
    const { gl } = this.#chip;
    for (const [tile, l] of this.#laid) {
      if (l.used > this.#frames - 60) continue;
      gl.deleteVertexArray(l.vao);
      gl.deleteBuffer(l.points);
      this.#laid.delete(tile);
    }
  }

  #year = Number.NaN;
  /**
   * The year that the ground is grown for. It follows the date in steps, so that a wood is not grown anew in every
   * picture while time runs. In deep time the date that the setting was written for stands for all of it.
   */
  #dated(year: number, known: Known): number {
    if (year < -1e5) {
      const s = known.nature.settings.find((s) => year >= (s.from ?? -1e99) && year < (s.to ?? 1e99));
      this.#year = s ? known.best.get(s.id)! : year;
    } else if (!(Math.abs(year - this.#year) < 40)) this.#year = year;
    return this.#year;
  }

  /** How high the ground is at the spot, from the finest tile that has it. */
  #level(tiles: readonly Tile[]): void {
    let best: { level: number; high: number } | undefined;
    for (const tile of tiles) {
      if (best && tile.level <= best.level) continue;
      const { off } = this.#lay(tile);
      if (Math.hypot(off[0], off[2]) > tile.wide) continue;
      const { n, at } = tile.ground;
      let [near, high] = [Number.POSITIVE_INFINITY, 0];
      for (let k = 0; k < n * n; k++) {
        const d = Math.hypot(at[k * 3]! + off[0], -at[k * 3 + 1]! + off[2]);
        if (d < near) [near, high] = [d, at[k * 3 + 2]!];
      }
      if (near < (tile.wide / n) * 1.5) best = { level: tile.level, high };
    }
    if (!best) return;
    const now = this.#base ?? best.high;
    this.#base = Math.abs(now - best.high) < 1e-3 ? best.high : now + (best.high - now) * 0.2;
  }

  readonly #numbers = new WeakMap<Tile, number>();
  #count = 0;
  #number(tile: Tile): number {
    if (!this.#numbers.has(tile)) this.#numbers.set(tile, this.#count++);
    return this.#numbers.get(tile)!;
  }

  /** Everything that stands on the tiles, one crowd for each shape, and the tree over the spot with its leaf. */
  #grow(
    known: Known,
    s: Setting,
    tiles: readonly Tile[],
    high: number,
    year: number,
    inks: Look['inks'],
    eye: Vec,
    focal: number,
  ): void {
    const near = high < 90 ? 2 : high < 2600 ? 1 : 0;
    const far = high > 1300 ? 2 : high > 420 ? 1 : 0;
    // how fine each thing is drawn goes by how large it looks, which is worked out anew once the eye has moved by a part of its height
    const step = Math.log(Math.max(high, 1)) / Math.log(1.2);
    const pace = 1.2 ** Math.round(step) * 0.2;
    const stood = [
      Math.round(step),
      Math.round(eye[0] / pace),
      Math.round(eye[2] / pace),
      Math.round(focal / 50),
    ];
    const key = `${s.id} ${near} ${far} ${stood.join()} ${this.#base?.toFixed(2)} ${inks.paper![0]} ${tiles.map((t) => this.#number(t)).join()}`;
    if (key === this.#stood) return;
    this.#stood = key;
    const crowds = new Map<string, Crowd>();
    const put = (
      shape: Shape,
      kind: number,
      reach: number,
      n: readonly number[],
      more: Partial<Crowd> = {},
    ): void => {
      const k = `${shape.key} ${kind}`;
      let c = crowds.get(k);
      if (!c) {
        c = { shape, kind, reach, data: [], outline: 1, sway: 0, ...more };
        crowds.set(k, c);
      }
      for (const v of n) c.data.push(v);
    };
    const { life, ochre, matter, warm, hot, paper, ink } = inks as Record<string, Vec>;
    const bark = blend(matter!, ochre!, 0.4);
    for (const tile of tiles) {
      const { own, off } = this.#lay(tile);
      const { things } = tile;
      for (const { kind, first, count } of things.runs) {
        const look = known.looks[kind];
        if (!look) continue;
        const { grows } = known.nature.kinds[kind]!;
        const coat = tint(look.colour);
        const list = look.shape === 'house' ? undefined : models[look.shape];
        for (let i = first; i < first + count; i++) {
          const part = grown(year, things.from[i]!, things.to[i]!, grows);
          if (part < 0.03) continue;
          const [a, b] = [things.at[i * 3]!, things.at[i * 3 + 1]!];
          const y = things.at[i * 3 + 2]! - (a * a + b * b) / 2 / EARTH - 0.03;
          const at = [0, 1, 2].map(
            (r) => own[r * 3]! * a + own[r * 3 + 1]! * y - own[r * 3 + 2]! * b + off[r]!,
          );
          const [tall, wide] = [things.high[i]! * part, things.wide[i]! * part];
          const away = Math.hypot(at[0]! - eye[0], at[1]! - eye[1], at[2]! - eye[2]);
          const large = (Math.max(tall, wide) * focal) / Math.max(away, 0.1);
          const by = (k: number): number => chance(things.seed[i]!, k, 7);
          // the last of the three says from how near it is there: 2 and its rank
          const turn = [things.turn[i]!, by(1), 2 + things.rank[i]!];
          if (!list) {
            if (large < 1.2) continue;
            const n = (tint: Vec): number[] => [...at, wide, tall / 1.62, 10, ...turn, ...tint];
            const brick = blend(blend(hot!, matter!, 0.42), by(2) < 0.2 ? paper! : warm!, 0.3);
            const outline = far > 1 ? 0 : 1;
            put(house.walls, 2, 1e6, n(brick), { outline });
            put(house.roof, 2, 1e6, n(blend(matter!, ink!, 0.12)), { outline });
            if (!far) put(house.holes, 2, 1e6, n(blend(ink!, paper!, 0.25)), { outline: 0 });
            continue;
          }
          const m = list[Math.floor(by(3) * list.length)]!;
          const cone = look.shape === 'conifer';
          const leafy = cone || look.shape === 'broadleaf';
          const green = blend(
            blend(life!, ochre!, 0.06 + 0.22 * by(4)),
            cone ? ink! : paper!,
            cone ? 0.14 : 0.14 * by(5),
          );
          const goes = look.shape === 'person' || look.shape === 'beast' || look.shape === 'saurian';
          if (goes || look.shape === 'strider' || look.shape === 'fence') {
            // what is alive or made by hand keeps its own colour, only a little nearer to the page
            put(m.green, 0, 1e6, [
              ...at,
              wide,
              tall,
              wide,
              ...turn,
              ...blend(coat, by(4) < 0.3 ? warm! : paper!, 0.22),
            ]);
            continue;
          }
          const across = wide * (look.shape === 'broadleaf' ? 1.2 : 1);
          const row = [...at, across, tall, across, ...turn];
          if (m.plain && large < FINE) {
            const small = large < SMALL;
            put(small ? { ...m.plain, key: `${m.plain.key}/small` } : m.plain, 1, 1e6, [...row, ...green], {
              outline: small ? 0 : far > 1 ? 0.35 : 0.7,
            });
            continue;
          }
          if (m.wood) put(m.wood, 0, 1e6, [...row, ...bark], { sway: 0.2 });
          // what is low is a little darker than the ground that it stands on
          put(m.green, leafy ? 1 : 0, 1e6, [...row, ...(leafy ? green : blend(green, ink!, 0.24))], {
            outline: leafy ? 1 : 0,
            sway: leafy ? 0.35 : 9,
            ...(!leafy && { two: true }),
          });
        }
      }
    }
    const level = this.#base ?? 0;
    // ---- the tree over the spot, which the twig belongs to
    if (near) {
      const m = models.broadleaf[0]!;
      const row = [-4.9, level - 0.05, -2.9, 15, 17, 15, 1.1, 0.4, 0];
      put(m.wood!, 0, 1e6, [...row, ...bark], { sway: 0.2 });
      put(m.green, 1, 1e6, [...row, ...blend(life!, ochre!, 0.1)], { sway: 0.35 });
    }
    // ---- the twig over the spot
    if (near > 1) {
      const y = level + UP;
      const green = blend(life!, paper!, 0.12);
      put(twig, 0, 1e6, [0, y, 0, 1, 1, 1, 0, 0.3, 0, ...bark], { outline: 1 });
      const blade = this.#leaf(s);
      for (const l of leaves)
        put(
          { ...blade, key: `${blade.key}/${leaves.indexOf(l)}` },
          3,
          1e6,
          [
            l.at[0],
            y + l.at[1],
            l.at[2],
            ...Array(3).fill(s.leaf.long * l.size),
            0,
            chance(leaves.indexOf(l), 1, 2),
            0,
            ...blend(green, ochre!, 0.2 * chance(leaves.indexOf(l), 5, 2)),
          ],
          { own: l.turn, two: true, outline: 0 },
        );
      // the one in the middle lies square to the light and to the eye
      const [c, d] = [Math.cos(LEAN), Math.sin(LEAN)];
      const turn: Mat = [1, 0, 0, 0, c, -d, 0, d, c];
      put(
        { ...blade, key: `${blade.key}/this` },
        3,
        1e6,
        [0, y, 0, ...Array(3).fill(s.leaf.long), 0, 0.5, 0, ...green],
        { own: turn, two: true, outline: 0 },
      );
    }
    this.#crowds = [...crowds.values()];
    for (const c of this.#crowds) this.#send(c);
  }
  #blades = new Map<number, Shape>();
  #leaf(s: Setting): Shape {
    const { lobes } = s.leaf;
    if (!this.#blades.has(lobes)) this.#blades.set(lobes, leaf(lobes));
    return this.#blades.get(lobes)!;
  }
  #send(c: Crowd): void {
    const { gl } = this.#chip;
    let h = this.#shapes.get(c.shape.key);
    if (!h) {
      const [vao, buffer, each] = [gl.createVertexArray()!, gl.createBuffer()!, gl.createBuffer()!];
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, c.shape.data, gl.STATIC_DRAW);
      let from = 0;
      [3, 3, 3, 2, 3].forEach((n, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, 56, from);
        from += n * 4;
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, each);
      for (let i = 0; i < 4; i++) {
        gl.enableVertexAttribArray(5 + i);
        gl.vertexAttribPointer(5 + i, 3, gl.FLOAT, false, 48, i * 12);
        gl.vertexAttribDivisor(5 + i, 1);
      }
      gl.bindVertexArray(null);
      h = { buffer, count: c.shape.data.length / 14, vao, each };
      this.#shapes.set(c.shape.key, h);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, h.each);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(c.data), gl.DYNAMIC_DRAW);
  }

  draw(s: Setting, o: Look): void {
    const known = this.#known;
    if (o.fade < 0.01 || !known) return;
    this.#frames++;
    const { high, view: V } = o;
    const eyeAt = (): Vec => {
      const aim = this.#aim(o.at, high);
      return [aim[0] + V[6] * high, aim[1] + V[7] * high, aim[2] + V[8] * high];
    };
    let eye = eyeAt();
    // whether a ball can be in the picture
    const slack = Math.hypot(o.page[0], o.page[1]) / 2 / o.focal + 0.12;
    const sees = (p: Vec, wide: number): boolean => {
      const d: Vec = [p[0] - eye[0], p[2] - eye[1], -p[1] - eye[2]];
      const [x, y, z] = [0, 3, 6].map((r) => V[r]! * d[0] + V[r + 1]! * d[1] + V[r + 2]! * d[2]) as Three;
      return z < wide && Math.hypot(x, y) - wide * 1.5 < Math.max(0, -z) * slack;
    };
    const year = this.#dated(2026 - o.ago, known);
    // the air hides what is further off than this, so nothing is grown there
    const over = Math.max(high * 0.02, V[7] * high);
    const air = 1100 + 26 * over + Math.sqrt(over) * 260;
    const look = (): readonly Tile[] =>
      known.land.look({
        ...{ at: [SPOT.lon, SPOT.lat], eye: [eye[0], -eye[2], eye[1]], fine: 1 / o.focal },
        ...{ reach: Math.min(3e5, air * 5 + 4000), year, sees },
      });
    let tiles = look();
    for (let i = 0; this.whole && known.land.missing && i < 900; i++) tiles = look();
    this.#level(tiles);
    this.#grow(known, s, tiles, high, year, o.inks, eye, o.focal);
    eye = eyeAt();
    const { gl } = this.#chip;
    const from = (p: Vec): Vec => [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
    const same = {
      ...{ view: V, lens: o.lens, fade: o.fade },
      near: [Math.log2(Math.max(high * 0.03, 1e-6)), Math.log2(6e5 + high * 4)],
      air,
      page: o.page,
      fine: 1 / o.focal,
    };
    this.#chip.nearest(() => {
      this.#chip.use(this.#land, {
        ...same,
        field: FIELD,
        corner: CORNER,
        // from far up the ground opens out from the spot, so that the coast on the globe is not lost before its time
        spread: high < 8e4 ? 1e9 : 2.4e5 * (8e4 / high) ** 1.1,
        // where the trees themselves are drawn, the ground under them is only ground
        crowns: smooth(1500, 5000, high),
        warmth: s.fields ? 0.3 : 0.9,
      });
      const where = (name: string) => gl.getUniformLocation(this.#land.p, name);
      const [own, off, moved, streets, along] = ['own', 'off', 'moved', 'streets', 'along'].map(where) as [
        WebGLUniformLocation | null,
        WebGLUniformLocation | null,
        WebGLUniformLocation | null,
        WebGLUniformLocation | null,
        WebGLUniformLocation | null,
      ];
      // the widest setting of this date knows the whole of the rivers
      const water = known.nature.settings
        .filter((w) => year >= (w.from ?? -1e99) && year < (w.to ?? 1e99))
        .map((w) => known.waters.get(w.id)!)
        .sort((a, b) => b.many - a.many)[0];
      gl.uniform1i(where('many'), water?.many ?? 0);
      if (water?.many) {
        gl.uniform4fv(where('banks'), water.at);
        gl.uniform4fv(where('wides'), water.wides);
      }
      const cell = where('cell');
      for (const tile of tiles) {
        const l = this.#lay(tile);
        gl.uniform1f(cell, tile.wide / (tile.ground.n - 1));
        gl.uniformMatrix3fv(own, true, new Float32Array(l.own));
        gl.uniform3fv(off, new Float32Array(from(l.off)));
        gl.uniform3fv(moved, new Float32Array(l.off));
        const t = tile.streets;
        gl.uniform4f(streets, t?.over ?? 1e6, t?.up ?? 1e6, t?.x ?? 5e5, t?.y ?? 5e5);
        gl.uniform2f(along, t?.turn ?? 0, t?.wide ?? 0);
        gl.bindVertexArray(l.vao);
        gl.drawElements(gl.TRIANGLES, this.#order.count, gl.UNSIGNED_SHORT, 0);
      }
      if (o.fade < 0.99) return;
      for (const c of this.#crowds) {
        const h = this.#shapes.get(c.shape.key)!;
        const n = c.data.length / EACH;
        gl.bindVertexArray(h.vao);
        const values = {
          ...same,
          off: from([0, 0, 0]),
          own: c.own ?? STILL,
          reach: c.reach,
          sway: c.sway,
          kind: c.kind,
          lobes: s.leaf.lobes,
          clear: 17 * smooth(9, 26, high),
        };
        if (c.outline) {
          gl.enable(gl.CULL_FACE);
          gl.cullFace(gl.FRONT);
          this.#chip.use(this.#stand, { ...values, hull: c.outline });
          gl.drawArraysInstanced(gl.TRIANGLES, 0, h.count, n);
          gl.disable(gl.CULL_FACE);
        }
        if (!c.two) {
          gl.enable(gl.CULL_FACE);
          gl.cullFace(gl.BACK);
        }
        this.#chip.use(this.#stand, { ...values, hull: 0 });
        gl.drawArraysInstanced(gl.TRIANGLES, 0, h.count, n);
        gl.disable(gl.CULL_FACE);
      }
    });
    this.#forget();
  }
}
