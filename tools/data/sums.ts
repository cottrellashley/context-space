import { onDate, yearOf } from '@hkp/contract';

/**
 * The small language of a recipe. `{name}` puts a column into words, `{name|title}` changes it on the way, and sums such
 * as `rep / total > 0.5 and year >= 1900` are worked out for each row. There is nothing in it that can do harm, so a
 * recipe from anybody can be run.
 */
export type Value = string | number | undefined;
export type Row = Readonly<Record<string, Value>>;
export type Sum = (row: Row) => Value;
export type Words = Readonly<Record<string, Readonly<Record<string, string>>>>;

/** What a list has under a name, and nothing that every object in JavaScript has as well. */
const own = <T>(list: Readonly<Record<string, T>>, name: string): T | undefined =>
  Object.hasOwn(list, name) ? list[name] : undefined;
const known = (v: Value): v is string | number => v !== undefined && v !== '' && !Number.isNaN(v);
const number = (v: Value): number => (known(v) ? Number(v) : Number.NaN);

/** Small letters and hyphens, as the names of records are written. */
export const plainName = (text: string): string =>
  text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const title = (text: string): string =>
  text.toLowerCase().replace(/(^|[\s\-(/.])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

const WAYS: Record<string, (v: string | number) => Value> = {
  title: (v) => title(String(v)),
  name: (v) => plainName(String(v)),
  spaces: (v) => String(v).replaceAll('_', ' '),
  count: (v) => Math.round(Number(v)).toLocaleString('en-GB'),
  percent: (v) => `${(Number(v) * 100).toFixed(1).replace(/\.0$/, '')}%`,
  one: (v) => Number(v).toFixed(1),
  // some tables have been saved so often that each quotation mark has become eight
  clean: (v) => String(v).replace(/"{2,}/g, '"').replace(/\s+/g, ' ').trim(),
};

/** Ways that need to be told something: `first:2`, `last:3`, and `before:;` for the first of a list. */
const TOLD: Record<string, (told: string) => (v: string | number) => Value> = {
  first: (n) => (v) => String(v).slice(0, Number(n)),
  last: (n) => (v) => String(v).slice(-Number(n)),
  before: (mark) => (v) => String(v).split(mark)[0]!.trim(),
};

const DOORS: Record<string, (...a: number[]) => number> = {
  round: Math.round,
  floor: Math.floor,
  abs: Math.abs,
  min: Math.min,
  max: Math.max,
  sqrt: Math.sqrt,
  // A whole number would stand for a whole year. So a third of a thousandth of a second is added, and that is less than
  // what is kept when it is read as a date
  date: (year = 0, month = 1, day = 1, hour = 0, minute = 0) =>
    yearOf(onDate(year, month, day, hour + minute / 60)) + 1e-11,
};

const TOKEN = /\s*(?:(\d+(?:\.\d+)?)|'([^']*)'|`([^`]+)`|([\p{L}_][\p{L}\d_]*)|(>=|<=|!=|[-+*/()<>=,]))/uy;
type Token = readonly [kind: 'number' | 'text' | 'name' | 'sign', text: string];

function tokens(text: string): Token[] {
  const out: Token[] = [];
  const end = text.trimEnd().length;
  TOKEN.lastIndex = 0;
  for (let at = 0; at < end; at = TOKEN.lastIndex) {
    TOKEN.lastIndex = at;
    const m = TOKEN.exec(text);
    if (!m) throw new Error(`Cannot read "${text}" from "${text.slice(at)}"`);
    if (m[1] !== undefined) out.push(['number', m[1]]);
    else if (m[2] !== undefined) out.push(['text', m[2]]);
    else if (m[3] !== undefined) out.push(['name', m[3]]);
    else if (m[4] !== undefined) out.push([/^(and|or|not|in)$/.test(m[4]) ? 'sign' : 'name', m[4]]);
    else out.push(['sign', m[5]!]);
  }
  return out;
}

const LEVELS: readonly (readonly string[])[] = [
  ['or'],
  ['and'],
  ['=', '!=', '<', '>', '<=', '>=', 'in'],
  ['+', '-'],
  ['*', '/'],
];
const yes = (b: boolean): number => (b ? 1 : 0);
const same = (a: Value, b: Value): boolean =>
  typeof b === 'number' ? number(a) === b : String(a ?? '') === String(b ?? '');
const TWO: Record<string, (a: Value, b: Value) => Value> = {
  or: (a, b) => yes(!!a || !!b),
  and: (a, b) => yes(!!a && !!b),
  '=': (a, b) => yes(same(a, b)),
  '!=': (a, b) => yes(!same(a, b)),
  '<': (a, b) => yes(number(a) < number(b)),
  '>': (a, b) => yes(number(a) > number(b)),
  '<=': (a, b) => yes(number(a) <= number(b)),
  '>=': (a, b) => yes(number(a) >= number(b)),
  '+': (a, b) => number(a) + number(b),
  '-': (a, b) => number(a) - number(b),
  '*': (a, b) => number(a) * number(b),
  '/': (a, b) => number(a) / number(b),
};

/** Reads a sum. `columns` are the names that it may use, and it says so if it uses another. */
export function sum(text: string, columns: ReadonlySet<string>, words: Words = {}): Sum {
  const list = tokens(text);
  let at = 0;
  const sign = (...any: readonly string[]): string | undefined => {
    const t = list[at];
    if (t?.[0] !== 'sign' || !any.includes(t[1])) return undefined;
    at++;
    return t[1];
  };
  const level = (n: number): Sum => {
    if (n === LEVELS.length) return one();
    let left = level(n + 1);
    for (let op = sign(...LEVELS[n]!); op; op = sign(...LEVELS[n]!)) {
      const a = left;
      if (op === 'in') {
        const table = own(words, list[at]?.[1] ?? '');
        if (!table) throw new Error(`"in" needs one of the lists under words: ${text}`);
        at++;
        left = (row) => yes(Object.hasOwn(table, String(a(row) ?? '')));
      } else {
        const [b, two] = [level(n + 1), TWO[op]!];
        left = (row) => two(a(row), b(row));
      }
    }
    return left;
  };
  const one = (): Sum => {
    if (sign('not')) {
      const a = one();
      return (row) => yes(!a(row));
    }
    if (sign('-')) {
      const a = one();
      return (row) => -number(a(row));
    }
    if (sign('(')) {
      const a = level(0);
      if (!sign(')')) throw new Error(`A bracket is not closed: ${text}`);
      return a;
    }
    const t = list[at++];
    if (!t || t[0] === 'sign') throw new Error(`Something is missing in "${text}"`);
    if (t[0] === 'number') return () => Number(t[1]);
    if (t[0] === 'text') return () => t[1];
    if (sign('(')) {
      const f = own(DOORS, t[1]);
      const args: Sum[] = [];
      if (!sign(')')) {
        do args.push(level(0));
        while (sign(','));
        if (!sign(')')) throw new Error(`A bracket is not closed: ${text}`);
      }
      const [test, yes, no] = args;
      if (t[1] === 'if' && test && yes && no) return (row) => (test(row) ? yes : no)(row);
      if (!f) throw new Error(`There is no "${t[1]}" to work out, in "${text}"`);
      return (row) => f(...args.map((a) => number(a(row))));
    }
    if (!columns.has(t[1])) throw new Error(`There is no column "${t[1]}", in "${text}"`);
    return (row) => row[t[1]];
  };
  const out = level(0);
  if (at < list.length) throw new Error(`"${list[at]![1]}" does not fit in "${text}"`);
  return out;
}

/**
 * Reads words with columns in them. Words that are a single column keep it as it is, so a number stays a number. If any
 * column of it is empty in a row, there is nothing to say and the answer is nothing.
 */
export function fill(text: string, columns: ReadonlySet<string>, words: Words = {}): Sum {
  const parts = text.split(/\{([^{}]+)\}/);
  const list = parts.map((part, i): string | Sum => {
    if (i % 2 === 0) return part;
    const [name, ...ways] = part.split('|').map((s) => s.trim());
    if (!columns.has(name!)) throw new Error(`There is no column "${name}", in "${text}"`);
    const steps = ways.map((w) => {
      // a list with a question mark keeps what it does not know: `{county|moved?}`
      const table = own(words, w.replace(/\?$/, ''));
      if (table) {
        const keep = w.endsWith('?');
        return (v: string | number): Value =>
          Object.hasOwn(table, String(v)) ? table[String(v)] : keep ? v : undefined;
      }
      const [way, told] = w.split(/:(.*)/s);
      const make = own(TOLD, way!);
      if (told !== undefined && make) return make(told);
      const change = own(WAYS, w);
      if (!change) throw new Error(`Nothing is known of "${w}", in "${text}"`);
      return change;
    });
    return (row) => {
      let v = row[name!];
      for (const s of steps) if (known(v)) v = s(v);
      return known(v) ? v : undefined;
    };
  });
  if (list.length === 1) return () => text;
  if (list.length === 3 && !parts[0] && !parts[2]) return list[1] as Sum;
  return (row) => {
    let out = '';
    for (const p of list) {
      const v = typeof p === 'string' ? p : p(row);
      if (v === undefined) return undefined;
      out += v;
    }
    return out;
  };
}
