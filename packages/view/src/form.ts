import type { Mat, Piece, Vec } from '@hkp/solid';

/** A number of a thing, which a page can set and a reader can change. */
export interface Measure {
  /** A letter of a formula stands between two stars, as in *n*. */
  readonly name: string;
  readonly unit?: string;
  readonly from: number;
  readonly to: number;
  /** What it is when nobody says. */
  readonly at: number;
  /** It only takes whole steps of this. */
  readonly step?: number;
  /** Going from 1 to 2 is as far as from 10 to 20. */
  readonly log?: true;
  /** It is only offered to a reader if the page has set it. */
  readonly rare?: true;
  /** How it is written, if the number and its unit are not enough. */
  say?(value: number): string;
}
export type Numbers = Readonly<Record<string, number>>;

/** A clock that runs on for ever, in a unit of its own. */
export interface Endless {
  /** How much goes by in a second of watching. */
  pace(numbers: Numbers): number;
  say(t: number, numbers: Numbers): string;
}
/** A clock with a beginning and an end, so that a reader can draw along it. It counts in years before 2026. */
export interface Life {
  /** How many seconds all of it takes to watch. */
  readonly long: number;
  /** The date after so many seconds, and the other way about. */
  at(seconds: number): number;
  of(date: number): number;
  /** `fine` is how many years are worth telling apart. */
  say(date: number, fine?: number): string;
}

/** What a thing is told when it is asked how it looks. */
export interface Told {
  readonly numbers: Numbers;
  /** Its own clock, and how far that has gone since the last picture. */
  readonly t: number;
  readonly dt: number;
  /** The same in seconds of watching. */
  readonly sec: number;
  readonly went: number;
  /** How tall the picture is in pixels, and in metres. */
  readonly px: number;
  readonly tall: number;
  /** How it is turned to the reader. */
  readonly turn: Mat;
}
/** A hand can take hold of a part of it. */
export interface Handle {
  /** Where that part is. */
  at(told: Told): Vec;
  /** The hand is there now. */
  pull(to: Vec, told: Told): Numbers | undefined;
  /** It lets go, at so much in a second of watching. Says which numbers are other ones now. */
  let(way: Vec, told: Told): Numbers | undefined;
}
/** A thing while it is on a page. What it remembers from one picture to the next is its own. */
export interface Living {
  pieces(told: Told): readonly Piece[];
  /** How fast its clock goes just now, if that is not always the same. */
  pace?(): number;
  /** How tall the picture is just now, in metres, if its numbers alone do not say so. */
  tall?(): number;
  /** One line about what is seen at that moment. */
  words?(told: Told): string;
  readonly handle?: Handle;
  /** Somebody touched it. */
  touch?(): void;
}

/** A thing of the engine that can be set in a page. */
export interface Form {
  readonly id: string;
  readonly name: string;
  /** What is to be seen, for somebody who can't see it. */
  readonly say: string;
  readonly numbers: Readonly<Record<string, Measure>>;
  readonly clock?: Endless | Life;
  /** How far one of its numbers can go while the others are what they are. */
  limits?(key: string, numbers: Numbers): readonly [from: number, to: number];
  /** How tall the picture is, in metres, at that moment. A thing without a true size has none. */
  tall?(numbers: Numbers, t: number): number;
  /** What the measured line is right for, if not all of it is drawn to one scale. */
  readonly scaleOf?: string;
  /** How wide it is against how tall. 1 if it says nothing. */
  readonly wide?: number;
  /** How it stands at first, in radians: turned about the upright line, and then tipped towards the reader. */
  readonly stand?: readonly [turn: number, tip: number];
  /** It turns by itself, by so many radians in a second. */
  readonly spin?: number;
  begin(numbers: Numbers): Living;
}

/** What a page may ask for beside the numbers of a thing: a date, how many metres tall the picture is, and to stand still. */
export const ASKS = ['ago', 'scale', 'hold'] as const;

export const isLife = (clock: Form['clock']): clock is Life => !!clock && 'long' in clock;
/** The numbers of a thing when nobody has said anything. */
export const plain = (form: Form): Numbers =>
  Object.fromEntries(Object.entries(form.numbers).map(([k, m]) => [k, m.at]));
