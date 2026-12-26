import { type Ago, TODAY } from '../time/ago.ts';
import { type Between, type Curve, curve } from '../time/curve.ts';
import { Motion } from './motion.ts';
import { Rings } from './rings.ts';
import type { Turn } from './turn.ts';
import { DEGREE } from './vector.ts';

/**
 * The files of larger data, read into what is quick to draw from. docs/assets.md says what is in each. Every one starts with its
 * format, so a file that has changed its shape is refused in words and does not turn into a strange picture.
 */
interface File {
  readonly format: string;
  readonly time: 'ago' | 'year';
  readonly step?: number;
}

function opened<T extends object>(raw: unknown, format: string): T & File {
  const file = raw as T & File;
  if (file?.format !== format)
    throw new Error(`This is ${file?.format ?? 'no known format'}, and not ${format}.`);
  return file;
}

/** Moments are always years ago once they have been read. */
const agoIn =
  (file: File) =>
  (at: number): Ago =>
    file.time === 'year' ? Math.max(0, TODAY - at) : at;

/** One outline: a longitude and a latitude, and after them how far it is to each next corner. */
function trace(rings: Rings, list: readonly number[], step: number): void {
  const round = Math.round(360 / step);
  let lon = 0;
  let lat = 0;
  for (let i = 0; i + 1 < list.length; i += 2) {
    lon += list[i]!;
    lat += list[i + 1]!;
    // The first corner over again at the end adds nothing. A ring round a pole gets back to it one whole turn further on.
    const last = !rings.open && i > 0 && i + 3 >= list.length;
    if (last && lat === list[1] && (lon - list[0]!) % round === 0) break;
    const a = lon * step * DEGREE;
    const b = lat * step * DEGREE;
    rings.push(Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b));
  }
  rings.close();
}

// ----------------------------------------------------------------------------------------------------------- plates@1

export type ShapeKind = 'coast' | 'continent' | 'craton';

/** A piece of land that rides on a plate, and when it was there. */
export interface Shape {
  readonly plate: number;
  readonly kind: ShapeKind;
  readonly from: Ago;
  readonly to: Ago;
}

export interface Plates {
  /** Carries each plate from where it is today to where it was. */
  readonly motion: Motion;
  /** The outline of shape i is ring i. */
  readonly shapes: readonly Shape[];
  readonly rings: Rings;
  /** How far back anybody has worked out where the plates were. Before that they are drawn where they are last known. */
  readonly known: Ago;
}

export function readPlates(raw: unknown): Plates {
  const file = opened<{
    known?: number;
    plates: readonly { id: string | number; at: readonly number[]; turn: readonly Turn[] }[];
    shapes: readonly {
      plate: string | number;
      kind: ShapeKind;
      from: number;
      to: number;
      ring: readonly number[];
    }[];
  }>(raw, 'plates@1');
  const ago = agoIn(file);
  const index = new Map(file.plates.map((plate, i) => [String(plate.id), i]));
  const rings = new Rings();
  const shapes = file.shapes.map((shape): Shape => {
    const plate = index.get(String(shape.plate));
    if (plate === undefined)
      throw new Error(`A shape is on plate ${shape.plate}, and there is no such plate.`);
    trace(rings, shape.ring, file.step ?? 1);
    return { plate, kind: shape.kind, from: ago(shape.from), to: ago(shape.to) };
  });
  return {
    motion: new Motion(file.plates.map((plate) => ({ at: plate.at.map(ago), turn: plate.turn }))),
    shapes,
    rings,
    known: file.known === undefined ? Number.POSITIVE_INFINITY : ago(file.known),
  };
}

// --------------------------------------------------------------------------------------------------------- outlines@1

/** Outlines that stay where they are, sorted by what they go round: the coasts of today, its ice, its lakes. */
export function readOutlines(raw: unknown): Readonly<Record<string, Rings>> {
  const file = opened<{ shapes: readonly { kind: string; ring: readonly number[] }[] }>(raw, 'outlines@1');
  const kinds: Record<string, Rings> = {};
  for (const shape of file.shapes) {
    kinds[shape.kind] ??= new Rings();
    trace(kinds[shape.kind]!, shape.ring, file.step ?? 1);
  }
  return kinds;
}

