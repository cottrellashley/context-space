/** Puts the shaders together: the words of the contract, those of the engine, and what a form says. */
import type { Form, Kind, Lines, Measured, Picture, Sparks, Step, Strokes, Volume } from '@hkp/contract';
import light from '@hkp/contract/wgsl/light.wgsl?raw';
import noise from '@hkp/contract/wgsl/noise.wgsl?raw';
import shared from '@hkp/contract/wgsl/shared.wgsl?raw';
import time from '@hkp/contract/wgsl/time.wgsl?raw';
import behind from '../../wgsl/behind.wgsl?raw';
import cells from '../../wgsl/cells.wgsl?raw';
import gas from '../../wgsl/gas.wgsl?raw';
import ground from '../../wgsl/ground.wgsl?raw';
import halo from '../../wgsl/halo.wgsl?raw';
import ink from '../../wgsl/ink.wgsl?raw';
import layers from '../../wgsl/layers.wgsl?raw';
import lines from '../../wgsl/lines.wgsl?raw';
import lit from '../../wgsl/lit.wgsl?raw';
import maps from '../../wgsl/maps.wgsl?raw';
import mingle from '../../wgsl/mingle.wgsl?raw';
import page from '../../wgsl/page.wgsl?raw';
import pen from '../../wgsl/pen.wgsl?raw';
import plate from '../../wgsl/plate.wgsl?raw';
import room from '../../wgsl/room.wgsl?raw';
import sheet from '../../wgsl/sheet.wgsl?raw';
import sheetDraw from '../../wgsl/sheet-draw.wgsl?raw';
import sheetGrow from '../../wgsl/sheet-grow.wgsl?raw';
import sheetNext from '../../wgsl/sheet-next.wgsl?raw';
import sheetPick from '../../wgsl/sheet-pick.wgsl?raw';
import sight from '../../wgsl/sight.wgsl?raw';
import solid from '../../wgsl/solid.wgsl?raw';
import sparks from '../../wgsl/sparks.wgsl?raw';
import strokes from '../../wgsl/strokes.wgsl?raw';
import surface from '../../wgsl/surface.wgsl?raw';
import thing from '../../wgsl/thing.wgsl?raw';
import tone from '../../wgsl/tone.wgsl?raw';
import wash from '../../wgsl/wash.wgsl?raw';
import { Structs } from './struct.ts';

/** How far apart lines are, in 900ths of the height of the picture. */
const APART = 'const APART = 5.0;';
const CONTRACT = [shared, light, noise, time, APART].join('\n');

/** A shader, and where each part of it starts, so that a fault can be told in the lines of the file it is in. */
export interface Shader {
  readonly code: string;
  readonly parts: readonly { readonly name: string; readonly from: number }[];
}

/** What a text declares for all of a shader to see. */
const declared = (text: string): string[] =>
  [
    ...text.matchAll(
      /^(?:@\w+(?:\([^)]*\))?\s*)*(?:fn|const|override|struct|alias|var(?:<[^>]*>)?)\s+(\w+)/gm,
    ),
  ].map((m) => m[1]!);

/**
 * Puts a shader together. A form may give its own things any name it likes: where the engine has a name of its own that is the
 * same, that of the form is changed on the way.
 */
