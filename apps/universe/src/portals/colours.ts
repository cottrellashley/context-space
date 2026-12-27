/** The colours of a kind of land, on paper and on the board. A second one makes stripes with the first. */
export type Colours = readonly [paper: string, board: string, paperToo?: string, boardToo?: string];

/** They have to be told from each other, and to leave a name in ink readable that lies over them. */
export const COLOURS: Readonly<Record<string, Colours>> = {
  monarchy: ['#f2c45f', '#94691a'],
  republic: ['#a5dcc4', '#3f8f78'],
  democracy: ['#7fa9ea', '#3463ad'],
  'one-party-rule': ['#e47c67', '#a63c2c'],
  'military-rule': ['#a39b62', '#5f5a2e', '#c9c394', '#45421f'],
  autocracy: ['#c3a0ea', '#75509f'],
  'colonial-rule': ['#fdfdfb', '#1e2725', '#c4c1b8', '#59655f'],

  civil: ['#7fa9ea', '#3463ad'],
  common: ['#ee9a74', '#b0552f'],
  islamic: ['#96cc8f', '#3f8242'],
  chinese: ['#f5d777', '#98761a'],
  hindu: ['#e0a3d2', '#97508a'],
  socialist: ['#c65b57', '#7e2a2a'],

  // one colour that gets darker, or on the board lighter, with how much there is
  least: ['#e9f3e6', '#1f4030'],
  little: ['#c5e2c1', '#2f5740'],
  some: ['#97cb97', '#3a7852'],
  much: ['#62ad72', '#4f9c69'],
  most: ['#378a52', '#74c089'],
};
/** Land of which nothing is written down. */
export const BLANK: Colours = ['#eeeee8', '#454c4a'];

type Rgb = readonly [r: number, g: number, b: number];
const rgb = (s: string): Rgb =>
  [1, 3, 5].map((i) => Number.parseInt(s.slice(i, i + 2), 16)) as unknown as Rgb;
const PAPER = ['#fdfdfb', '#1e2725'] as const;
/** The two colours of a kind, moved towards the page by a share from 0 to 1. */
export function pairOf(colours: Colours, dark: boolean, faint = 0): readonly [Rgb, Rgb] {
  const side = dark ? 1 : 0;
  const page = rgb(PAPER[side]);
  const one = rgb(colours[side]);
  const two = rgb(colours[dark ? 3 : 2] ?? colours[side]);
  const move = (c: Rgb): Rgb => c.map((v, i) => Math.round(v + (page[i]! - v) * faint)) as unknown as Rgb;
  return [move(one), move(two)];
}
export const css = ([r, g, b]: Rgb): string => `rgb(${r} ${g} ${b})`;
