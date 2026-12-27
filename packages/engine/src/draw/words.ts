/** Puts the shaders together: the words of the contract, those of the engine, and what a form says. */
import type { Form, Kind, Lines, Measured, Sparks, Strokes } from '@hkp/contract';
import light from '@hkp/contract/wgsl/light.wgsl?raw';
import noise from '@hkp/contract/wgsl/noise.wgsl?raw';
import shared from '@hkp/contract/wgsl/shared.wgsl?raw';
import time from '@hkp/contract/wgsl/time.wgsl?raw';
import cells from '../../wgsl/cells.wgsl?raw';
import ground from '../../wgsl/ground.wgsl?raw';
import halo from '../../wgsl/halo.wgsl?raw';
import ink from '../../wgsl/ink.wgsl?raw';
import layers from '../../wgsl/layers.wgsl?raw';
import lines from '../../wgsl/lines.wgsl?raw';
import maps from '../../wgsl/maps.wgsl?raw';
import page from '../../wgsl/page.wgsl?raw';
import pen from '../../wgsl/pen.wgsl?raw';
import plate from '../../wgsl/plate.wgsl?raw';
import room from '../../wgsl/room.wgsl?raw';
import solid from '../../wgsl/solid.wgsl?raw';
import sparks from '../../wgsl/sparks.wgsl?raw';
import strokes from '../../wgsl/strokes.wgsl?raw';
import surface from '../../wgsl/surface.wgsl?raw';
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

/** The rows of numbers that a form brings, and a function to read each. `from` is the first binding that is free. */
export const listsOf = (form: Form, from = 0): string =>
  Object.entries(form.lists ?? {})
    .map(
      ([name, { of }], i) => `@group(2) @binding(${from + i}) var<storage, read> ${name}_list: array<${of}>;
fn ${name}(i: u32) -> ${of} { return ${name}_list[i]; }`,
    )
    .join('\n');

/** What is measured, for a form that asks for maps: each kind once, and how many numbers it has for each place. */
export interface Stream {
  readonly of: string;
  readonly bands: number;
}
export const streamsOf = ({ maps: all = {} }: Form): readonly Stream[] => {
  const out: Stream[] = [];
  const add = (of: string, bands: number): void => {
    const known = out.find((s) => s.of === of);
    if (!known) out.push({ of, bands });
    else if (known.bands !== bands) throw new Error(`Two maps of "${of}" do not have as many numbers.`);
  };
  for (const { of, usual, since } of Object.values(all)) {
    add(of, typeof usual === 'number' ? 1 : usual.length);
    if (since) add(since, 1);
  }
  if (out.length > 8) throw new Error('A form can ask for no more than eight maps.');
  return out;
};
/** The first binding for the tiles of a map. Before it come the cells, the looks and a sampler. */
export const TILES_FROM = 3;

/** The functions for each map that a form asks for. What a map says at a spot is worked out only once. */
export const mapsOf = (form: Form): string => {
  const streams = streamsOf(form);
  const tiles = streams.map(
    (_, i) => `@group(2) @binding(${TILES_FROM + i}) var tiles_${i}: texture_2d_array<i32>;`,
  );
  const date = (i: number): string => `patches[cell_].dates[${i}]`;
  const first = (i: number): string => `patches[cell_].looks + ${i * 8}u`;
  const each = ([name, { of, usual, since }]: [string, Measured]): string => {
    const i = streams.findIndex((s) => s.of === of);
    const age = streams.findIndex((s) => s.of === since);
    const all = typeof usual === 'number' ? [usual] : usual;
    // the later of the two dates says when each place went over to it
    const [ages, from] = since ? [age, `ages_of(${i}u, ${age}u)`] : [i, '-16'];
    const read = all.map(
      (u, b) =>
        `read_map(tiles_${i}, tiles_${ages}, ${first(i)}, ${from}, ${b}, ${u.toPrecision(9)}, at, ${date(i)})`,
    );
    const many = all.length > 1;
    const kind = many ? `vec${all.length}f` : 'vec3f';
    return [
      `var<private> ${name}_told: ${kind};`,
      `var<private> ${name}_spot = vec3f(-1e9);`,
      `fn ${name}_read(at: Ground) -> ${kind} {`,
      '  let spot = vec3f(at.spot, at.step);',
      `  if (any(spot != ${name}_spot)) {`,
      `    ${name}_spot = spot;`,
      `    ${name}_told = ${many ? `${kind}(${read.map((r) => `${r}.x`).join(', ')})` : read[0]};`,
      '  }',
      `  return ${name}_told;`,
      '}',
      ...(many
        ? [`fn ${name}(at: Ground) -> ${kind} { return ${name}_read(at); }`]
        : [
            `fn ${name}(at: Ground) -> f32 { return ${name}_read(at).x; }`,
            `fn ${name}_slope(at: Ground) -> vec2f { return ${name}_read(at).yz; }`,
          ]),
      ...(since
        ? [
            `fn ${name}_ago(at: Ground) -> f32 { return read_ago(tiles_${age}, ${first(age)}, at, ${date(age)}); }`,
          ]
        : []),
    ].join('\n');
  };
  return [...tiles, ...Object.entries(form.maps ?? {}).map(each)].join('\n');
};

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
    ['the engine: surface', surface],
    ['the engine: solid', solid],
  ]);

/** The shader of the ground of a globe. */
export const groundOf = (form: Form, shader: string, shade: number): Shader =>
  together([
    ['the contract', CONTRACT],
    ['the engine: room', room],
    ['its state', stateOf(form)],
    ['the engine: thing', thing],
    ['the engine: cells', cells],
    ['the engine: maps', maps],
    ['its maps', mapsOf(form)],
    ['its lists', listsOf(form, TILES_FROM + streamsOf(form).length)],
    [`the form ${form.id}`, shader],
    [
      'the engine',
      [
        says(shader, 'height') ? '' : 'fn height(at: Ground) -> f32 { return 0.0; }',
        says(shader, 'slope') ? '' : 'fn slope(at: Ground) -> vec2f { return slope_near(at); }',
        `const SHADE = ${shade};`,
      ].join('\n'),
    ],
    ['the engine: layers', layers],
    ['the engine: pen', pen],
    ['the engine: surface', surface],
    ['the engine: ground', ground],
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
  new Structs(
    shared,
    room,
    form ? stateOf(form) : 'struct State { nothing_: f32, }',
    thing,
    page,
    cells,
    maps,
  );
