/**
 * How a thing draws itself at an event.
 *
 * A form is a description and a few functions in WGSL, the language of graphics chips in browsers. It says what
 * numbers it needs, and gives functions that answer simple questions: what colour is this spot, how high is the ground
 * here, how thick is the dust at this point. The engine does everything else: where the thing is on the screen, light,
 * shadow, ink, loading, how fine to draw it, and joining it with the rest of the picture.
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
   * From when to when it looks as it does at an event, in years as `yearOf` tells them. The ground from close by is drawn
   * once and then kept, and this says for how long. Give the longest time in which nobody would see a change: from the last
   * stone that fell to the next one. While something changes all the time, give short steps. It must give the same answer for
   * every date between the two. Left out, the thing is drawn anew when any number of `state` has changed.
   */
  readonly holds?: (now: Now, the: The) => readonly [from: number, until: number];

  /**
   * What 1 means in the space the shaders work in. `radius`: the radius of the thing, for anything from an atom to a
   * galaxy. `metre`: a metre, for things that people model, such as a house. The middle is the place of the thing. The
   * axes are those of its frame, or east, north and up on a globe.
   */
  readonly unit?: 'radius' | 'metre';
  /**
   * How far it reaches from its middle, in its own radii. It is 1 if this is left out. A planet with rings says 2.3, and
   * one with thin air 1.02. What lies farther out may be missing from the picture.
   */
  readonly reach?: number;

  /** What was measured of the globe, for a form that draws its ground. */
  readonly maps?: Readonly<{ [name: string]: Measured }>;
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

/**
 * A measured map of a globe, such as its heights. Nobody names a file: the engine looks for the maps that say this of the
 * globe at the date, and fetches of them what the view needs.
 *
 * The shaders of a `ground` get functions with the name that it has here. If that is `rise`, then
 *
 * - `rise(at)` is what the map says at a spot.
 * - `rise_slope(at)` is how much that changes for each metre to the east and to the north, if the map has one number for each
 *   place.
 * - `rise_ago(at)` is how many years ago the ground there was made anew, if there is a map that is `since`.
 */
