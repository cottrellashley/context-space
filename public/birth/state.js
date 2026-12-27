// What the disc is like at a date. A pure lookup: the date goes in and the numbers the shaders read come out.
// Dates are years after the first solids (4,568.4 million years ago, with 4,567.3 as the older rival figure).

export const FIRST_SOLIDS = { best: 4568.42e6, spread: 0.24e6, rival: 4567.30e6 };
export const SPAN = [0.3e6, 5.0e6];

const lerp = (a, b, f) => a + (b - a) * f;
const smooth = (a, b, x) => { const f = Math.min(1, Math.max(0, (x - a) / (b - a))); return f * f * (3 - 2 * f); };
function track(keys, x) {                              // [[date in millions of years, value], ...]
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (x < keys[i][0]) { const f = (x - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]); return lerp(keys[i - 1][1], keys[i][1], f * f * (3 - 2 * f)); }
  return keys[keys.length - 1][1];
}
// Masses are stages of the bake: 1 is 20 Earths, 2 is 100 and 3 is 330.
const BODIES = [
  { name: 'Jupiter', r: 5.4, at: 0.7, stage: [[0.4, 0], [1.0, 1], [1.5, 1.05], [1.8, 2], [2.2, 3]], glow: [[1.5, 0], [2.0, 1], [5, 0.25]] },
  { name: 'Saturn', r: 9.6, at: 3.9, stage: [[0.8, 0], [1.8, 1], [2.4, 1.1], [3.0, 2]], glow: [[2.3, 0], [2.9, 0.4], [5, 0.1]] },
  { name: 'Uranus', r: 15.2, at: 5.6, stage: [[1.0, 0], [3.0, 0.8]], glow: [[1, 0], [5, 0]] },
  { name: 'Neptune', r: 23.0, at: 2.0, stage: [[1.0, 0], [3.4, 0.9]], glow: [[1, 0], [5, 0]] },
];
const fract = (x) => x - Math.floor(x);
const seedOf = (n, k) => fract(Math.sin((n % 100003) * 12.9898 + k * 78.233) * 43758.5453);

// How long the eddies of each octave of radius live, in years: 0.62 of a turn round the Sun.
export const LIFE = Array.from({ length: 12 }, (_, k) => 0.62 * Math.pow(2, 1.5 * (k - 4)));

const SEEN = 7;                     // seconds that an eddy has to last, to be followed by eye
const LONG = 5e6;                   // years that an eddy lasts while the ages run past, when true ones are a blur

// going.pace is how many years go by in a second, going.rest how many would if nobody touched the date, and going.shutter how
// many seconds this one picture covers. The same date and pace always give the same answer, whichever way they were reached.
// Planets stand at their true angle. What moves too fast is given as the arc it covers, for the picture to spread it out.
// Eddies have no true angle, since nobody knows where one was. So where they would be too quick they are slowed by whole
// doublings, and while the ages run past others take their place that belong to the age.
export function state(years, going = { pace: 0.28, rest: 0.28, shutter: 0, back: false }) {
  const m = years / 1e6, pace = Math.abs(going.pace), covers = pace * going.shutter;
  const planets = BODIES.map((b) => {
    const period = Math.pow(b.r, 1.5), a = fract(years / period + b.at / (2 * Math.PI)) * 2 * Math.PI, glow = track(b.glow, m);
    return { name: b.name, r: b.r, phase: a, arc: covers / period, stage: track(b.stage, m), glow: glow * 4e-4, pos: [b.r * Math.cos(a), b.r * Math.sin(a), 0], radius: glow > 0 ? 0.0009 : 0 };
  });
  const ages = smooth(Math.log(going.rest * 4), Math.log(going.rest * 4000), Math.log(Math.max(pace, 1e-9)));
  const fast = smooth(Math.log(going.rest * 1.6), Math.log(going.rest * 12), Math.log(Math.max(pace, 1e-9)));
  const two = (x, k, s) => [fract(x), fract(x + 0.5), seedOf(Math.floor(x), k + s), seedOf(Math.floor(x + 0.5) + 0.5, k + s + 20)];
  const rings = [[], [], []], weight = [];
  LIFE.forEach((l, k) => {
    const x = Math.max(0, Math.log2(going.rest * SEEN / l)), n = Math.floor(x), t = Math.max(0, (x - n - 0.75) * 4), mix = t * t * (3 - 2 * t), at = k * 0.37;
    rings[0].push(two(years / (l * 2 ** n) + at, k, n * 40)); rings[1].push(two(years / (l * 2 ** (n + 1)) + at, k, (n + 1) * 40)); rings[2].push(two(years / LONG + at, k, 7));
    const w = [(1 - ages) * (1 - mix), (1 - ages) * mix, ages]; weight.push([...w, (w[0] + w[1] / 2) / 2 ** n + w[2] * l / LONG]);      // last: how many years they seem to go on for each one that goes by
  });
  return {
    m, planets, rings: rings.flat(), weight, ages, fast,
    sun: { T: track([[0.3, 4050], [2, 4250], [5, 4350]], m), L: track([[0.3, 3.4], [1, 2.2], [2, 1.5], [5, 0.95]], m), R: track([[0.3, 0.0165], [1, 0.0125], [2, 0.0103], [5, 0.0078]], m) },
    fine: track([[0.3, 5.5], [1.5, 2.6], [2.5, 1.7], [3.4, 0.7], [4.2, 0.10], [5, 0.02]], m),
    pebbles: track([[0.3, 0.6], [2, 2.2], [3.4, 1.8], [5, 0.7]], m),
    thick: 0.030, flare: 0.25,
    inner: track([[0.3, 0.09], [2.4, 0.12], [3.0, 0.6], [3.6, 2.6], [4.2, 4.6], [5, 7]], m), innerEdge: track([[0.3, 0.2], [3, 0.35], [5, 0.5]], m),
    outer: track([[0.3, 48], [2, 42], [4, 34], [5, 28]], m), snow: track([[0.3, 4.2], [2, 2.4], [5, 1.7]], m),
  };
}
