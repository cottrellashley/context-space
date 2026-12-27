import type { Lines, Mesh } from './shapes.ts';

type Value = number | readonly number[] | Float32Array;
export type Values = Readonly<Record<string, Value | WebGLTexture>>;
export interface Program {
  readonly p: WebGLProgram;
  readonly at: Map<string, { u: WebGLUniformLocation; type: number } | undefined>;
}
export interface Held {
  readonly vao: WebGLVertexArrayObject;
  readonly buffers: readonly WebGLBuffer[];
  count: number;
}

/** The graphics chip, and nothing about what is drawn with it. */
export class Chip {
  readonly gl: WebGL2RenderingContext;
  readonly #canvas: HTMLCanvasElement;
  /** What every program is told: the colours, the lens and the time. */
  same: Values = {};
  #units = 0;
  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('No WebGL2.');
    this.gl = gl;
    this.#canvas = canvas;
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.BLEND);
    gl.depthFunc(gl.LESS);
  }
  program([vertex, fragment]: readonly [string, string]): Program {
    const { gl } = this;
    const p = gl.createProgram()!;
    for (const [type, text] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error(gl.getShaderInfoLog(s) ?? 'A shader did not compile.');
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(gl.getProgramInfoLog(p) ?? 'A shader did not link.');
    const at: Program['at'] = new Map();
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(p, i)!;
      at.set(a.name, { u: gl.getUniformLocation(p, a.name)!, type: a.type });
    }
    return { p, at };
  }
  /** Tells the program that is in use something more, or something else. */
  tell(p: Program, values: Values): void {
    this.#set(p, values);
  }
  use(p: Program, values: Values): void {
    this.gl.useProgram(p.p);
    this.#units = 0;
    this.#set(p, this.same);
    this.#set(p, values);
  }
  #set(p: Program, values: Values): void {
    const { gl } = this;
    for (const name in values) {
      const at = p.at.get(name);
      if (!at) continue;
      const v = values[name]!;
      const { u, type } = at;
      if (type === gl.SAMPLER_2D) {
        gl.activeTexture(gl.TEXTURE0 + this.#units);
        gl.bindTexture(gl.TEXTURE_2D, v as WebGLTexture);
        gl.uniform1i(u, this.#units++);
      } else if (type === gl.INT) gl.uniform1i(u, v as number);
      else if (type === gl.FLOAT) gl.uniform1f(u, v as number);
      else if (type === gl.FLOAT_VEC2) gl.uniform2fv(u, v as Float32Array);
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(u, v as Float32Array);
      else if (type === gl.FLOAT_VEC4) gl.uniform4fv(u, v as Float32Array);
      else if (type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(u, true, v as Float32Array);
    }
  }
  #layout(parts: readonly number[], each: boolean): Held {
    const { gl } = this;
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
    return { vao, buffers: [buffer], count: 0 };
  }
  mesh(m: Mesh): Held {
    const { gl } = this;
    const h = this.#layout([3, 3], false);
    gl.bufferData(gl.ARRAY_BUFFER, m.points, gl.STATIC_DRAW);
    const order = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.order, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao: h.vao, buffers: [...h.buffers, order], count: m.order.length };
  }
  lines(l: Lines): Held {
    const h = this.#layout([3, 3, 3], true);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, l.ends, this.gl.STATIC_DRAW);
    h.count = l.ends.length / 9;
    return h;
  }
  grains(): Held {
    return this.#layout([3, 3, 4], true);
  }
  fill(h: Held, data: Float32Array, count: number, often: boolean): void {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, h.buffers[0]!);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * 10), often ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    h.count = count;
  }
  drop(h: Held): void {
    this.gl.deleteVertexArray(h.vao);
    for (const b of h.buffers) this.gl.deleteBuffer(b);
  }
  texture(wide: number, tall: number, data: Float32Array | Uint8Array, old?: WebGLTexture): WebGLTexture {
    const { gl } = this;
    const t = old ?? gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, t);
    const float = data instanceof Float32Array;
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      float ? gl.RGBA32F : gl.RGBA8,
      wide,
      tall,
      0,
      gl.RGBA,
      float ? gl.FLOAT : gl.UNSIGNED_BYTE,
      data,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return t;
  }
  /** A picture that goes smoothly from one point to the next, goes on round the Earth, and can be looked at from afar. */
  picture(wide: number, tall: number, data: Uint8Array): WebGLTexture {
    const { gl } = this;
    const t = this.texture(wide, tall, data);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  /** One number for each point, to be read point by point. */
  map(wide: number, tall: number, data: Float32Array): WebGLTexture {
    const { gl } = this;
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, wide, tall, 0, gl.RED, gl.FLOAT, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return t;
  }
  begin(w: number, h: number, dpr: number): void {
    const { gl } = this;
    const [W, H] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (this.#canvas.width !== W || this.#canvas.height !== H)
      [this.#canvas.width, this.#canvas.height] = [W, H];
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  sheet(p: Program, values: Values): void {
    this.use(p, values);
    this.gl.bindVertexArray(null);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }
  square(p: Program, values: Values): void {
    this.use(p, values);
    this.gl.bindVertexArray(null);
    this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4);
  }
  /** All of a mesh, or only some parts of it. */
  triangles(h: Held, parts: readonly (readonly [first: number, count: number])[] = [[0, h.count]]): void {
    const { gl } = this;
    gl.bindVertexArray(h.vao);
    for (const [first, count] of parts) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, first * 4);
  }
  /** All of them, or only the first ones. */
  each(h: Held, count = h.count): void {
    if (count < 1) return;
    this.gl.bindVertexArray(h.vao);
    this.gl.drawArraysInstanced(this.gl.TRIANGLE_STRIP, 0, 4, Math.min(count, h.count));
  }
  /** While this runs, the nearest wins, and nearness starts afresh. */
  nearest(run: () => void): void {
    const { gl } = this;
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    run();
    gl.disable(gl.DEPTH_TEST);
  }
  /** While this runs, everything is painted and leaves its own nearness behind, over that of what was there. */
  marking(run: () => void): void {
    const { gl } = this;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.ALWAYS);
    run();
    gl.depthFunc(gl.LESS);
    gl.disable(gl.DEPTH_TEST);
  }
  /** While this runs, only those spots are painted where something as near or nearer has been left behind. */
  over(run: () => void, leave = true): void {
    const { gl } = this;
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.GEQUAL);
    gl.depthMask(leave);
    run();
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);
    gl.disable(gl.DEPTH_TEST);
  }
}
