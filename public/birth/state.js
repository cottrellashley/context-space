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

// clock is how far round things are. turned is in years and carries the planets. eddies counts lives for each octave of radius.
// Without a clock both come from the date alone.
export function state(years, clock = { turned: years, eddies: LIFE.map((l) => years / l) }) {
  const m = years / 1e6;
  const planets = BODIES.map((b) => {
    const a = fract(clock.turned / Math.pow(b.r, 1.5) + b.at / (2 * Math.PI)) * 2 * Math.PI, glow = track(b.glow, m);
    return { name: b.name, r: b.r, phase: a, stage: track(b.stage, m), glow: glow * 4e-4, pos: [b.r * Math.cos(a), b.r * Math.sin(a), 0], radius: glow > 0 ? 0.0009 : 0 };
  });
  const rings = LIFE.map((_, k) => { const x = clock.eddies[k] + k * 0.37; return [fract(x), fract(x + 0.5), seedOf(Math.floor(x), k), seedOf(Math.floor(x + 0.5) + 0.5, k + 20)]; });
  return {
    m, planets, rings,
    sun: { T: track([[0.3, 4050], [2, 4250], [5, 4350]], m), L: track([[0.3, 3.4], [1, 2.2], [2, 1.5], [5, 0.95]], m), R: track([[0.3, 0.0165], [1, 0.0125], [2, 0.0103], [5, 0.0078]], m) },
    fine: track([[0.3, 5.5], [1.5, 2.6], [2.5, 1.7], [3.4, 0.7], [4.2, 0.10], [5, 0.02]], m),
    pebbles: track([[0.3, 0.6], [2, 2.2], [3.4, 1.8], [5, 0.7]], m),
    thick: 0.030, flare: 0.25,
    inner: track([[0.3, 0.09], [2.4, 0.12], [3.0, 0.6], [3.6, 2.6], [4.2, 4.6], [5, 7]], m), innerEdge: track([[0.3, 0.2], [3, 0.35], [5, 0.5]], m),
    outer: track([[0.3, 48], [2, 42], [4, 34], [5, 28]], m), snow: track([[0.3, 4.2], [2, 2.4], [5, 1.7]], m),
  };
}
