/**
 * A moment, in years before TODAY. 0 is today and a larger number is older. It is never negative.
 *
 * One number covers everything from the Big Bang to last week. It cannot tell apart two moments that are both near
 * the Big Bang and less than about a minute from each other, so an asset for the first minutes keeps a clock of its own.
 */
export type Ago = number;

/** The year that 0 stands for. Fixed, so that a moment means the same thing in every file. */
export const TODAY = 2026;

/** From a calendar year. The year before AD 1 is 1 BC, which astronomers write as 0, so 753 BC is -752. */
export const fromYear = (year: number): Ago => TODAY - year;

/** To a calendar year, counted as `fromYear` counts it. */
export const toYear = (ago: Ago): number => TODAY - ago;

/** From a year BC, as it is written in a history book. */
export const fromBC = (year: number): Ago => TODAY + year - 1;

const round = (value: number, figures: number): number => {
  const step = 10 ** (Math.floor(Math.log10(Math.abs(value))) - figures + 1);
  // dividing by a whole number keeps 0.1 and the like from picking up a tail
  return step >= 1 ? Math.round(value / step) * step : Math.round(value / step) / Math.round(1 / step);
};

/** Nobody dates the time before writing by the year, so older than this is said as a number of years ago. */
const CALENDAR = 5600;
/** A year of fewer than four figures does not look like a year by itself. */
const PLAIN = 1000;

/** The moment in words, as a caption would put it: "4.54 billion years ago", "753 BC", "AD 60", "1969", "today". */
export function sayAgo(ago: Ago): string {
  if (ago < 0.5) return 'today';
  if (ago >= 1e9) return `${round(ago / 1e9, 3)} billion years ago`;
  if (ago >= 1e6) return `${round(ago / 1e6, ago >= 1e7 ? 3 : 2)} million years ago`;
  if (ago >= CALENDAR) return `${round(ago, 2).toLocaleString('en-GB')} years ago`;
  const year = Math.round(toYear(ago));
  if (year <= 0) return `${1 - year} BC`;
  return year < PLAIN ? `AD ${year}` : String(year);
}