/** Numbers that it can take: each within its limits, and on a step if it has steps. */
export function fit(form: Form, numbers: Numbers): Numbers {
  const out: Record<string, number> = { ...numbers };
  for (const [key, m] of Object.entries(form.numbers)) {
    const [from, to] = form.limits?.(key, out) ?? [m.from, m.to];
    const n = m.step ? Math.round((out[key]! - m.from) / m.step) * m.step + m.from : out[key]!;
    out[key] = Math.min(to, Math.max(from, n));
  }
  return out;
}

/** A date, as one would say it. It is counted in years before 2026. `fine` is how many years are worth telling apart. */
export function sayDate(ago: number, fine = 0): string {
  if (Math.abs(ago) < 0.5) return 'today';
  if (ago < 0) return ago > -12500 ? `the year ${2026 - Math.round(ago)}` : `in ${sayYears(-ago, fine)}`;
  if (ago >= 12500) return `${sayYears(ago, fine)} ago`;
  const year = Math.floor(2026 - ago + 1e-9);
  if (year > 0) return year < 1000 ? `AD ${year}` : `${year}`;
  return `${year > -9999 ? 1 - year : (1 - year).toLocaleString('en-GB')} BC`;
}
function sayYears(n: number, fine: number): string {
  const [one, word] =
    n >= 1e12 ? [1e12, ' trillion'] : n >= 1e9 ? [1e9, ' billion'] : n >= 1e6 ? [1e6, ' million'] : [1, ''];
  if (!word) return `${sayNumber(n, fine && fine < 100 ? 6 : 3)} years`;
  // while time runs the number keeps its length, so that it does not jump about
  const places = Math.min(6, Math.max(1, Math.ceil(-Math.log10(fine / one))));
  return `${fine ? (n / one).toFixed(places) : sayNumber(n / one, 4)}${word} years`;
}

const UNITS = [
  [9.4607e18, 'thousand light years', 9.4607e18],
  [1e15, 'light years', 9.4607e15],
  [1e12, 'billion kilometres', 1e12],
  [1e9, 'million kilometres', 1e9],
  [1e3, 'kilometres', 1e3],
  [1, 'metres', 1],
  [1e-2, 'centimetres', 1e-2],
  [1e-3, 'millimetres', 1e-3],
  [1e-6, 'thousandths of a millimetre', 1e-6],
  [0, 'nanometres', 1e-9],
] as const;
type Unit = (typeof UNITS)[number];
const unitFor = (metres: number): Unit => UNITS.find((u) => metres >= u[0] * 0.9999)!;
const inUnits = (n: number, [, word]: Unit): string => {
  const text = sayNumber(n);
  return `${text} ${text === '1' ? word.replace(/s( of a millimetre)?$/, '$1') : word}`;
};
/** A length, as one would say it. */
export function sayLength(metres: number): string {
  const unit = unitFor(metres);
  return inUnits(metres / unit[2], unit);
}
/** The longest round length that is not longer than this. */
export function roundLength(metres: number): readonly [metres: number, text: string] {
  const unit = unitFor(metres);
  const n = metres / unit[2];
  const ten = 10 ** Math.floor(Math.log10(n) + 1e-9);
  const round = ten * (n / ten >= 5 ? 5 : n / ten >= 2 ? 2 : 1);
  return [round * unit[2], inUnits(round, unit)];
}
/** A number with no more signs than are worth reading. */
export function sayNumber(n: number, signs = 3): string {
  if (n === 0) return '0';
  const places = Math.max(0, signs - 1 - Math.floor(Math.log10(Math.abs(n)) + 1e-9));
  const s = Number(n.toFixed(Math.min(12, places)));
  return s.toLocaleString('en-GB', { maximumFractionDigits: 12 }).replace('-', '−');
}
/** The value of a measure with its unit. */
export const sayMeasure = (m: Measure, n: number): string =>
  m.say?.(n) ?? `${sayNumber(n)}${m.unit ? ` ${m.unit}` : ''}`;
