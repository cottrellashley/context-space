/**
 * How high waves of each length are, for a wind. This is the spectrum of Elfouhaily and others, "A unified directional
 * spectrum for long and short wind-driven waves", 1997. It holds from swell down to ripples of a centimetre, and gives
 * the right steepness, which is what makes the glitter of the Sun as wide as it should be.
 */
export const SIDE = 256;

/** The width in metres of each of the three patches of sea that are laid over each other. */
export const PATCHES = [397, 61, 11] as const;
/** The shortest wave that each patch holds, in metres. The next patch goes on from there. */
export const SHORTEST = [12, 2, 0.12] as const;

const G = 9.81;
const KM = 370;

/** How fast a wave with `k` radians in a metre goes up and down. Rounded so that all repeat after 4,096 seconds. */
export function beatOf(k: number): number {
  const w = Math.sqrt(G * k * (1 + (k / KM) ** 2));
  const least = (2 * Math.PI) / 4096;
  return Math.round(w / least) * least;
}

function height(k: number, aside: number, wind: number, age: number): number {
  const speed = (n: number) => Math.sqrt((G / n) * (1 + (n / KM) ** 2));
  const k0 = G / wind ** 2;
  const kp = k0 * age ** 2;
  const c = speed(k);
  const cp = speed(kp);
  const drag = Math.sqrt(0.00144) * wind * 0.9;
  const long = Math.exp(-1.25 * (kp / k) ** 2);
  const s = 0.08 * (1 + 4 * age ** -3);
  const gamma = age < 1 ? 1.7 : 1.7 + 6 * Math.log10(age);
  const peak = gamma ** Math.exp(-((Math.sqrt(k / kp) - 1) ** 2) / (2 * s * s));
  const low =
    0.5 *
    0.006 *
    Math.sqrt(age) *
    (cp / c) *
    long *
    peak *
    Math.exp((-age / Math.sqrt(10)) * (Math.sqrt(k / kp) - 1));
  const cm = 0.23;
  const am = 0.01 * (drag < cm ? 1 + Math.log(drag / cm) : 1 + 3 * Math.log(drag / cm));
  const high = 0.5 * Math.max(am, 0) * (cm / c) * long * peak * Math.exp(-0.25 * (k / KM - 1) ** 2);
  const spread = Math.tanh(Math.log(2) / 4 + 4 * (c / cp) ** 2.5 + 0.13 * (drag / cm) * (cm / c) ** 2.5);
  return Math.max(0, ((low + high) * (1 + spread * Math.cos(2 * aside))) / (2 * Math.PI * k ** 4));
}

/** The same numbers every time. */
function chance(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Waves {
  /** For each patch and each wave: two parts of its height, then the same for the wave that runs the other way. */
  first: Float32Array<ArrayBuffer>;
  /** How often each wave goes up and down, in radians a second. */
  beats: Float32Array<ArrayBuffer>;
  /** The mean square of the slope that each patch holds, and last of what is finer than all of them. */
  steep: [number, number, number, number];
  /** Four times the usual height above the middle: what a sailor would call the height of the waves. */
  high: number;
}

/** `towards` is where the wind blows to, in radians from east, turning to the north. */
export function waves(wind: number, towards: number, age = 1.6): Waves {
  const first = new Float32Array(PATCHES.length * SIDE * SIDE * 4);
  const beats = new Float32Array(PATCHES.length * SIDE * SIDE);
  const steep: Waves['steep'] = [0, 0, 0, 0];
  let square = 0;
  PATCHES.forEach((wide, p) => {
    const random = chance(1000 + p);
    const step = (2 * Math.PI) / wide;
    const least = p === 0 ? 0 : (2 * Math.PI) / SHORTEST[p - 1]!;
    const most = (2 * Math.PI) / SHORTEST[p]!;
    const half = new Float32Array(SIDE * SIDE * 2);
    for (let y = 0; y < SIDE; y++)
      for (let x = 0; x < SIDE; x++) {
        const kx = (x < SIDE / 2 ? x : x - SIDE) * step;
        const ky = (y < SIDE / 2 ? y : y - SIDE) * step;
        const k = Math.hypot(kx, ky);
        const i = y * SIDE + x;
        const r = Math.sqrt(-2 * Math.log(Math.max(random(), 1e-9)));
        const a = 2 * Math.PI * random();
        beats[p * SIDE * SIDE + i] = beatOf(k);
        if (k < least || k >= most || k === 0) continue;
        const aside = Math.atan2(ky, kx) - towards;
        // waves that run against the wind are nearly gone
        const with_ = Math.cos(aside) > 0 ? 1 : 0.12;
        const s = height(k, aside, wind, age) * step * step * with_ * 1.8;
        const h = Math.sqrt(s / 2);
        half[i * 2] = r * Math.cos(a) * h * Math.SQRT1_2;
        half[i * 2 + 1] = r * Math.sin(a) * h * Math.SQRT1_2;
        steep[p]! += s * k * k;
        square += s;
      }
    for (let y = 0; y < SIDE; y++)
      for (let x = 0; x < SIDE; x++) {
        const i = y * SIDE + x;
        const j = ((SIDE - y) % SIDE) * SIDE + ((SIDE - x) % SIDE);
        first.set(
          [half[i * 2]!, half[i * 2 + 1]!, half[j * 2]!, -half[j * 2 + 1]!],
          (p * SIDE * SIDE + i) * 4,
        );
      }
  });
  // Cox and Munk measured the whole steepness from photographs of the Sun on the sea
  const whole = 0.003 + 0.00512 * wind;
  steep[3] = Math.max(0.002, whole - steep[0] - steep[1] - steep[2]);
  return { first, beats, steep, high: 4 * Math.sqrt(square) };
}
