/**
 * The young Moon while stones of all sizes fell on it, and later while lava filled its low ground.
 *
 * Every crater is on a list, with its age. What the ground was like was worked out from that list for a row of dates, and for
 * each place it is known when it turned from one date's ground to the next's. So each crater is there from its own day on,
 * and any date can be opened at once. The maps are coarse. What is fine comes from the pen: each rim is a few strokes, and
 * for every part of it the list knows which later blow broke it.
 */
import { form, moment, SECONDS, secondsBetween } from '@hkp/contract';
import blows from './blows.wgsl?raw';
import ground from './ground.wgsl?raw';
import rims from './rims.wgsl?raw';

/** The most that a record may hold: blows, strokes of their rims, and places along those strokes. */
const BLOWS = 16_437;
const RIMS = 24_315;
const PLACES = RIMS * 9;

const TODAY = moment('0 Ma');

export default form({
  id: 'moon-blows',
  about: 'The face of the Moon while it was struck, and while lava filled its low ground.',
  draws: ['moon-blows'],
  asks: {
    relief: { about: 'How many times too high the ground is drawn', usual: 2.6 },
    hard: {
      about: 'When a crust had closed over the molten rock',
      unit: 'million years ago',
      usual: 4400,
    },
  },
  gives: {
    /** How many million years ago it is. */
    age: 'f32',
    relief: 'f32',
    /** How much of the face is still molten, 1 to 0. */
    heat: 'f32',
  },
  state: ({ when }, { numbers }) => {
    const age = secondsBetween(when, TODAY) / SECONDS / 1e6;
    const heat = Math.min(1, Math.max(0, (age - numbers.hard!) / 100));
    return { age, relief: numbers.relief!, heat: heat * heat * (3 - 2 * heat) };
  },
  maps: {
    rise: { of: 'height', usual: 0, since: 'since' },
    lava: { of: 'lava', usual: 0, since: 'since' },
  },
  lists: {
    blows: { from: 'blows', of: 'vec4u', count: BLOWS },
    rims: { from: 'rims', of: 'vec2u', count: RIMS },
    places: { from: 'places', of: 'u32', count: PLACES },
  },
  parts: [
    { draw: 'ground', between: [-16_000, 16_000], shader: blows + ground },
    { draw: 'lines', count: RIMS, pieces: 16, shader: blows + rims },
  ],
});
