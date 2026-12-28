/**
 * The Earth after the great impact: rock vapour, then molten rock under steam, then a sea under clouds.
 *
 * It turns once in a few hours. When days go by too quickly to be seen, only what goes all the way round is left, so the
 * clouds draw out into bands.
 */
import { DAYS, form, type MomentText, moment, SECONDS, secondsBetween } from '@hkp/contract';
import face from './face.wgsl?raw';

/** From 0 to 1 while years go from one number to the other, by powers of ten. */
const gone = (years: number, from: number, to: number): number => {
  const t = Math.min(1, Math.max(0, Math.log(years / from) / Math.log(to / from)));
  return t * t * (3 - 2 * t);
};

export default form({
  id: 'young-earth',
  about: 'A world that was melted by a great impact, while it cools, gathers clouds and gets a sea.',
  draws: ['young-earth'],
  asks: {
    vapour: { about: 'How long hot rock vapour lay all round it', unit: 'years', usual: 1000 },
    molten: { about: 'How long its face stayed molten', unit: 'years', usual: 2e6 },
    cooled: { about: 'How long the sea stayed hot', unit: 'years', usual: 3e7 },
    day: { about: 'How long a day was', unit: 'hours', usual: 5 },
    land: { about: 'How much of it stood above the sea', usual: 0.03, least: 0, most: 1 },
  },
  gives: {
    vapour: 'f32',
    molten: 'f32',
    hot: 'f32',
    land: 'f32',
    /** How much of a turn goes by in one picture, 0 to 1. */
    smear: 'f32',
    /** How much it bulges, because it turns so quickly. */
    bulge: 'f32',
  },
  state: ({ when, shutter }, { numbers, record }) => {
    const struck = moment((record.body as { struck: MomentText }).struck);
    const years = Math.max(1e-6, secondsBetween(struck, when) / SECONDS);
    return {
      vapour: 1 - gone(years, numbers.vapour! / 2, numbers.vapour! * 2),
      molten: 1 - gone(years, numbers.molten! / 2, numbers.molten! * 1.6),
      hot: 1 - gone(years, numbers.molten! * 2, numbers.cooled!),
      land: numbers.land!,
      smear: Math.min(1, ((shutter * DAYS * 24) / numbers.day!) * 2),
      bulge: 0.06 * (1 - 0.85 * gone(years, 1e5, 1e9)),
    };
  },
  parts: [{ draw: 'solid', shape: { ball: 96 }, shader: face }],
});
