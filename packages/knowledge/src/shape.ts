/**
 * What a file has to look like. TypeScript believes whatever it is told about a file, so a word that is misspelt in one, or
 * left out, would never be noticed. Here every file is looked at as it is read.
 *
 * A shape is written once more beside the type, and the two cannot part: `thing<Plate>({ ... })` does not compile unless it
 * has every key of `Plate`, with the right kind of value for each.
 */
export interface Shape<T> {
  /** What is wrong with a value, or nothing. `at` is where it is in its file. */
  (value: unknown, at: string): readonly string[];
  /** Only the compiler looks at this. It keeps the shape of a number from passing for the shape of words. */
  readonly of?: T;
}

/** The shape of something that may be left out. */
export interface Maybe<T> extends Shape<T> {
  readonly maybe: true;
}

type Keys<T> = {
  readonly [K in keyof T]-?: undefined extends T[K] ? Maybe<Exclude<T[K], undefined>> : Shape<T[K]>;
};

const when = <T>(right: (value: unknown) => boolean, what: string): Shape<T> => {
  return (value, at) => (right(value) ? [] : [`${at} should be ${what}`]);
};
const isThing = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
/** The way to a value: `needs.algebra`, and only `algebra` at the top of a file. */
const inside = (at: string, key: string): string => (at ? `${at}.${key}` : key);

export const words = when<string>(
  (value) => typeof value === 'string' && value !== '' && value.trim() === value,
  'words, with no space at either end',
);
export const number = when<number>(
  (value) => typeof value === 'number' && Number.isFinite(value),
  'a number',
);
export const nothing = when<null>((value) => value === null, 'null');
export const yes = when<true>((value) => value === true, 'true, or left out');
export const address = when<string>(
  (value) => typeof value === 'string' && /^https?:\/\/[^\s/]+\.[^\s]+$/.test(value),
  'an address that begins with https://',
);

export const oneOf = <const T extends readonly (string | number)[]>(...values: T): Shape<T[number]> =>
  when<T[number]>((value) => values.includes(value as T[number]), `one of ${values.join(', ')}`);

export const either = <A, B>(a: Shape<A>, b: Shape<B>): Shape<A | B> => {
  return (value, at) => (b(value, at).length ? a(value, at) : []);
};

export const list = <T>(of: Shape<T>): Shape<readonly T[]> => {
  return (value, at) =>
    Array.isArray(value)
      ? value.flatMap((item, i) => of(item, `${at || 'the list'}[${i}]`))
      : [`${at || 'the file'} should be a list`];
};

/** So many values, each of its own kind, as a place on a sheet is two numbers. */
export const row = <const T extends readonly unknown[]>(
  ...of: { readonly [K in keyof T]: Shape<T[K]> }
): Shape<T> => {
  return (value, at) =>
    Array.isArray(value) && value.length === of.length
      ? of.flatMap((shape, i) => shape(value[i], `${at}[${i}]`))
      : [`${at} should be a list of ${of.length}`];
};

/** Names that are not known beforehand, each with a value of the same kind. */
export const named = <T>(of: Shape<T>): Shape<Readonly<Record<string, T>>> => {
  return (value, at) =>
    isThing(value)
      ? Object.entries(value).flatMap(([key, item]) => of(item, inside(at, key)))
      : [`${at || 'the file'} should be names with a value for each`];
};

export const maybe = <T>(shape: Shape<T>): Maybe<T> =>
  Object.assign((value: unknown, at: string) => shape(value, at), { maybe: true as const });

export const thing = <T>(keys: Keys<T>): Shape<T> => {
  const known = Object.entries<Shape<unknown> | Maybe<unknown>>(keys);
  return (value, at) => {
    if (!isThing(value)) return [`${at || 'the file'} should be a thing with named values`];
    const strange = Object.keys(value).filter((key) => !(key in keys));
    return [
      ...strange.map((key) => `${inside(at, key)} is not a word that belongs here`),
      ...known.flatMap(([key, shape]) => {
        if (key in value) return shape(value[key], inside(at, key));
        return 'maybe' in shape ? [] : [`${inside(at, key)} is missing`];
      }),
    ];
  };
};
