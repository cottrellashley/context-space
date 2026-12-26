import { asset } from '@hkp/engine';
import { drawAtom } from '../_shared/water/atom.ts';
import { OXYGEN_CLOUD } from '../_shared/water/clouds.ts';
import { oxygen } from './facts.ts';

export default asset(oxygen, {
  draw: (pen, { now, seconds, presence }) =>
    drawAtom(pen, OXYGEN_CLOUD, { cloud: now.cloud, seconds, presence }),
  rate: (px) => (px > 20 ? 30 : 0),
});
