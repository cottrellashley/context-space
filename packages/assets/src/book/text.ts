/**
 * What is written in the book, for whoever comes near enough to read it. It is how Euclid begins, with the first
 * thirteen of his definitions, in the words of T. L. Heath.
 *
 * Each opening is given line by line, the nine of its left page and then the nine of its right one. A great letter
 * stands beside the first four, which are short for that reason. It is not repeated here, and it is always an A.
 */
const OPENINGS = [
  [
    'point is that',
    'which has no',
    'part. A line',
    'is breadthless',
    'length. The extremities of a line',
    'are points. A straight line is a',
    'line which lies evenly with the',
    'points on itself. A surface is that',
    'which has length and breadth',

    'only. The extremities of a surface',
    'are lines. A plane surface is a',
    'surface which lies evenly with',
    'the straight lines on itself. A',
    'plane angle is the inclination to',
    'one another of two lines in a',
    'plane which meet one another',
    'and do not lie in a straight',
    'line.',
  ],
  [
    'nd when',
    'the lines',
    'containing',
    'the angle',
    'are straight, the angle is called',
    'rectilineal. When a straight line',
    'set up on a straight line makes',
    'the adjacent angles equal to one',
    'another, each of the equal angles',

    'is right, and the straight line',
    'standing on the other is called',
    'a perpendicular to that on which',
    'it stands. An obtuse angle is an',
    'angle greater than a right angle.',
    'An acute angle is an angle less',
    'than a right angle. A boundary',
    'is that which is an extremity of',
    'anything.',
  ],
];

/** The height of the type, in the units of the book. */
export const TYPE = 0.0315;

/** How wide each letter is, in shares of the height of the type. It is measured on the body type of the site. */
const WIDTHS = Object.fromEntries(
  Object.entries({
    'il.,': 0.278,
    fj: 0.306,
    ' ': 0.333,
    rst: 0.392,
    cez: 0.444,
    ago: 0.5,
    kqvxy: 0.528,
    bdhnpu: 0.556,
    wT: 0.722,
    A: 0.75,
    m: 0.833,
    W: 1.028,
  }).flatMap(([letters, width]) => [...letters].map((letter) => [letter, width])),
);
const widthOf = (text: string): number => [...text].reduce((sum, letter) => sum + WIDTHS[letter]! * TYPE, 0);

/** A word, how wide it is, and where it begins and ends as shares of the length of its line. */
export interface Word {
  readonly text: string;
  readonly wide: number;
  readonly from: number;
  readonly till: number;
}

/** The words of a line, spread out to fill it. A line with few of them is left as it is, or it would be full of holes. */
function spread(line: string, length: number): Word[] {
  const words = line.split(' ');
  const even = (length - widthOf(words.join(''))) / (words.length - 1);
  const space = even < 2.6 * widthOf(' ') ? even : widthOf(' ');
  let x = 0;
  return words.map((text) => {
    const [from, wide] = [x, widthOf(text)];
    x += wide + space;
    return { text, wide, from: from / length, till: (from + wide) / length };
  });
}

/** The words of every opening, line by line, for lines of these lengths. */
export const setIn = (lengths: readonly number[]): Word[][][] =>
  OPENINGS.map((lines) => lines.map((line, i) => spread(line, lengths[i]!)));