export interface Measured {
  /** What was measured, in the words of the map: `height`, `colour`. */
  readonly of: string;
  /** What it says where nobody measured: a number, or one for each number that the map has. */
  readonly usual: number | readonly number[];
  /**
   * What another map is `of`, which has the same dates. It says for each place how many years before its own date the ground
   * there was made anew, by a crater or by a fire. Each place then goes over from one date to the next at its own moment.
   * Without it all places go over evenly, which is wrong for whatever comes at once.
   */
  readonly since?: string;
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
export type Keyed =
  | { readonly keys?: undefined; readonly by?: undefined; readonly between?: undefined }
  | {
      /** The moments. */
      readonly keys: readonly MomentText[];
      readonly by?: undefined;
      readonly between?: Between;
    }
  | {
      /** The values of a number of `state`, from the least to the most, where the states follow from that and not from the date. */
      readonly keys: readonly number[];
      /** The name of that number. */
      readonly by: string;
      readonly between?: Between;
    };

/**
 * What shows between two states. `straight` turns one into the other evenly, and is meant if this is left out. `step`
 * keeps each one until the next begins, for what does not change little by little, such as who owns a field.
 */
export type Between = 'straight' | 'step';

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

/**
 * Numbers in a row on the graphics chip. The shaders get `bodies(i)`, or `bodies_list[i]` for the row itself. They come
 * from a file, from a step, or from code that makes them once.
 */
export type List = Keyed & {
  /** The last two are for numbers that are packed closer, such as two of 16 bits in one of 32. */
  readonly of: Kind | 'vec2u' | 'vec4u';
  readonly count: number;
} & (FileRef | { readonly step: true } | { readonly make: () => Float32Array | Uint32Array });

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

export type Part = Solid | Crowd | Volume | Ground | Layer | Air | Strokes | Sparks | Lines | Sky;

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
 * is made of. Where a part of it is not there, `place` gives `GONE`.
 *
 * If `place` turns the faces, `fn faces(v: Vertex) -> vec3f` says which way each corner looks then.
 */
export interface Solid extends Common, Clear {
  readonly draw: 'solid';
  readonly shape: Shape;
  /** Whether it throws a shadow, which it does unless this is false. A simpler shape may throw it instead. */
  readonly shadow?: boolean | Shape;
  /** Whether some of it is cut away, where `surface` gives a `cover` under a half. */
  readonly cut?: boolean;
  /** Whether `surface` says how far each spot stands out from the shape towards the eye, as `deep`. */
  readonly deep?: boolean;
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

/**
 * Gas, dust, cloud, fire. `fn medium(s: Stretch) -> Medium` says what a short stretch of it takes from the light that goes
 * through, and what it adds. The engine follows each line of sight and joins everything along it in the right order, so two
 * clouds may lie inside each other, and a star or a stone may lie inside a cloud.
 *
 * `fn stride(at: vec3f, toward: vec3f) -> f32` may say how far a line of sight can go from there in one step without
 * passing over something. Give long strides where there is nothing. It decides more than anything else how fast this is.
 * Without it, a stride is a sixty-fourth of the space.
 *
 * `fn was(p: vec3f, ago: f32) -> vec3f` may say where the stuff at p was so many beats ago. The picture then stays sharp
 * while the stuff moves.
 */
export interface Volume extends Common {
  readonly draw: 'volume';
  /** The space it fills, in its own units. */
  readonly within: { readonly ball: number } | { readonly box: readonly [number, number, number] };
}

/**
 * The face of a globe. `fn height(at: Ground) -> f32` says how high it is, in metres, and `fn ground(at: Ground) -> Surface` what
 * it is made of.
 *
 * `fn slope(at: Ground) -> vec2f` may say how much the height changes for each metre to the east and to the north. If the
 * height is that of a map called `rise`, that is `rise_slope(at)`, which is exact and costs nothing. Without it the engine
 * asks for the height at three more spots.
 */
export interface Ground extends Common, Clear {
  readonly draw: 'ground';
  /** The lowest and the highest that `height` can give, in metres. */
  readonly between: readonly [low: number, high: number];
  /**
   * The name of the map that `height` goes by, and how far from it `height` ever is, in metres. High ground is seen far
   * from where it stands. With this the engine knows for each place how far, and need not ask everywhere.
   */
  readonly follows?: readonly [map: string, within: number];
}

/** Something that lies on the ground, such as a border or a field of numbers. `fn layer(at: Ground, below: Surface) -> Surface`. */
export interface Layer extends Common {
  readonly draw: 'layer';
}

/**
 * The air round a globe. It colours the light on its way to the ground, and lies between the ground and the eye. `p` is a
 * point in the space of the globe and `sun` the way to the lamp.
 *
 * - `fn air_sun(p: vec3f, sun: vec3f) -> vec3f`: how much of the lamp's light comes through to a point.
 * - `fn air_sky(p: vec3f, n: vec3f, sun: vec3f) -> vec3f`: the light of the whole sky on a surface that faces n.
 * - `fn air_between(p: vec3f, toward: vec3f, far: f32, sun: vec3f) -> Glow`: what the air adds and takes on the way from p.
 */
export interface Air extends Common {
  readonly draw: 'air';
  /** How high it goes, in metres above the ground. */
  readonly top: number;
}

/**
 * The ways that stuff takes, drawn as strokes of a pen: gas that goes round a star, smoke, a current in the sea. The form
 * says how a bit of stuff goes, and the engine rules the strokes: as many as look right at every distance, each as long as
 * the way that the stuff goes in a while, and each fading in and out in its own time.
 *
 * - `fn path(bit: Bit, after: f32) -> Way` says where a bit is. A bit on a sheet was at its place there, `bit.at`, once.
 *   `after` counts the years from then. For a bit that was kept it counts from now. It is less than 0 for the time before.
 * - `fn stay(bit: Bit) -> f32` says how many years a bit on a sheet may be followed before a new one takes its place. Let it
 *   be long enough for a good stroke, and short enough that what goes round quicker inside is not wound up. For a bit that
 *   was kept it says how many years long its stroke is.
 */
export interface Strokes extends Common {
  readonly draw: 'strokes';
  /**
   * What the strokes are laid on. `sheet`: evenly over a sheet from 0 to 1, across the flow and along it, which `path` puts
   * in its place. The two numbers say how many strokes the coarsest layer has each way. `kept`: one for each bit of a list
   * that was made beforehand, cut into so many straight pieces, or into 16.
   */
  readonly on:
    | { readonly sheet: readonly [across: number, along: number] }
    | { readonly kept: number; readonly pieces?: number };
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
  /**
   * Made once, by code. `finest` is how wide the finest dot is that anyone can see, in metres. What is smaller than that
   * may be left out. It is 0 when all of it is wanted.
   */
  | { readonly make: (finest: number) => Mesh }
  /** Only corners with a number, three to a face. `place` puts them where they belong. */
  | { readonly corners: number }
  /**
   * A flat card that faces the eye, so wide and so high. Its foot stands at the middle. `at.uv` goes from 0 to 1 over it.
   * Near the ground, where there is one angle, a card can be as good as the whole thing.
   */
  | { readonly card: readonly [width: number, height: number] };

/** Corners and faces. `at` and `normal` have three numbers for each corner, `uv` two, and `colour` four from 0 to 255. */
export interface Mesh {
  readonly at: Float32Array;
  readonly faces: Uint32Array;
  readonly normal?: Float32Array;
  readonly uv?: Float32Array;
  readonly colour?: Uint8Array;
  /**
   * For a model whose parts come and go, such as the stones of a wall: which part each corner belongs to, and when each
   * part was where. The build reads this to find the faces that are never seen, because a face inside a wall comes to
   * light when the stone before it falls. If they are left out, all of it is there all the time.
   */
  readonly part?: Uint32Array;
  readonly stays?: readonly (readonly Stay[])[];
}

/** A while in which a part keeps its place. */
export interface Stay {
  /** Years, as `yearOf` tells them. A part that never came or never went has an endless number. */
  readonly from: number;
  readonly until: number;
  /** Where it is then, if that is not where its corners say. Three rows of four numbers take each corner there. */
  readonly moved?: readonly number[];
}

/** Says that something is a form, so that an editor can help with it. */
export const form = <const F extends Form>(f: F): F => f;
