/**
 * How a thing draws itself at an event.
 *
 * A form is a description and a few functions in WGSL, the language of graphics chips in browsers. It says what
 * numbers it needs, and gives functions that answer simple questions: what colour is this spot, how high is the ground
 * here, what does a ray through this cloud see. The engine does everything else: where the thing is on the screen,
 * light, shadow, loading, how fine to draw it, and joining it with the rest of the picture.
 *
 * One rule holds for all of it. **What a form draws follows from the event alone.** It keeps nothing from the picture
 * before, so any date can be opened at once, from either side.
 *
 * The names that the shaders can use are in `wgsl/shared.wgsl`.
 */
import type { Now } from './event.ts';
import type { MomentText } from './moment.ts';
import type { Record } from './record.ts';

export interface Form {
  /** Lower case with hyphens, the same as its folder. */
  readonly id: string;
  /** What it shows, in one line. */
  readonly about: string;
  /** The kinds of record that it draws when they name no form of their own. */
  readonly draws?: readonly string[];

  /** The numbers that a record brings. Each may change through time. */
  readonly asks?: Readonly<{ [name: string]: Ask }>;
  /** What the shaders read as `state`, with the type of each. Left out, it is the numbers asked for, as they are now. */
  readonly gives?: Readonly<{ [name: string]: Kind }>;
  /**
   * Works out `state` for an event. It runs on the processor in 64-bit, so everything that follows from the date is
   * worked out here: how far round something is, how old it is, which season it is. It must give the same answer for the
   * same event, always.
   */
  readonly state?: (now: Now, the: The) => State;

  /**
   * What 1 means in the space the shaders work in. `radius`: the radius of the thing, for anything from an atom to a
   * galaxy. `metre`: a metre, for things that people model, such as a house. The middle is the place of the thing. The
   * axes are those of its frame, or east, north and up on a globe.
   */
  readonly unit?: 'radius' | 'metre';

  readonly pictures?: Readonly<{ [name: string]: Picture }>;
  readonly lists?: Readonly<{ [name: string]: List }>;
  /** Pictures and lists that are worked out on the graphics chip, in this order. */
  readonly steps?: readonly Step[];
  /**
   * How much of the date goes by in one beat while time is held still, or runs slower than that: `1 s` for waves, which
   * it is if this is left out, or `1 year` for a disc of gas. Only for texture that nobody knows the true place of.
   */
  readonly tempo?: number | string;
  readonly parts: readonly Part[];
}

/** A number that a form asks a record for. */
export interface Ask {
  readonly about: string;
  readonly unit?: string;
  /** Used when a record does not say. Without it, a record has to say. */
  readonly usual?: number;
  readonly least?: number;
  readonly most?: number;
}

/** What `state` is given about the thing. */
export interface The {
  /** The numbers that were asked for, as they are at the event. */
  readonly numbers: Readonly<{ [name: string]: number }>;
  /** Its own radius in metres. */
  readonly radius: number;
  readonly record: Record;
}

export type State = Readonly<{ [name: string]: number | readonly number[] }>;
export type Kind = 'f32' | 'vec2f' | 'vec3f' | 'vec4f' | 'u32';

/** A file beside the form (`file`), or one that the record names under `files` (`from`). */
export type FileRef = { readonly file: string } | { readonly from: string };

/**
 * States that were worked out beforehand, one for each moment. The engine holds the two around the date and blends
 * them. The name of the file has `{key}` in it, which stands for 0, 1, 2 and so on.
 */
export interface Keyed {
  readonly keys?: readonly MomentText[];
}

/**
 * A picture on the graphics chip. The shaders get a function with its name, which is blended between dates if there are
 * keys. `rock(uv)` gives the colour at a place from 0 to 1, and `rock_map` is the texture itself.
 *
 * - `flat`: `rock(uv: vec2f)`. It is flat unless it says otherwise.
 * - `solid`: `rock(p: vec3f)`, with a depth as well.
 * - `cube`: `rock(toward: vec3f)`, for a sky or a whole globe.
 * - `stack`: `rock(uv: vec2f, layer: u32)`, flat pictures of one size, one on top of another.
 *
 * In a file without a header, such as `heights.bin`, the numbers follow one another row by row, from the top left.
 */
export type Picture = Keyed & {
  /** Width and height, then the depth of a solid one or the layers of a stack. A png, jpg, webp or ktx2 says so itself. */
  readonly size?: readonly [number, number] | readonly [number, number, number];
  readonly shape?: 'flat' | 'solid' | 'cube' | 'stack';
  /** `srgb` is for colours in pictures that people look at. Everything else is plain numbers. */
  readonly format:
    | 'srgb'
    | 'r8unorm'
    | 'rg8unorm'
    | 'rgba8unorm'
    | 'r16float'
    | 'rg16float'
    | 'rgba16float'
    | 'r32float';
  readonly edge?: 'stop' | 'repeat';
} & (FileRef | { readonly step: true });

