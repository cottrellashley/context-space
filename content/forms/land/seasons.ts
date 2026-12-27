/** What the year does to herbs and corn round the Mediterranean, where winter is green and summer is dry. */

/** Red, green and blue, and how much of the ground it hides. */
type Shade = readonly [r: number, g: number, b: number, cover: number];
/** Days of the year, each with what is seen then. */
type Year = readonly (readonly [day: number, shade: Shade])[];

/** Wild grass and herbs. They come up after the first rain of autumn, flower in March and April, and are dry by June. */
const HERBS: Year = [
  [15, [0.12, 0.165, 0.055, 1]],
  [85, [0.15, 0.215, 0.065, 1]],
  [115, [0.2, 0.225, 0.075, 1]],
  [150, [0.36, 0.305, 0.14, 1]],
  [195, [0.43, 0.345, 0.185, 1]],
  [270, [0.4, 0.325, 0.2, 1]],
  [310, [0.23, 0.215, 0.105, 1]],
];

/** Barley and wheat. They are sown with the first rain, green all winter, ripe in May and cut by the middle of June. */
const CORN: Year = [
  [15, [0.12, 0.185, 0.05, 0.5]],
  [80, [0.1, 0.195, 0.04, 0.95]],
  [115, [0.17, 0.24, 0.055, 0.97]],
  [140, [0.5, 0.37, 0.135, 0.97]],
  [158, [0.55, 0.405, 0.16, 0.97]],
  [172, [0.5, 0.405, 0.225, 0.68]],
  [270, [0.42, 0.35, 0.215, 0.45]],
  [300, [0.3, 0.25, 0.15, 0.05]],
  [330, [0.14, 0.19, 0.06, 0.12]],
];

const DAYS = 365;

/** The shade at a time of the year, 0 to 1. The end of December goes on into January. */
export const inSeason = (year: Year, time: number): Shade => {
  const day = (time - Math.floor(time)) * DAYS;
  const next = year.findIndex(([d]) => d > day);
  const [to, b] = year[next < 0 ? 0 : next]!;
  const [from, a] = year.at((next < 0 ? 0 : next) - 1)!;
  const wide = (to - from + DAYS) % DAYS;
  const t = ((day - from + DAYS) % DAYS) / wide;
  const ease = t * t * (3 - 2 * t);
  return a.map((x, i) => x + (b[i]! - x) * ease) as unknown as Shade;
};

/** The day on which the farming year begins, when the plots change over. It takes the ploughs some weeks. */
const PLOUGHED = 290 / DAYS;
const WEEKS = 40 / DAYS;

/** Half of the plots carry corn in odd years, and the other half in even ones. This is the share of the first half, 0 or 1. */
const odd = (time: number): number => {
  const t = time - PLOUGHED;
  const whole = Math.floor(t);
  const now = Math.abs(whole % 2);
  const into = Math.min(1, (t - whole) / WEEKS);
  return 1 - now + (2 * now - 1) * (into * into * (3 - 2 * into));
};

export interface Season {
  readonly herbs: Shade;
  readonly corn: Shade;
  /** How far the first half of the plots carries corn, and the other half rests. */
  readonly odd: number;
}

/**
 * What is seen in a stretch of time, in years. When a season goes by quicker than the eye can follow, it is the mean, and
 * after two years nothing is left but the mean.
 */
export const seasonOf = (from: number, to: number): Season => {
  const wide = Math.min(to - from, 2);
  const many = wide < 0.01 ? 1 : 24;
  const all = Array.from({ length: many }, (_, i) => (from + to) / 2 + wide * ((i + 0.5) / many - 0.5));
  const mean = (year: Year): Shade => {
    const shades = all.map((t) => inSeason(year, t));
    const cover = shades.reduce((sum, s) => sum + s[3], 0) / many;
    // a colour counts for as much of the ground as it hides
    const of = (k: number) => shades.reduce((sum, s) => sum + s[k]! * s[3], 0) / many / Math.max(cover, 1e-6);
    return [of(0), of(1), of(2), cover];
  };
  return { herbs: mean(HERBS), corn: mean(CORN), odd: all.reduce((sum, t) => sum + odd(t), 0) / many };
};
