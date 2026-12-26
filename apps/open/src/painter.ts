import type { Mat, Vec } from '@hkp/solid';
import { SIDE } from './grain.ts';
import { GRID } from './lava.ts';
import * as S from './shaders.ts';
import { corners, EACH, POINTS } from './tiles.ts';

type Value = number | readonly number[] | Float32Array | Float64Array;
export type Values = Readonly<Record<string, Value>>;
interface Program {
  readonly p: WebGLProgram;
  readonly at: Map<string, WebGLUniformLocation | null>;
}
interface Held {
  readonly vao: WebGLVertexArrayObject;
  readonly buffer: WebGLBuffer;
  used: number;
}
/** Two ends, and then how wide it is, how dark, its heat (less than nothing is ink), and how far its tail fades. */
export const STROKE = 10;

/** Sends the world to the graphics chip. It decides nothing about what is there. */
export class Painter {
  readonly #gl: WebGL2RenderingContext;
  readonly #canvas: HTMLCanvasElement;
  readonly #tiles = new Map<string, Held>();
  #sky!: Program;
  #land!: Program;
  #ball!: Program;
  #stroke!: Program;
  #order!: WebGLBuffer;
  #count = 0;
  #strokes!: Held;
  #rock!: WebGLTexture;
  #skin!: WebGLTexture;
  #map!: WebGLTexture;
  #mapped = Number.NaN;
  #frame = 0;
  colours: Values = {};
  same: Values = {};
  onlost: (() => void) | undefined;
  drawn = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('No WebGL2.');
    this.#gl = gl;
    this.#start();
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      this.#tiles.clear();
      this.#mapped = Number.NaN;
      this.#start();
      this.onlost?.();
    });
  }

  #start(): void {
    const gl = this.#gl;
    this.#sky = this.#program(S.SHEET_V, S.SKY_F);
    this.#land = this.#program(S.LAND_V, S.LAND_F);
    this.#ball = this.#program(S.BALL_V, S.BALL_F);
    this.#stroke = this.#program(S.STROKE_V, S.STROKE_F);
    const order = corners();
    this.#count = order.length;
    this.#order = gl.createBuffer()!;
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.#order);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
    this.#strokes = this.#layout([3, 3, 4], true);
    this.#rock = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_3D, this.#rock);
    gl.texImage3D(
      gl.TEXTURE_3D,
      0,
      gl.RGBA8,
      1,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([90, 128, 128, 128]),
    );
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const flat = (w: number, h: number): WebGLTexture => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(w * h * 4));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.#skin = flat(GRID, GRID);
    this.#map = flat(1, 1);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LEQUAL);
  }

  #program(vertex: string, fragment: string): Program {
    const gl = this.#gl;
    const p = gl.createProgram()!;
    for (const [type, text] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error(gl.getShaderInfoLog(s) ?? 'A shader did not compile.');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(gl.getProgramInfoLog(p) ?? 'A shader did not link.');
    return { p, at: new Map() };
  }

  #set(program: Program, values: Values): void {
    const gl = this.#gl;
    for (const name in values) {
      let u = program.at.get(name);
      if (u === undefined) {
        u = gl.getUniformLocation(program.p, name);
        program.at.set(name, u);
      }
      if (!u) continue;
      const v = values[name]!;
      if (typeof v === 'number') gl.uniform1f(u, v);
      else if (name === 'co') gl.uniform3fv(u, v as Float32Array);
      else if (name === 'ring') gl.uniform4fv(u, v as Float32Array);
      else if (v.length === 9) gl.uniformMatrix3fv(u, true, v as Float32Array);
      else if (v.length === 2) gl.uniform2fv(u, v as Float32Array);
      else if (v.length === 3) gl.uniform3fv(u, v as Float32Array);
      else gl.uniform4fv(u, v as Float32Array);
    }
  }

  #layout(parts: readonly number[], each: boolean): Held {
    const gl = this.#gl;
    const [vao, buffer] = [gl.createVertexArray()!, gl.createBuffer()!];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const stride = parts.reduce((a, b) => a + b, 0) * 4;
    let from = 0;
    parts.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, from);
      if (each) gl.vertexAttribDivisor(i, 1);
      from += n * 4;
    });
    return { vao, buffer, used: 0 };
  }

  #use(p: Program, values: Values): void {
    const gl = this.#gl;
    gl.useProgram(p.p);
    this.#set(p, this.colours);
    this.#set(p, this.same);
    this.#set(p, values);
    const put = (name: string, unit: number, target: number, t: WebGLTexture): void => {
      if (!p.at.has(name)) p.at.set(name, gl.getUniformLocation(p.p, name));
      const u = p.at.get(name);
      if (!u) return;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(target, t);
      gl.uniform1i(u, unit);
    };
    put('rock', 0, gl.TEXTURE_3D, this.#rock);
    put('map', 1, gl.TEXTURE_2D, this.#map);
    put('skin', 2, gl.TEXTURE_2D, this.#skin);
    gl.activeTexture(gl.TEXTURE3);
  }

  rock(data: Uint8Array): void {
    const gl = this.#gl;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_3D, this.#rock);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, SIDE, SIDE, SIDE, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_3D);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  skin(data: Uint8Array): void {
    const gl = this.#gl;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.#skin);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GRID, GRID, gl.RGBA, gl.UNSIGNED_BYTE, data);
  }
  map(m: { version: number; image: TexImageSource } | undefined): void {
    if (!m || m.version === this.#mapped) return;
    const gl = this.#gl;
    this.#mapped = m.version;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.#map);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m.image);
  }

  has(key: string): boolean {
    const t = this.#tiles.get(key);
    if (t) t.used = this.#frame;
    return !!t;
  }
  tile(key: string, data: Float32Array): void {
    const gl = this.#gl;
    const t = this.#layout([3, 3, 3, 3, 4], false);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.#order);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, POINTS * EACH), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    t.used = this.#frame;
    this.#tiles.set(key, t);
  }
  get held(): number {
    return this.#tiles.size;
  }
  /** Lets go of the ground that has gone unseen for the longest. */
  tidy(most: number): void {
    if (this.#tiles.size <= most) return;
    const old = [...this.#tiles]
      .filter(([, t]) => t.used < this.#frame - 60)
      .sort((a, b) => a[1].used - b[1].used);
    for (const [key, t] of old.slice(0, this.#tiles.size - most)) {
      this.#gl.deleteBuffer(t.buffer);
      this.#gl.deleteVertexArray(t.vao);
      this.#tiles.delete(key);
    }
  }

  begin(w: number, h: number, dpr: number): void {
    const gl = this.#gl;
    const [W, H] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (this.#canvas.width !== W || this.#canvas.height !== H)
      [this.#canvas.width, this.#canvas.height] = [W, H];
    this.#frame++;
    this.drawn = 0;
    gl.viewport(0, 0, W, H);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
  }
  sky(values: Values): void {
    this.#use(this.#sky, values);
    this.#gl.bindVertexArray(null);
    this.#gl.drawArrays(this.#gl.TRIANGLES, 0, 3);
  }
  /** A round thing far away: a star, a planet or the Moon. `at` is its middle and its size on the page, in pixels. */
  ball(at: Vec, kind: 0 | 1 | 2 | 3, light: Vec, turn: Mat, wash: Vec, more: Values): void {
    if (at[2] < 0.3) return;
    const gl = this.#gl;
    gl.disable(gl.DEPTH_TEST);
    this.#use(this.#ball, { at, light, turn, wash, ...more });
    gl.uniform1i(gl.getUniformLocation(this.#ball.p, 'kind'), kind);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  strokes(data: Float32Array, count: number, solid: boolean): void {
    if (!count) return;
    const gl = this.#gl;
    if (solid) gl.enable(gl.DEPTH_TEST);
    else gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    this.#use(this.#stroke, solid ? {} : { near: [0, 0] });
    gl.bindVertexArray(this.#strokes.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.#strokes.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * STROKE), gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }
  land(values: Values, tiles: readonly (readonly [key: string, own: Values])[]): void {
    const gl = this.#gl;
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    this.#use(this.#land, values);
    for (const [key, own] of tiles) {
      const t = this.#tiles.get(key);
      if (!t) continue;
      t.used = this.#frame;
      this.#set(this.#land, own);
      gl.bindVertexArray(t.vao);
      gl.drawElements(gl.TRIANGLES, this.#count, gl.UNSIGNED_SHORT, 0);
      this.drawn++;
    }
    gl.enable(gl.BLEND);
    gl.depthMask(false);
  }
}
