import { clamp } from '@hkp/engine';
import type { Shape } from '@hkp/solid';
import { type Mat, STILL, type Vec } from '@hkp/solid';
import { smooth } from '../eye.ts';
import type { Chip, Program } from '../gl.ts';
import { fence, house, leaf, leaves, type Model, models, twig } from './models.ts';
import {
  CORNER,
  type Cover,
  chance,
  coverAt,
  FIELD,
  type Growth,
  heightAt,
  type Setting,
  toWater,
} from './setting.ts';
import { LAND, STAND } from './shaders.ts';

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
const RINGS = 116;
const ROUND = 112;

/** The ground and all that stands on it, made again whenever it is needed from the place and the date alone. */
export class Ground {
  readonly #chip: Chip;
  readonly #land: Program;
  readonly #stand: Program;
  readonly #mesh: {
    readonly vao: WebGLVertexArrayObject;
    readonly points: WebGLBuffer;
    readonly count: number;
  };
  readonly #points = new Float32Array(RINGS * ROUND * 12);
  readonly #shapes = new Map<
    string,
    { buffer: WebGLBuffer; count: number; vao: WebGLVertexArrayObject; each: WebGLBuffer }
  >();
  #laid = '';
  #stood = '';
  #crowds: Crowd[] = [];
  #ref: Vec = [0, 0, 0];
  #setting: Setting | undefined;

  constructor(chip: Chip) {
    this.#chip = chip;
    this.#land = chip.program(LAND);
    this.#stand = chip.program(STAND);
    const { gl } = chip;
    const [vao, points, order] = [gl.createVertexArray()!, gl.createBuffer()!, gl.createBuffer()!];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    let from = 0;
    [3, 3, 4, 2].forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 48, from);
      from += n * 4;
    });
    const g: number[] = [];
    for (let i = 0; i < RINGS - 1; i++)
      for (let j = 0; j < ROUND; j++) {
        const [a, b] = [i * ROUND + j, i * ROUND + ((j + 1) % ROUND)];
        g.push(a, a + ROUND, b, b, a + ROUND, b + ROUND);
      }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(g), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.#mesh = { vao, points, count: g.length };
  }

  /** The place that is looked at: the ground below the middle of the view, and from close by the leaf over the spot. */
  static aim(s: Setting, at: readonly [number, number], high: number): Vec {
    const u = smooth(900, 60, high);
    const [x, z] = [at[0] * (1 - u), at[1] * (1 - u)];
    return [x, heightAt(s, x, z) + UP * u, z];
  }

  /** The surface as rings round the middle, each a little wider than the last, so that it is as fine as it has to be. */
  #lay(s: Setting, at: readonly [number, number], high: number): void {
    const first = Math.floor(Math.log2(Math.max(high, 0.4) * 0.03) * 5);
    const grid = 2 ** Math.floor(Math.log2(Math.max(high, 1) * 0.3));
    const [cx, cz] = high < 900 ? [0, 0] : [Math.round(at[0] / grid) * grid, Math.round(at[1] / grid) * grid];
    const key = `${s.id} ${first} ${cx} ${cz}`;
    if (key === this.#laid) return;
    this.#laid = key;
    const g = this.#points;
    const base = heightAt(s, cx, cz);
    this.#ref = [cx, base, cz];
    for (let i = 0; i < RINGS; i++) {
      const r = i === 0 ? 0 : 2 ** ((first + i) / 5);
      const fine = r * 0.24;
      for (let j = 0; j < ROUND; j++) {
        const a = ((j + (i % 2) / 2) / ROUND) * Math.PI * 2;
        const [dx, dz] = [Math.cos(a) * r, Math.sin(a) * r];
        const [x, z] = [cx + dx, cz + dz];
        const bank = toWater(s, x, z);
        const c: Cover = coverAt(s, x, z, bank);
        const wood = c.wood * smooth(900, 2500, r) * 14;
        const y = heightAt(s, x, z, fine, bank) + wood - base - (r * r) / 2 / EARTH;
        g.set(
          [dx, y, dz, 0, 1, 0, c.wood, c.field, c.town, c.water, x % 8192, z % 8192],
          (i * ROUND + j) * 12,
        );
      }
    }
    // which way the ground slopes, taken as far to every side, so that no hill is drawn out along the rings
    const steep = 1 + 2.5 * smooth(400, 6000, high);
    for (let i = 0; i < RINGS; i++) {
      const wide = Math.max(0.05, 2 ** ((first + i) / 5) * 0.16);
      for (let j = 0; j < ROUND; j++) {
        const k = (i * ROUND + j) * 12;
        const [x, z] = [cx + g[k]!, cz + g[k + 2]!];
        const at = (a: number, b: number): number => heightAt(s, x + a, z + b, wide * 2, 1e4);
        const [e, f] = [at(wide, 0) - at(-wide, 0), at(0, wide) - at(0, -wide)];
        const n = [(-e * steep) / 2 / wide, 1, (-f * steep) / 2 / wide];
        const l = Math.hypot(...n);
        g.set(
          n.map((v) => v / l),
          k + 3,
        );
      }
    }
    const { gl } = this.#chip;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.#mesh.points);
    gl.bufferData(gl.ARRAY_BUFFER, g, gl.DYNAMIC_DRAW);
  }

  /** Everything that stands near enough to be more than a mark on the ground. */
  #grow(s: Setting, at: readonly [number, number], high: number, inks: Look['inks']): void {
    const level = Math.round(Math.log2(Math.max(high, 0.02)) * 2);
    const near = high < 900;
    const grid = Math.max(20, high * 0.25);
    const [cx, cz] = near ? [0, 0] : [Math.round(at[0] / grid) * grid, Math.round(at[1] / grid) * grid];
    const key = `${s.id} ${Math.max(level, -4)} ${cx} ${cz} ${inks.paper![0]}`;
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
      const k = `${shape.key} ${kind} ${reach}`;
      let c = crowds.get(k);
      if (!c) {
        c = { shape, kind, reach, data: [], outline: 1, sway: 0, ...more };
        crowds.set(k, c);
      }
      c.data.push(...n);
    };
    const blend = (a: Vec, b: Vec, u: number): Vec => [
      a[0] + (b[0] - a[0]) * u,
      a[1] + (b[1] - a[1]) * u,
      a[2] + (b[2] - a[2]) * u,
    ];
    const { life, ochre, matter, warm, hot, paper, ink } = inks as Record<string, Vec>;
    const bark = blend(matter!, ochre!, 0.4);
    const pick = (list: readonly Growth[], u: number): Growth => {
      const all = list.reduce((n, g) => n + g.share, 0);
      let k = u * all;
      for (const g of list) {
        k -= g.share;
        if (k < 0) return g;
      }
      return list[0]!;
    };
    const plant = (
      g: Growth,
      x: number,
      z: number,
      i: number,
      j: number,
      reach: number,
      plain: boolean,
    ): void => {
      const list: readonly Model[] = models[g.shape];
      const m = list[Math.floor(chance(i, j, 41) * list.length)]!;
      const tall = g.tall[0] + (g.tall[1] - g.tall[0]) * chance(i, j, 42);
      const across = g.wide * (0.75 + 0.5 * chance(i, j, 43)) * (g.shape === 'broadleaf' ? 1.25 : 1);
      const y = heightAt(s, x, z) - 0.03;
      const turn = [chance(i, j, 44) * 6.28, chance(i, j, 45), 1];
      const green = blend(
        blend(life!, ochre!, 0.5 * (1 - g.green) + 0.22 * chance(i, j, 46)),
        g.shape === 'conifer' ? ink! : paper!,
        g.shape === 'conifer' ? 0.14 : 0.14 * chance(i, j, 47),
      );
      const size = [across, tall, across];
      const tree = tall > 3;
      // what is low is a little darker than the ground that it stands on
      const low = blend(green, ink!, 0.24);
      if (plain && m.plain) {
        put(m.plain, 1, reach, [x, y, z, ...size, ...turn, ...green], {
          outline: high > 700 ? 0.35 : 0.7,
        });
        return;
      }
      if (m.wood) put(m.wood, 0, reach, [x, y, z, ...size, ...turn, ...bark], { sway: 0.2 });
      put(
        m.green,
        tree && g.shape !== 'palm' ? 1 : 0,
        reach,
        [x, y, z, ...size, ...turn, ...(tree ? green : low)],
        {
          outline: tree && g.shape !== 'palm' ? 1 : 0,
          sway: tree ? 0.35 : 9,
          ...((!tree || g.shape === 'palm') && { two: true }),
        },
      );
    };
    // ---- trees
    if (high < 2600) {
      const cell = 9.5;
      const reach = clamp(high * 1.9 + 130, 130, 1500);
      const [i0, j0] = [Math.floor(cx / cell), Math.floor(cz / cell)];
      const n = Math.ceil(reach / cell);
      for (let i = i0 - n; i <= i0 + n; i++)
        for (let j = j0 - n; j <= j0 + n; j++) {
          const [x, z] = [
            (i + 0.15 + 0.7 * chance(i, j, 1)) * cell,
            (j + 0.15 + 0.7 * chance(i, j, 2)) * cell,
          ];
          const away = Math.hypot(x - cx, z - cz);
          if (away > reach || Math.hypot(x, z) < 7) continue;
          const c = coverAt(s, x, z);
          const lone = c.water < 0.1 && c.town < 0.1 && chance(i, j, 3) < 0.012;
          if (!lone && chance(i, j, 4) > c.wood * 0.92) continue;
          plant(pick(s.trees, chance(i, j, 5)), x, z, i, j, reach, away > 95 || high > 420);
        }
    }
    // ---- houses in their streets, and fences round the fields
    if (s.town && high < 4200) {
      const reach = clamp(high * 2.4 + 900, 900, 3200);
      const [bw, bd] = [130, 95];
      for (let i = Math.floor(s.town.west / bw); i <= s.town.east / bw; i++)
        for (let j = Math.floor(s.town.north / bd); j <= s.town.south / bd; j++)
          for (let k = 0; k < 28; k++) {
            const side = k % 2;
            const x = i * bw + 11 + Math.floor(k / 2) * 7.9 + 1;
            const z = j * bd + (side ? bd - 12 : 12);
            const away = Math.hypot(x - cx, z - cz);
            if (away > reach || coverAt(s, x, z).town < 0.9) continue;
            // the town thins out away from the river
            if (chance(i * 64 + k, j, 51) > 0.35 + 0.6 * smooth(s.town.west, s.town.east, x)) continue;
            const floors = 5.6 + 2.6 * chance(i * 64 + k, j, 52);
            const y = heightAt(s, x, z) - 0.1;
            const brick = blend(
              blend(hot!, matter!, 0.42),
              chance(i * 64 + k, j, 53) < 0.2 ? paper! : warm!,
              0.3,
            );
            const n = (tint: Vec): number[] => [x, y, z, 6.9, floors, 10, 0, chance(i, k, 54), 0, ...tint];
            put(house.walls, 2, reach, n(brick), { outline: high > 1300 ? 0 : 1 });
            put(house.roof, 2, reach, n(blend(matter!, ink!, 0.12)), { outline: high > 1300 ? 0 : 1 });
            if (away < 1100 && high < 900)
              put(house.holes, 2, reach, n(blend(ink!, paper!, 0.25)), { outline: 0 });
          }
    }
    if (s.fields && high < 700) {
      const reach = clamp(high * 1.5 + 60, 60, 420);
      for (let i = -3; i <= 3; i++)
        for (let j = -4; j <= 4; j++) {
          for (let k = 0; k < FIELD[0] + FIELD[1]; k += 2.6) {
            const flat = k < FIELD[0];
            const [x, z] = flat
              ? [CORNER[0] + i * FIELD[0] + k, CORNER[1] + j * FIELD[1]]
              : [CORNER[0] + i * FIELD[0], CORNER[1] + j * FIELD[1] + k - FIELD[0]];
            const far = Math.hypot(x - cx, z - cz);
            if (far > reach || far < 9) continue;
            const c = coverAt(s, x, z);
            if (c.wood > 0.4 || c.water > 0.1 || c.town > 0.1) continue;
            put(
              fence,
              2,
              reach,
              [
                x,
                heightAt(s, x, z),
                z,
                2.6,
                1.25,
                2.6,
                flat ? 0 : -Math.PI / 2,
                0.5,
                1,
                ...blend(ochre!, matter!, 0.6),
              ],
              { outline: 0.7 },
            );
          }
        }
    }
    // ---- what grows low, close by
    if (high < 170) {
      const cell = 0.62 * Math.max(1, high / 14) ** 0.8;
      const reach = clamp(high * 1.5 + 9, 9, 190);
      const n = Math.ceil(reach / cell);
      for (let i = -n; i <= n; i++)
        for (let j = -n; j <= n; j++) {
          const [x, z] = [(i + chance(i, j, 61)) * cell, (j + chance(i, j, 62)) * cell];
          const away = Math.hypot(x, z);
          // fewer of them further off, where one hides the next
          if (away > reach || chance(i, j, 63) > 1.15 - away / reach) continue;
          if (coverAt(s, x, z).water > 0.1) continue;
          plant(pick(s.under, chance(i, j, 64)), x, z, i + 5000, j, reach, false);
        }
    }
    // ---- the tree over the spot, which the twig belongs to
    if (high < 2600) {
      const y = heightAt(s, -4.9, -2.9) - 0.03;
      const m = models.broadleaf[0]!;
      const size = [15, 17, 15, 1.1, 0.4, 0];
      put(m.wood!, 0, 1e6, [-4.9, y, -2.9, ...size, ...bark]);
      put(m.green, 1, 1e6, [-4.9, y, -2.9, ...size, ...blend(life!, ochre!, 0.1)], { sway: 0.35 });
    }
    // ---- the twig over the spot
    if (high < 90) {
      const y = heightAt(s, 0, 0) + UP;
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
    if (o.fade < 0.01) return;
    if (s !== this.#setting) {
      this.#setting = s;
      this.#laid = this.#stood = '';
    }
    const { high, view: V } = o;
    this.#lay(s, o.at, high);
    this.#grow(s, o.at, high, o.inks);
    const aim = Ground.aim(s, o.at, high);
    const eye: Vec = [aim[0] + V[6] * high, aim[1] + V[7] * high, aim[2] + V[8] * high];
    const { gl } = this.#chip;
    const from = (p: Vec): Vec => [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
    const over = Math.max(high * 0.02, eye[1] - aim[1]);
    const same = {
      ...{ view: V, lens: o.lens, fade: o.fade },
      near: [Math.log2(Math.max(high * 0.03, 1e-6)), Math.log2(6e5 + high * 4)],
      air: 1100 + 26 * over + Math.sqrt(over) * 260,
      page: o.page,
    };
    this.#chip.nearest(() => {
      this.#chip.use(this.#land, {
        ...same,
        off: from(this.#ref),
        field: FIELD,
        corner: CORNER,
        // from far up the ground opens out from the spot, so that the coast on the globe is not lost before its time
        spread: high < 8e4 ? 1e9 : 1.5e5 * (8e4 / high) ** 1.3,
        wooded: [s.wood, s.fields],
        mid_: [this.#ref[0], this.#ref[2], 0],
        crowns: smooth(0, 1, 1),
        warmth: s.fields ? 0.3 : 0.9,
        high,
      });
      const parts = s.rivers.flatMap((r) =>
        r.line.slice(1).map((b, i) => ({ at: [...r.line[i]!, ...b], half: r.wide / 2 })),
      );
      const where = (name: string) => gl.getUniformLocation(this.#land.p, name);
      gl.uniform4fv(where('banks'), new Float32Array(parts.flatMap((p) => p.at)));
      gl.uniform1fv(where('wides'), new Float32Array(parts.map((p) => p.half)));
      gl.uniform1i(where('many'), parts.length);
      gl.bindVertexArray(this.#mesh.vao);
      gl.drawElements(gl.TRIANGLES, this.#mesh.count, gl.UNSIGNED_INT, 0);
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
  }
}