const together = (all: readonly (readonly [name: string, text: string])[]): Shader => {
  const engines = (name: string) => name.startsWith('the ') && !name.startsWith('the form');
  const taken = new Set(all.filter(([n]) => engines(n)).flatMap(([, text]) => declared(text)));
  const twice = all
    .filter(([n]) => !engines(n))
    .flatMap(([, text]) => declared(text))
    .filter((n) => taken.has(n));
  const both = new RegExp(`\\b(${twice.join('|')})\\b`, 'g');
  const parts = all.map(
    ([n, text]) => [n, twice.length && !engines(n) ? text.replace(both, '$1_own') : text] as const,
  );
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

/** How a picture is bound and read, by its shape. */
export const SHAPES = {
  flat: { view: '2d', type: 'texture_2d', at: 'uv: vec2f', by: 'uv' },
  solid: { view: '3d', type: 'texture_3d', at: 'p: vec3f', by: 'p' },
  cube: { view: 'cube', type: 'texture_cube', at: 'toward: vec3f', by: 'toward' },
  stack: { view: '2d-array', type: 'texture_2d_array', at: 'uv: vec2f, layer: u32', by: 'uv, layer' },
} as const;
export const shapeOf = (p: Picture): keyof typeof SHAPES => p.shape ?? 'flat';

/**
 * The pictures that a form brings, and a function to read each. They are bound after its lists. While a picture is being
 * filled, only what the round before has left of it can be read, as `<name>_last`.
 */
export const picturesOf = (form: Form, filling?: string): string =>
  Object.entries(form.pictures ?? {})
    .map(([own, p], i) => {
      const { type, at, by } = SHAPES[shapeOf(p)];
      const name = own === filling ? `${own}_last` : own;
      const binding = Object.keys(form.lists ?? {}).length + i;
      const edge = p.edge === 'repeat' ? 'round_' : 'smooth_';
      return `@group(2) @binding(${binding}) var ${name}_map: ${type}<f32>;
fn ${name}(${at}) -> vec4f { return textureSampleLevel(${name}_map, ${edge}, ${by}, 0.0); }`;
    })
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

/** What the shader of any part finds in front of it that is not solid: the contract, the room, the thing, and what the form brings. */
const front = (form: Form, filling?: string) =>
  [
    ['the contract', CONTRACT],
    ['the engine: room', room],
    ['its state', stateOf(form)],
    ['the engine: thing', thing],
    ['the engine: lit', lit],
    ['its lists', listsOf(form)],
    ['its pictures', picturesOf(form, filling)],
  ] as const;
/** The gas in the picture, for what is drawn over the page. */
const GAS = `@group(3) @binding(0) var gas_light: texture_2d<f32>;
@group(3) @binding(1) var gas_marks: texture_2d<f32>;`;
const SEEN = [
  ['the engine: tone', tone],
  ['the engine: sight', sight],
  ['the engine', GAS],
  ['the engine: behind', behind],
] as const;

/** The shader of a part that is drawn with a pen. `pieces` is into how many straight pieces each line is cut. */
export const overOf = (form: Form, part: Over, pieces: number): Shader =>
  together([
    ...front(form),
    [`the form ${form.id}`, part.shader],
    ...SEEN,
    ['the engine', `const PIECES = ${pieces}u;`],
    [`the engine: ${part.draw}`, PENS[part.draw]],
  ]);

/** The shaders of strokes on a sheet: what counts the tiles, what opens them, what chooses the strokes, and what draws them. */
export const sheetOf = (form: Form, part: Strokes, size: readonly [number, number]) => {
  const own = `const SHEET = vec2f(${size.map((n) => n.toFixed(1)).join(', ')});\n${sheet}`;
  const with_ = (name: string, text: string, seen: boolean) =>
    together([
      ...front(form),
      [`the form ${form.id}`, part.shader],
      ...(seen ? SEEN : []),
      ['the engine: sheet', own],
      [`the engine: ${name}`, text],
    ]);
  return {
    next: with_('sheet-next', sheetNext, false),
    grow: with_('sheet-grow', sheetGrow, false),
    pick: with_('sheet-pick', sheetPick, true),
    draw: with_('sheet-draw', sheetDraw, true),
  };
};

/** The shader that fills a picture. `lap` counts the rounds. */
export const stepOf = (form: Form, step: Step): Shader => {
  const p = form.pictures![step.fills]!;
  const solid_ = shapeOf(p) === 'solid';
  return together([
    ...front(form, step.fills),
    ['the engine', 'override LAP: u32 = 0u;\nvar<private> lap: u32;'],
    [`the form ${form.id}`, step.shader],
    [
      'the engine',
      `@group(3) @binding(0) var filled: texture_storage_${solid_ ? '3d' : '2d'}<${p.format}, write>;
@compute @workgroup_size(8, 8) fn filling(@builtin(global_invocation_id) id: vec3u) {
  begin();
  lap = LAP;
  textureStore(filled, id${solid_ ? '' : '.xy'}, fill(id));
}`,
    ],
  ]);
};

/** The shader of a volume. `share` is how many pixels go into one of its lines of sight, along a side. */
export const gasOf = (form: Form, part: Volume, share: number): Shader => {
  const { within } = part;
  const box = 'box' in within;
  const size = box ? `vec3f(${within.box.join(', ')})` : `${within.ball}`;
  const wide = box ? 2 * Math.max(...within.box) : 2 * within.ball;
  return together([
    ...front(form),
    [`the form ${form.id}`, part.shader],
    ['the engine: sight', sight],
    [
      'the engine',
      [
        `const SHARE = ${share.toFixed(1)};`,
        'override STRETCHED = 1.0;',
        `fn through_all(p: vec3f, toward: vec3f) -> vec2f { return through_${box ? 'box' : 'ball'}(p, toward, ${size}); }`,
        says(part.shader, 'stride')
          ? ''
          : `fn stride(at: vec3f, toward: vec3f) -> f32 { return ${(wide / 64).toPrecision(6)}; }`,
      ].join('\n'),
    ],
    ['the engine: gas', gas],
  ]);
};

export const mingleShader = (most: number): Shader =>
  together([
    ['the contract', CONTRACT],
    ['the engine', `const MOST = ${most}u;`],
    ['the engine: room', room],
    ['the engine: sight', sight],
    ['the engine: mingle', mingle],
  ]);
export const washShader = (): Shader =>
  together([
    ['the contract', CONTRACT],
    ['the engine: room', room],
    ['the engine: tone', tone],
    ['the engine', GAS],
    ['the engine: wash', wash],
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
