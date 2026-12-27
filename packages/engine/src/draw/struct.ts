/**
 * Numbers in the order that a shader reads them. The structs are written once, in WGSL. This reads them there and works
 * out where each field lies, so the two sides can never disagree.
 */

interface Field {
  readonly at: number;
  readonly type: string;
}
export interface Struct {
  readonly name: string;
  readonly size: number;
  readonly align: number;
  readonly fields: ReadonlyMap<string, Field>;
}

/** Numbers for the fields of a struct. What is left out stays 0. */
export type Values = { readonly [name: string]: number | boolean | ArrayLike<number> | Values };

const up = (n: number, to: number): number => Math.ceil(n / to) * to;

/** Size, alignment, and how many numbers there are in a row before one is left out. */
const PLAIN: Record<string, readonly [size: number, align: number]> = {
  f32: [4, 4],
  u32: [4, 4],
  i32: [4, 4],
  vec2f: [8, 8],
  vec3f: [12, 16],
  vec4f: [16, 16],
  vec2u: [8, 8],
  vec3u: [12, 16],
  vec4u: [16, 16],
  mat4x4f: [64, 16],
  mat3x3f: [48, 16],
  mat3x4f: [48, 16],
};

export class Structs {
  private readonly known = new Map<string, Struct>();

  constructor(...wgsl: readonly string[]) {
    for (const text of wgsl) {
      const bare = text.replace(/\/\/[^\n]*/g, '');
      for (const [, name, body] of bare.matchAll(/\bstruct\s+(\w+)\s*\{([^}]*)\}/g)) {
        this.known.set(name!, this.read(name!, body!));
      }
    }
  }

  get(name: string): Struct {
    const s = this.known.get(name);
    if (!s) throw new Error(`No struct ${name}.`);
    return s;
  }

  has(name: string): boolean {
    return this.known.has(name);
  }

  private read(name: string, body: string): Struct {
    const fields = new Map<string, Field>();
    let [end, align] = [0, 4];
    for (const [, field, type] of body.matchAll(
      /(?:@[\w()@, ]+\s+)?(\w+)\s*:\s*([\w]+(?:<[\w<>, ]+>)?)\s*,?/g,
    )) {
      const [size, own] = this.sizeOf(type!);
      const at = up(end, own);
      fields.set(field!, { at, type: type! });
      end = at + size;
      align = Math.max(align, own);
    }
    return { name, size: up(end, align), align, fields };
  }

  private sizeOf(type: string): readonly [size: number, align: number] {
    const plain = PLAIN[type];
    if (plain) return plain;
    const many = /^array<\s*(\w+)\s*,\s*(\d+)\s*>$/.exec(type);
    if (many) {
      const [size, align] = this.sizeOf(many[1]!);
      return [up(size, align) * Number(many[2]), align];
    }
    // a struct that uses something a buffer cannot hold, such as a bool, has no size and is never written
    const s = this.known.get(type);
    return s ? [s.size, s.align] : [0, 4];
  }

  /** Puts numbers where the shader looks for them. `at` counts bytes. */
  write(into: DataView, at: number, name: string, values: Values): void {
    const s = this.get(name);
    for (const [key, value] of Object.entries(values)) {
      const f = s.fields.get(key);
      if (!f) throw new Error(`${name} has no field ${key}.`);
      this.put(into, at + f.at, f.type, value);
    }
  }

  private put(into: DataView, at: number, type: string, value: Values[string]): void {
    if (typeof value === 'number' || typeof value === 'boolean') {
      if (type === 'u32') into.setUint32(at, Number(value), true);
      else if (type === 'i32') into.setInt32(at, Number(value), true);
      else into.setFloat32(at, Number(value), true);
      return;
    }
    if (!('length' in value)) {
      this.write(into, at, type, value as Values);
      return;
    }
    const row = value as ArrayLike<number>;
    if (type === 'mat3x3f') {
      // each column takes the room of four numbers
      for (let i = 0; i < 9; i++) into.setFloat32(at + (i + Math.floor(i / 3)) * 4, row[i]!, true);
      return;
    }
    const whole = type.endsWith('u') || type.startsWith('array<u32');
    const step = type.startsWith('array') ? up(...this.sizeOf(/<\s*(\w+)/.exec(type)![1]!)) : 4;
    for (let i = 0; i < row.length; i++) {
      if (whole) into.setUint32(at + i * step, row[i]!, true);
      else into.setFloat32(at + i * step, row[i]!, true);
    }
  }
}
