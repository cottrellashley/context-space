import { describe, expect, it } from 'vitest';
import { ask, chip } from '../../../tools/chip/chip.ts';
import { Structs } from '../src/draw/struct.ts';

const { draws } = await chip();

const wgsl = `
struct Small { a: vec3f, b: f32, c: vec2f }   // a comment: with, commas
struct Large {
  one: f32,
  two: vec3f,
  /// Words before a field.
  three: Small,
  four: u32,
  five: mat4x4f,
  six: array<vec4f, 3>,
  seven: mat3x3f,
  eight: f32,
}`;

describe('structs', () => {
  it('lie where WGSL puts them', () => {
    const s = new Structs(wgsl);
    const at = (name: string) => [...s.get(name).fields].map(([k, f]) => [k, f.at]);
    expect(at('Small')).toEqual([
      ['a', 0],
      ['b', 12],
      ['c', 16],
    ]);
    expect(at('Large')).toEqual([
      ['one', 0],
      ['two', 16],
      ['three', 32],
      ['four', 64],
      ['five', 80],
      ['six', 144],
      ['seven', 192],
      ['eight', 240],
    ]);
    expect(s.get('Large').size).toBe(256);
  });

  it.skipIf(!draws)('are read by a shader as they were written', async () => {
    const s = new Structs(wgsl);
    const bytes = new DataView(new ArrayBuffer(s.get('Large').size));
    const row = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i);
    s.write(bytes, 0, 'Large', {
      one: 1,
      two: row(2, 3),
      three: { a: row(5, 3), b: 8, c: row(9, 2) },
      four: 11,
      five: row(12, 16),
      seven: row(40, 9),
      eight: 49,
    });
    const words = Array.from(new Uint32Array(bytes.buffer), (w) => `${w}u`);
    const got = await ask(
      `${wgsl}
      const WORDS = array<u32, ${words.length}>(${words.join(', ')});
      fn f(i: u32) -> f32 { return bitcast<f32>(WORDS[i]); }
      fn read() -> Large {
        var o: Large;
        o.one = f(0u); o.two = vec3f(f(4u), f(5u), f(6u));
        o.three.a = vec3f(f(8u), f(9u), f(10u)); o.three.b = f(11u); o.three.c = vec2f(f(12u), f(13u));
        o.four = WORDS[16u];
        o.five[3] = vec4f(f(32u), f(33u), f(34u), f(35u));
        o.seven[2] = vec3f(f(56u), f(57u), f(58u)); o.eight = f(60u);
        return o;
      }
      fn answer(i: u32) -> vec4f {
        let o = read();
        if (i == 0u) { return vec4f(o.one, o.two); }
        if (i == 1u) { return vec4f(o.three.a, o.three.b); }
        if (i == 2u) { return vec4f(o.three.c, f32(o.four), o.five[3].w); }
        return vec4f(o.seven[2], o.eight);
      }`,
      4,
    );
    expect([...got]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 27, 46, 47, 48, 49]);
  });
});
