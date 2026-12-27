/** Puts the shaders together: the words of the contract, those of the engine, and what a form says. */
import type { Form, Kind } from '@hkp/contract';
import light from '@hkp/contract/wgsl/light.wgsl?raw';
import noise from '@hkp/contract/wgsl/noise.wgsl?raw';
import shared from '@hkp/contract/wgsl/shared.wgsl?raw';
import time from '@hkp/contract/wgsl/time.wgsl?raw';
import ink from '../../wgsl/ink.wgsl?raw';
import layers from '../../wgsl/layers.wgsl?raw';
import pen from '../../wgsl/pen.wgsl?raw';
import room from '../../wgsl/room.wgsl?raw';
import solid from '../../wgsl/solid.wgsl?raw';
import thing from '../../wgsl/thing.wgsl?raw';
import { Structs } from './struct.ts';

const CONTRACT = [shared, light, noise, time].join('\n');

/** A shader, and where each part of it starts, so that a fault can be told in the lines of the file it is in. */
export interface Shader {
  readonly code: string;
  readonly parts: readonly { readonly name: string; readonly from: number }[];
}

const together = (parts: readonly (readonly [name: string, text: string])[]): Shader => {
  let line = 1;
  const out: { name: string; from: number }[] = [];
  for (const [name, text] of parts) {
    out.push({ name, from: line });
    line += text.split('\n').length;
  }
  return { code: parts.map(([, text]) => text).join('\n'), parts: out };
};

/** What a compiler says of a shader, in the lines of the files that it was put together from. */
export const faultsOf = (shader: Shader, said: GPUCompilationInfo): string[] =>
  said.messages
    .filter((m) => m.type === 'error')
    .map((m) => {
      const part = shader.parts.findLast((p) => p.from <= m.lineNum) ?? shader.parts[0]!;
      const line = shader.code.split('\n')[m.lineNum - 1]?.trim() ?? '';
      return `${part.name}, line ${m.lineNum - part.from + 1}: ${m.message}\n    ${line}`;
    });

/** What the shaders of a form read as `state`. */
export const stateOf = (form: Form): string => {
  const named: Readonly<{ [name: string]: Kind }> =
    form.gives ?? Object.fromEntries(Object.keys(form.asks ?? {}).map((k) => [k, 'f32' as const]));
  const fields = Object.entries(named).map(([k, kind]) => `  ${k}: ${kind},`);
  // a struct has to have something in it
  return `struct State {\n${fields.length ? fields.join('\n') : '  nothing_: f32,'}\n}`;
};

/** The rows of numbers that a form brings, and a function to read each. */
export const listsOf = (form: Form): string =>
  Object.entries(form.lists ?? {})
    .map(
      ([name, { of }], i) => `@group(2) @binding(${i}) var<storage, read> ${name}_list: array<${of}>;
fn ${name}(i: u32) -> ${of} { return ${name}_list[i]; }`,
    )
    .join('\n');

const says = (text: string, name: string): boolean => new RegExp(`\\bfn\\s+${name}\\s*\\(`).test(text);

/** The shader of a solid part, for the picture and for its shade. */
export const solidOf = (
  form: Form,
  shader: string,
  more: { readonly cut: boolean; readonly shade: number },
): Shader =>
  together([
    ['the contract', CONTRACT],
    ['the engine', room],
    ['its state', stateOf(form)],
    ['the engine', thing],
    ['its lists', listsOf(form)],
    [`the form ${form.id}`, shader],
    [
      'the engine',
      [
        says(shader, 'place') ? '' : 'fn place(v: Vertex) -> vec3f { return v.at; }',
        says(shader, 'faces') ? '' : 'fn faces(v: Vertex) -> vec3f { return v.normal; }',
        `const CUT = ${more.cut};`,
        `const SHADE = ${more.shade};`,
      ].join('\n'),
    ],
    ['the engine', layers],
    ['the engine', pen],
    ['the engine', solid],
  ]);

export const inkShader = (): Shader =>
  together([
    ['the contract', CONTRACT],
    ['the engine', room],
    ['the engine', layers],
    ['the engine', 'const APART = 5.0;'],
    ['the engine', ink],
  ]);

/** The structs that the engine writes. `State` belongs to a form, and so does what holds it. */
export const structsOf = (form?: Form): Structs =>
  new Structs(shared, room, form ? stateOf(form) : 'struct State { nothing_: f32, }', thing);
