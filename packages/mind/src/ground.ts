import { FLOOR, LAND, SHEET, SKIN } from './shaders.ts';

export interface Eye {
  readonly x: number;
  readonly y: number;
  /** How much of the land is seen across the middle of the picture. */
  readonly across: number;
}
export interface Hill {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly high: number;
  readonly tint: readonly [number, number, number];
}
export interface Paint {
  readonly paper: readonly [number, number, number];
  readonly ink: readonly [number, number, number];
  readonly sea: readonly [number, number, number];
}
const MOST = 220;
const ROWS = 360;
const COLS = 360;
/** The tilt of the view on a wide page. A tall page looks further down, so that the land fills it. */
const PITCH = 0.74;
const FOCAL = 2.1;

/** How high the ground is at a point, as the shader has it but without its roughness. Below nought is the sea. */
export function levelAt(hills: readonly Hill[], x: number, y: number): number {
  let broad = 0;
  let sum = 0;
  for (const h of hills) {
    const q = ((x - h.x) ** 2 + (y - h.y) ** 2) / h.r ** 2;
    if (q > 9) continue;
    broad += h.high * Math.exp(-q * 1.1);
    sum += h.high * Math.exp(-Math.sqrt(q * 9 + 0.02) * 1.7) * 0.85;
  }
  return 0.62 * (1 - Math.exp(-broad * 1.15)) + sum - 0.17;
}

/** Draws the land, and says where a point of it is on the page. */
export class Ground {
  readonly #gl: WebGL2RenderingContext;
  readonly #floor: WebGLProgram;
  readonly #land: WebGLProgram;
  readonly #maps: WebGLTexture[];
  readonly #frame: WebGLFramebuffer;
  readonly #hills: WebGLTexture;
  readonly #sheet: WebGLVertexArrayObject;
  readonly #none: WebGLVertexArrayObject;
  readonly #size = 1024;
  #width = 1;
  #height = 1;
  #pitch = PITCH;

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) throw new Error('This browser cannot draw the land.');
    this.#gl = gl;
    const fine = gl.getExtension('EXT_color_buffer_float') && gl.getExtension('OES_texture_float_linear');
    gl.getExtension('EXT_color_buffer_half_float');
    this.#floor = this.#program(SHEET, FLOOR);
    this.#land = this.#program(LAND, SKIN);
    this.#frame = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.#frame);
    this.#maps = [0, 1].map((i) => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, fine ? gl.RGBA32F : gl.RGBA16F, this.#size, this.#size);
      for (const [k, v] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ] as const)
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
      return t;
    });
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    this.#hills = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.#hills);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, MOST, 2);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.#none = gl.createVertexArray()!;
    this.#sheet = gl.createVertexArray()!;
    gl.bindVertexArray(this.#sheet);
    const order = new Uint32Array(ROWS * COLS * 6);
    let n = 0;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const a = r * (COLS + 1) + c;
        order.set([a, a + 1, a + COLS + 1, a + 1, a + COLS + 2, a + COLS + 1], n);
        n += 6;
      }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }

  resize(width: number, height: number, sharp: number): void {
    this.#width = Math.max(1, width);
    this.#height = Math.max(1, height);
    this.#pitch = PITCH + 0.42 * Math.min(1, Math.max(0, this.#height / this.#width - 0.8) / 0.7);
    this.canvas.width = Math.round(this.#width * sharp);
    this.canvas.height = Math.round(this.#height * sharp);
  }

  /** How tall the hills are drawn. They are lower from close by, so that they never fill the picture. */
  tall(eye: Eye): number {
    return 0.27 * Math.min(1, (eye.across / 1.1) ** 0.75);
  }

  /** Where a point of the land is on the page, and how far off, where 1 is the middle. */
  put(eye: Eye, x: number, y: number, z: number): [x: number, y: number, far: number] {
    const dx = (x - eye.x) / eye.across;
    const dy = (eye.y - y) / eye.across;
    const dz = z / eye.across;
    const far = FOCAL + dy * Math.cos(this.#pitch) - dz * Math.sin(this.#pitch);
    const up = dy * Math.sin(this.#pitch) + dz * Math.cos(this.#pitch);
    const k = (FOCAL * this.#width) / Math.max(0.05, far);
    return [this.#width / 2 + dx * k, this.#height * 0.54 - up * k, far / FOCAL];
  }

  /** The point of the flat ground under a point of the page. */
  under(eye: Eye, px: number, py: number): [x: number, y: number] {
    const u = (px - this.#width / 2) / (FOCAL * this.#width);
    const v = (this.#height * 0.54 - py) / (FOCAL * this.#width);
    const dy = Math.min(3, (v * FOCAL) / Math.max(0.12, Math.sin(this.#pitch) - v * Math.cos(this.#pitch)));
    const far = FOCAL + dy * Math.cos(this.#pitch);
    return [eye.x + u * far * eye.across, eye.y - dy * eye.across];
  }

  draw(eye: Eye, hills: readonly Hill[], paint: Paint, dark: boolean): void {
    const gl = this.#gl;
    const rows = new Float32Array(MOST * 8);
    const used = hills.slice(0, MOST);
    used.forEach((h, i) => {
      rows.set([h.x, h.y, h.r, h.high], i * 4);
      rows.set([...h.tint, 1], (MOST + i) * 4);
    });
    gl.bindTexture(gl.TEXTURE_2D, this.#hills);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MOST, 2, gl.RGBA, gl.FLOAT, rows);

    const set = (p: WebGLProgram) => {
      gl.useProgram(p);
      const u = (name: string) => gl.getUniformLocation(p, name);
      gl.uniform3f(u('eye'), eye.x, eye.y, eye.across);
      gl.uniform2f(u('page'), this.#width, this.#height);
      gl.uniform1f(u('tall'), this.tall(eye));
      gl.uniform2f(u('pitch'), Math.sin(this.#pitch), Math.cos(this.#pitch));
      gl.uniform1f(u('focal'), FOCAL);
      gl.uniform1i(u('count'), used.length);
      gl.uniform3fv(u('paper'), paint.paper);
      gl.uniform3fv(u('ink'), paint.ink);
      gl.uniform3fv(u('sea'), paint.sea);
      gl.uniform1f(u('dark'), dark ? 1 : 0);
      gl.uniform2i(u('grid'), COLS, ROWS);
      return u;
    };
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.#frame);
    gl.viewport(0, 0, this.#size, this.#size);
    let u = set(this.#floor);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.#hills);
    gl.uniform1i(u('hills'), 0);
    gl.bindVertexArray(this.#none);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(...paint.paper, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    u = set(this.#land);
    this.#maps.forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });
    gl.uniform1i(u('ground'), 0);
    gl.uniform1i(u('tints'), 1);
    gl.bindVertexArray(this.#sheet);
    gl.drawElements(gl.TRIANGLES, ROWS * COLS * 6, gl.UNSIGNED_INT, 0);
    gl.activeTexture(gl.TEXTURE0);
  }

  #program(vertex: string, fragment: string): WebGLProgram {
    const gl = this.#gl;
    const p = gl.createProgram()!;
    for (const [kind, text] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'program');
    return p;
  }
}