// ----------------------------------------------------------------------------------------------------------- curves@1

export interface Amount {
  readonly unit: string;
  readonly line: Curve;
  /** What each point of the curve rests on. */
  readonly keys: readonly {
    readonly at: Ago;
    readonly value: number;
    /** Nothing for a guess. */
    readonly source: string | null;
    readonly how: string;
  }[];
}

export function readCurves(raw: unknown): Readonly<Record<string, Amount>> {
  const file = opened<{
    curves: Readonly<
      Record<
        string,
        {
          unit: string;
          between?: Between;
          keys: readonly (readonly [at: number, value: number, source: string | null, how: string])[];
        }
      >
    >;
  }>(raw, 'curves@1');
  const ago = agoIn(file);
  return Object.fromEntries(
    Object.entries(file.curves).map(([name, given]) => {
      const keys = given.keys.map(([at, value, source, how]) => ({ at: ago(at), value, source, how }));
      return [name, { unit: given.unit, line: curve(keys, given.between), keys }];
    }),
  );
}

// ---------------------------------------------------------------------------------------------------------- borders@1

export interface Period {
  readonly from: Ago;
  readonly to: Ago;
  readonly file: string;
}

export interface Polity {
  readonly id: string;
  readonly name: string;
  readonly region: string;
  readonly from: Ago;
  readonly to: Ago;
}

/** The index: which file has which years, and every state there is in any of them. */
export function readBorders(raw: unknown): {
  readonly periods: readonly Period[];
  readonly polities: readonly Polity[];
} {
  const file = opened<{ periods: readonly Period[]; polities: readonly Polity[] }>(raw, 'borders@1');
  const ago = agoIn(file);
  const dated = <T extends { from: number; to: number }>(one: T): T => ({
    ...one,
    from: ago(one.from),
    to: ago(one.to),
  });
  return { periods: file.periods.map(dated), polities: file.polities.map(dated) };
}

/** The outlines of one state for as long as they stayed the same. */
export interface BorderSpan {
  readonly polity: string;
  readonly from: Ago;
  readonly to: Ago;
  /** Each ring as the lines it is made of, one after the other: n is line n, and -n-1 is line n walked backwards. */
  readonly rings: readonly (readonly number[])[];
}

/** One period of borders. Two states that share a border name the same line, so a map draws every line once. */
export function readSpans(raw: unknown): {
  /** The stretch of time that the file has. A state may have been there before it, or go on after it. */
  readonly from: Ago;
  readonly to: Ago;
  readonly spans: readonly BorderSpan[];
  readonly lines: Rings;
} {
  const file = opened<{
    from: number;
    to: number;
    lines: readonly (readonly number[])[];
    spans: readonly { polity: string; from: number; to: number; rings: readonly (readonly number[])[] }[];
  }>(raw, 'borders@1');
  const ago = agoIn(file);
  const lines = new Rings(true);
  for (const line of file.lines) trace(lines, line, file.step ?? 1);
  return {
    from: ago(file.from),
    to: ago(file.to),
    spans: file.spans.map((span) => ({ ...span, from: ago(span.from), to: ago(span.to) })),
    lines,
  };
}

// ------------------------------------------------------------------------------------------------------------ reach@1

/** How far each state reached, in square kilometres, at every moment. */
export function readReach(raw: unknown): Readonly<Record<string, Curve>> {
  const file = opened<{ reach: Readonly<Record<string, readonly number[]>> }>(raw, 'reach@1');
  const ago = agoIn(file);
  return Object.fromEntries(
    Object.entries(file.reach).map(([name, list]) => [
      name,
      curve(
        Array.from({ length: list.length >> 1 }, (_, i) => ({
          at: ago(list[i * 2]!),
          value: list[i * 2 + 1]!,
        })),
        'linear',
      ),
    ]),
  );
}
