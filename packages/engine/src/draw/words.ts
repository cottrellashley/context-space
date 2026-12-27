/** Puts the shaders together: the words of the contract, those of the engine, and what a form says. */
import type { Form, Kind, Lines, Sparks, Strokes } from '@hkp/contract';
import light from '@hkp/contract/wgsl/light.wgsl?raw';
import noise from '@hkp/contract/wgsl/noise.wgsl?raw';
import shared from '@hkp/contract/wgsl/shared.wgsl?raw';
import time from '@hkp/contract/wgsl/time.wgsl?raw';
import halo from '../../wgsl/halo.wgsl?raw';
import ink from '../../wgsl/ink.wgsl?raw';
import layers from '../../wgsl/layers.wgsl?raw';
import lines from '../../wgsl/lines.wgsl?raw';
import page from '../../wgsl/page.wgsl?raw';
import pen from '../../wgsl/pen.wgsl?raw';
import plate from '../../wgsl/plate.wgsl?raw';
import room from '../../wgsl/room.wgsl?raw';
import solid from '../../wgsl/solid.wgsl?raw';
import sparks from '../../wgsl/sparks.wgsl?raw';
import strokes from '../../wgsl/strokes.wgsl?raw';
import thing from '../../wgsl/thing.wgsl?raw';
import tone from '../../wgsl/tone.wgsl?raw';
import { Structs } from './struct.ts';

/** How far apart lines are, in 900ths of the height of the picture. */
const APART = 'const APART = 5.0;';
const CONTRACT = [shared, light, noise, time, APART].join('\n');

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
    ['the engine: room', room],
    ['its state', stateOf(form)],
    ['the engine: thing', thing],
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
    ['the engine: layers', layers],
    ['the engine: pen', pen],
    ['the engine: solid', solid],
  ]);

/** What is drawn over the page, line by line and dot by dot. */
export type Over = Strokes | Lines | Sparks;
const PENS = { strokes, lines, sparks } as const;

/** The shader of a part that is drawn with a pen. `pieces` is into how many straight pieces each line is cut. */
export const overOf = (form: Form, part: Over, pieces: number): Shader =>
  together([
    ['the contract', CONTRACT],
    ['the engine: room', room],
    ['its state', stateOf(form)],
    ['the engine: thing', thing],
    ['its lists', listsOf(form)],
    [`the form ${form.id}`, part.shader],
    ['the engine: tone', tone],
    ['the engine', `const PIECES = ${pieces}u;`],
    [`the engine: ${part.draw}`, PENS[part.draw]],
  ]);

export const haloShader = (): Shader =>
  together([
    ['the contract', CONTRACT],
    ['the engine: room', room],
    ['the engine: halo', halo],
  ]);

export const inkShader = (): Shader =>
  together([
    ['the contract', CONTRACT],
    ['the engine: room', room],
    ['the engine: layers', layers],
    ['the engine: pen', pen],
    ['the engine: ink', ink],
  ]);

/** Numbers that never change while a shader is in use. */
export type Fixed = Readonly<{ [name: string]: number }>;
const fixed = (all: Fixed, whole: readonly string[]): string =>
  Object.entries(all)
    .map(([name, v]) => `const ${name} = ${whole.includes(name) ? Math.round(v) : v.toPrecision(12)};`)
    .join('\n');

/** The shaders that make a plate, and those that lay the page down from plates. */
export const plateShader = (all: Fixed): Shader => ofPage(all, 'plate', plate);
export const pageShader = (all: Fixed): Shader => ofPage(all, 'page', page);
const ofPage = (all: Fixed, name: string, text: string): Shader =>
  together([
    ['the contract', CONTRACT],
    ['the engine: room', room],
    ['the engine: layers', layers],
    ['the engine: pen', pen],
    ['its size', fixed(all, ['RIM', 'SPARE', 'RULED'])],
    [`the engine: ${name}`, text],
  ]);

/** The structs that the engine writes. `State` belongs to a form, and so does what holds it. */
export const structsOf = (form?: Form): Structs =>
  new Structs(shared, room, form ? stateOf(form) : 'struct State { nothing_: f32, }', thing, page);
