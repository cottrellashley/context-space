import { type Form, form } from '@hkp/contract';
import air from './air.wgsl?raw';
import between from './between.wgsl?raw';
import gases from './gases.wgsl?raw';
import many from './many.wgsl?raw';
import reach from './reach.wgsl?raw';
import round from './round.wgsl?raw';
import thin from './thin.wgsl?raw';

/**
 * The tables and the functions belong together. A form that has air, such as the Earth, takes `pictures`, `steps` and
 * `gives` from here and lists a part `{ draw: 'air', top, shader }`.
 */
export const pictures = {
  /** How much light is left after the way out of the air, for a height and a direction. */
  thin: { size: [256, 64], format: 'rgba16float', step: true },
  /** Light that was scattered more than once, for a height of the Sun and a height above the ground. */
  many: { size: [32, 32], format: 'rgba16float', step: true },
  /** The light of the whole sky on a wall that faces up, one that faces the Sun's side, and one that faces away. */
  round_sky: { size: [64, 16, 3], shape: 'stack', format: 'rgba16float', step: true },
} as const satisfies Form['pictures'];

export const steps = [
  { fills: 'thin', shader: gases + thin, when: 'state' },
  { fills: 'many', shader: gases + reach + many, when: 'state' },
  { fills: 'round_sky', shader: gases + reach + between + round, when: 'state' },
] as const satisfies Form['steps'];

export const shader = gases + reach + between + air;

/** Kilometres, and shares lost in each kilometre for red, green and blue. */
export const gives = {
  radius: 'f32',
  high: 'f32',
  gas_high: 'f32',
  haze_high: 'f32',
  haze_white: 'f32',
  haze_forward: 'f32',
  gas: 'vec3f',
  haze: 'vec3f',
  ozone: 'vec3f',
  ground: 'vec3f',
} as const satisfies Form['gives'];

export const asks = {
  air: { about: 'How much gas there is, next to the Earth of today', usual: 1, least: 0 },
  haze: { about: 'How much dust, salt and droplets, next to clean air over the sea', usual: 1, least: 0 },
  ozone: { about: 'How much ozone, next to today', usual: 1, least: 0 },
} as const satisfies Form['asks'];

/** What the shaders read, for a globe with so many metres to its radius. */
export const state = (n: { air: number; haze: number; ozone: number }, radius: number) => ({
  radius: radius / 1000,
  high: 100,
  gas_high: 8,
  haze_high: 1.2,
  haze_white: 0.92,
  haze_forward: 0.78,
  // Rayleigh scattering of air at sea level, for the red, green and blue of Rec. 709
  gas: [0.005802 * n.air, 0.013558 * n.air, 0.0331 * n.air],
  haze: [0.0042 * n.haze, 0.00435 * n.haze, 0.0046 * n.haze],
  ozone: [0.00065 * n.ozone, 0.001881 * n.ozone, 0.000085 * n.ozone],
  ground: [0.07, 0.075, 0.08],
});

export default form({
  id: 'air',
  about: 'The air round a globe, with the light in it.',
  asks,
  gives,
  state: (_now, the) => state(the.numbers as { air: number; haze: number; ozone: number }, the.radius),
  pictures,
  steps,
  parts: [],
});
