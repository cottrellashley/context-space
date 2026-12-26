/** How large a thing is, in words that a person can picture. */
import { count } from './numbers.ts';

const LIGHT_YEAR = 9.4607e15;

/** The parts of a millimetre, by how many powers of ten smaller each one is. Fifteen of them reach an atom's middle. */
const PARTS = [
  'millimetre',
  'tenth',
  'hundredth',
  'thousandth',
  'ten-thousandth',
  'hundred-thousandth',
  'millionth',
  'ten-millionth',
  'hundred-millionth',
  'billionth',
  'ten-billionth',
  'hundred-billionth',
  'trillionth',
  'ten-trillionth',
  'hundred-trillionth',
  'thousand-trillionth',
];

/** Parts of a metre that have a name everybody uses. */
const OF_A_METRE: readonly (readonly [metres: number, words: string])[] = [
  [0.1, 'a tenth of a metre'],
  [0.25, 'a quarter of a metre'],
  [0.5, 'half a metre'],
];

/** To three figures, with a comma where a book would have one, and without noughts at the end. */
const figures = (value: number): string =>
  Number(value.toPrecision(3)).toLocaleString('en-GB', { maximumFractionDigits: 2 });

const many = (value: number, one: string, more: string): string =>
  figures(value) === '1' ? one : `${figures(value)} ${more}`;

/** A size in metres as a person would say it: "a tenth of a metre", "12,700 kilometres". */
export function saySize(metres: number): string {
  if (!(metres > 0)) return 'nothing';
  if (metres >= LIGHT_YEAR / 10) {
    const years = metres / LIGHT_YEAR;
    if (years >= 1e9) return `${figures(years / 1e9)} billion light years`;
    if (years >= 1e6) return `${figures(years / 1e6)} million light years`;
    return many(years, 'a light year', 'light years');
  }
  if (metres >= 1e12) return `${figures(metres / 1e12)} billion kilometres`;
  if (metres >= 1e9) return `${figures(metres / 1e9)} million kilometres`;
  // what comes to a thousand metres once it is rounded is a kilometre, and so on down
  if (metres >= 999.5) return many(metres / 1e3, 'a kilometre', 'kilometres');
  if (metres >= 0.9995) return many(metres, 'a metre', 'metres');
  for (const [size, words] of OF_A_METRE) if (Math.abs(metres / size - 1) < 0.005) return words;
  if (metres >= 0.009995) return many(metres * 1e2, 'a centimetre', 'centimetres');
  if (metres >= 0.0009995) return many(metres * 1e3, 'a millimetre', 'millimetres');
  return partOfAMillimetre(metres * 1e3);
}

/** Smaller than a millimetre nobody has a feeling for the units, so it is said as a part of one. */
function partOfAMillimetre(millimetres: number): string {
  let power = Math.ceil(-Math.log10(millimetres) - 1e-9);
  let digit = Math.round(millimetres * 10 ** power);
  if (digit === 10) {
    digit = 1;
    power--;
  }
  const part = PARTS[power];
  if (part === undefined) return 'too small to say';
  if (power === 0) return 'a millimetre';
  return digit === 1 ? `a ${part} of a millimetre` : `${count(digit)} ${part}s of a millimetre`;
}
