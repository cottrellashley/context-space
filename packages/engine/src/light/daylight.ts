import type { Vec3 } from '@hkp/contract';
import type { Daylight } from '../draw/painter.ts';
import { clamp, eased } from '../maths.ts';

/**
 * The light on open ground beneath the air of the Earth, from how high the Sun stands. It holds good for clear air at the
 * height of the sea. Where a globe has a form for its air, that says it better, and this is not asked.
 *
 * How much the air takes and throws about: H. A. Miller and others give one eighth for red, a quarter for green and half
 * for blue with the Sun at the horizon's usual haze. The numbers here follow Rayleigh's law and a thin haze.
 */
const THROWN: Vec3 = [0.049, 0.098, 0.217]; // straight down through clear air, for red, green and blue
const HAZE: Vec3 = [0.082, 0.1, 0.128];

/** How many times more air a beam goes through than one that comes straight down (F. Kasten and A. Young, 1989). */
const airIn = (degrees: number): number =>
  1 / (Math.sin((degrees * Math.PI) / 180) + 0.505_72 * (degrees + 6.079_95) ** -1.6364);

export const daylight = (sun: Vec3): Daylight => {
  const high = clamp(sun[2], -1, 1);
  const degrees = (Math.asin(high) * 180) / Math.PI;
  const air = airIn(Math.max(degrees, -1));
  // the lower edge of the Sun goes down first, and the upper one half a degree later
  const up = eased(-0.9, 0.4, degrees);
  const sunlight = THROWN.map((t, i) => up * Math.exp(-(t + HAZE[i]!) * air)) as unknown as Vec3;
  // what is thrown out of the beam comes down from the sky, about half of what the air throws, and most of what haze does
  const lit = Math.max(high, 0);
  const dusk = duskOf(degrees);
  const sky = THROWN.map((t, i) => {
    const day = lit * (0.5 * (1 - Math.exp(-t * air)) + 0.7 * (1 - Math.exp(-HAZE[i]! * air)));
    return Math.max(day, dusk * [0.75, 0.95, 1.5][i]!);
  }) as unknown as Vec3;
  const level = sunlight.map((v, i) => v * lit + sky[i]!);
  const grey = level[0]! * 0.2126 + level[1]! * 0.7152 + level[2]! * 0.0722;
  // an eye opens as it gets dark, but not all the way
  const exposure = 1.74 * (0.8 / Math.max(grey, 1e-7)) ** 0.82;
  return { sun, sunlight, sky, exposure, night: eased(-3, -9, degrees) };
};

/** The light of the sky after the Sun has gone, on level ground: a tenth is left for every 2.5 degrees or so. */
const duskOf = (degrees: number): number => {
  const down = clamp(-degrees, 0, 18);
  // measured in the open: about 0.6 klx at sunset, 3 lx at 6 degrees below, 0.008 lx at 12 and 0.0006 lx at 18
  const keys = [
    [0, 5e-3],
    [6, 2.6e-5],
    [12, 6.5e-8],
    [18, 5e-9],
  ] as const;
  const i = Math.min(2, Math.floor(down / 6));
  const [[a, x], [b, y]] = [keys[i]!, keys[i + 1]!];
  const night = 2e-6; // a sky full of stars and what the Moon leaves in it, made brighter than it is
  return Math.max(night, degrees > 0 ? 5e-3 : x * (y / x) ** ((down - a) / (b - a)));
};