/** Numbers in a row on the graphics chip. The shaders get `bodies(i)`, or `bodies_list[i]` for the row itself. */
export type List = Keyed & {
  readonly of: Kind;
  readonly count: number;
} & (FileRef | { readonly step: true });

/**
 * Fills a picture or a list on the graphics chip. The shader gives `fn fill(at: vec3u) -> vec4f` for a picture, or
 * `fn fill(i: u32) -> T` for a list. Each answer follows from its place and the event, so nothing piles up.
 */
export interface Step {
  readonly fills: string;
  readonly shader: string;
  /** `once`, or whenever `state` has changed, or for every `picture`, because it depends on the eye. */
  readonly when: 'once' | 'state' | 'picture';
  /** Runs so many times over. `round` counts them, and `<name>_last` reads what the round before has left. */
  readonly rounds?: number;
}

export type Part = Solid | Crowd | Volume | Ground | Layer | Sparks | Lines | Sky;

interface Common {
  readonly shader: string;
  /**
   * Drawn while the thing is so many pixels across on the screen, from and to. Where one part ends and another begins,
   * let them overlap, and the engine lets one give way to the other.
   */
  readonly size?: readonly [from: number, to: number];
}

/**
 * Something solid. `fn place(v: Vertex) -> vec3f` moves its corners, and `fn surface(at: Point) -> Surface` says what it
 * is made of.
 */
export interface Solid extends Common, Clear {
  readonly draw: 'solid';
  readonly shape: Shape;
  /** Whether it throws a shadow. It does unless this is false. */
  readonly shadow?: boolean;
  /** Whether some of it is cut away, where `surface` gives a `cover` under a half. */
  readonly cut?: boolean;
}

interface Clear {
  /**
   * Light goes through it, as through water and glass. It is drawn after everything else is lit, the farthest first.
   * In place of what it is made of it says what the eye sees there, with `fn seen(at: Point, behind: Behind) -> vec3f`.
   * On a globe `at` is a `Ground`. It throws no shadow.
   */
  readonly clear?: boolean;
}

/** The same solid thing many times over, one for each entry of a tile. `entry` has the entry's own numbers. */
export interface Crowd extends Omit<Solid, 'draw'> {
  readonly draw: 'crowd';
  /** The columns of the tile that the shader reads. */
  readonly reads?: Readonly<{ [column: string]: Kind }>;
}

/** Gas, dust, cloud, fire. `fn march(ray: Ray) -> Glow` says what a ray through it sees. */
export interface Volume extends Common {
  readonly draw: 'volume';
  /** The space it fills, in its own units. */
  readonly within: { readonly ball: number } | { readonly box: readonly [number, number, number] };
  /** Rays for each pixel. A half or a quarter is enough for most, because the engine builds the picture up. */
  readonly fine?: 1 | 0.5 | 0.25;
}

/** The face of a globe. `fn height(at: Ground) -> f32` in metres, and `fn ground(at: Ground) -> Surface`. */
export interface Ground extends Common, Clear {
  readonly draw: 'ground';
  /** The lowest and the highest that `height` can give, in metres. */
  readonly between: readonly [low: number, high: number];
}

/** Something that lies on the ground, such as a border or a field of numbers. `fn layer(at: Ground, below: Surface) -> Surface`. */
export interface Layer extends Common {
  readonly draw: 'layer';
}

/** Points of light: stars, sparks, dust. `fn spark(i: u32) -> Spark`. */
export interface Sparks extends Common {
  readonly draw: 'sparks';
  readonly count: number;
}

/** Fine lines that keep their width on the screen: orbits, ways, currents. `fn line(i: u32, along: f32) -> Thread`. */
export interface Lines extends Common {
  readonly draw: 'lines';
  readonly count: number;
  /** Into how many straight pieces each one is cut. */
  readonly pieces: number;
}

/** What is behind everything. `fn sky(toward: vec3f) -> vec3f`. */
export interface Sky extends Common {
  readonly draw: 'sky';
}

export type Shape =
  /** A model, made ready by `tools/cook`, with its finer and coarser grades. */
  | { readonly mesh: FileRef }
  /** A ball of radius 1, with so many steps from pole to pole. */
  | { readonly ball: number }
  /** A sheet from 0 to 1 in x and y, for `place` to put somewhere. */
  | { readonly sheet: readonly [number, number] }
  /** Made once, by code. */
  | { readonly make: () => Mesh }
  /** Only corners with a number, three to a face. `place` puts them where they belong. */
  | { readonly corners: number };

/** Corners and faces. `at` and `normal` have three numbers for each corner, `uv` two, and `colour` four from 0 to 255. */
export interface Mesh {
  readonly at: Float32Array;
  readonly faces: Uint32Array;
  readonly normal?: Float32Array;
  readonly uv?: Float32Array;
  readonly colour?: Uint8Array;
}

/** Says that something is a form, so that an editor can help with it. */
export const form = <const F extends Form>(f: F): F => f;
