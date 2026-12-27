import { form, type Now, yearOf } from '@hkp/contract';
import grain from '../earth/grain.wgsl?raw';
import cover from './cover.wgsl?raw';
import grown from './grown.wgsl?raw';
import land from './land.wgsl?raw';
import { seasonOf } from './seasons.ts';

const share = (what: string) => ({ about: `How much of the land is ${what}, 0 to 1`, least: 0, most: 1 });

/**
 * From when to when the land looks the same, in years: a week, as far as anybody can see. When whole years go by quicker
 * than the eye can follow, it is some years, and what is seen is their mean.
 */
const held = ({ when, shutter }: Now): readonly [from: number, until: number] => {
  const long = shutter > 0.5 ? 4 : 1 / 52;
  const from = Math.floor(yearOf(when) / long) * long;
  return [from, from + long];
};

export default form({
  id: 'land',
  about: 'Dry ground: woods, scrub, olives, fields and open land, as they were at a date and in a season.',
  draws: ['land'],
  asks: {
    woods: share('under trees'),
    scrub: share('under shrubs'),
    olives: { ...share('planted with olives'), usual: 0 },
    fields: { ...share('ploughed for corn, half of it at rest'), usual: 0 },
  },
  gives: {
    ...{ woods: 'f32', scrub: 'f32', olives: 'f32', fields: 'f32' },
    ...{ herbs: 'vec3f', odd: 'f32', corn: 'vec4f', today: 'f32' },
  },
  state: (now, { numbers }) => {
    const [from, to] = held(now);
    const { herbs, corn, odd } = seasonOf(from, to);
    const { woods, scrub, olives, fields } = numbers as Record<
      'woods' | 'scrub' | 'olives' | 'fields',
      number
    >;
    // the measured picture was taken in our own time
    const t = Math.min(1, Math.max(0, ((from + to) / 2 - 1955) / 50));
    return {
      ...{ woods, scrub, olives, fields },
      ...{ herbs: herbs.slice(0, 3), corn, odd, today: t * t * (3 - 2 * t) },
    };
  },
  holds: held,
  maps: { rise: { of: 'height', usual: 0 }, tint: { of: 'colour', usual: [0.4, 0.35, 0.25, 1] } },
  parts: [{ draw: 'ground', between: [-450, 9000], shader: [grain, cover, grown, land].join('\n') }],
});
