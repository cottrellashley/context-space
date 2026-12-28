/**
 * The young Moon: first a ball of molten rock, then a crust that closes over it, while stones of all sizes fall on it, and
 * later while lava fills its low ground.
 *
 * Every crater is on a list, with its age. What the ground was like was worked out from that list for a row of dates, and for
 * each place it is known when it turned from one date's ground to the next's. So each crater is there from its own day on,
 * and any date can be opened at once. The maps are coarse. What is fine comes from the pen: each rim is a few strokes, and
 * for every part of it the list knows which later blow broke it.
 */
import { form, type MomentText, moment, SECONDS, secondsBetween } from '@hkp/contract';
import blows from './blows.wgsl?raw';
import ground from './ground.wgsl?raw';
import rims from './rims.wgsl?raw';

/** The most that a record may hold: blows, strokes of their rims, and places along those strokes. */
const BLOWS = 16_437;
const RIMS = 24_315;
const PLACES = RIMS * 9;

const TODAY = moment('0 Ma');

/** From 1 to 0 while years go from one number to the other, by powers of ten. */
const left = (years: number, from: number, to: number): number => {
  const t = Math.min(1, Math.max(0, Math.log(years / from) / Math.log(to / from)));
  return 1 - t * t * (3 - 2 * t);
};

export default form({
  id: 'moon-blows',
  about: 'The face of the Moon while it was struck, and while lava filled its low ground.',
  draws: ['moon-blows'],
  asks: {
    relief: { about: 'How many times too high the ground is drawn', usual: 2.6 },
    bare: { about: 'How long it was before a crust swam on the molten rock', unit: 'years', usual: 1000 },
    hard: {
      about: 'When a crust had closed over the molten rock',
      unit: 'million years ago',
      usual: 4360,
    },
  },
  gives: {
    /** How many million years ago it is. */
    age: 'f32',
    relief: 'f32',
    /** How much hotter it still is than rock that has just melted, how much of its face has no crust, and how wide the cracks in
     * the crust are. Each from 1 to 0. */
    fresh: 'f32',
    bare: 'f32',
    heat: 'f32',
    /** When a crust had closed over it, in million years ago. */
    hard: 'f32',
  },
  state: ({ when }, { numbers, record }) => {
    const { formed } = record.body as { formed: MomentText };
    const years = Math.max(1e-6, secondsBetween(moment(formed), when) / SECONDS);
    const age = secondsBetween(when, TODAY) / SECONDS / 1e6;
    const heat = Math.min(1, Math.max(0, (age - numbers.hard!) / 100));
    return {
      ...{ age, relief: numbers.relief!, heat: heat * heat * (3 - 2 * heat), hard: numbers.hard! },
      ...{ fresh: left(years, 0.002, 1), bare: left(years, numbers.bare! / 10, numbers.bare! * 5) },
    };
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
