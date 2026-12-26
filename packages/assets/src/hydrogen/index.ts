import { asset } from '@hkp/engine';
import { drawAtom } from '../_shared/water/atom.ts';
import { HYDROGEN_CLOUD } from '../_shared/water/clouds.ts';
import { hydrogen } from './facts.ts';

export default asset(hydrogen, {
  draw: (pen, { now, seconds, presence }) =>
    drawAtom(pen, HYDROGEN_CLOUD, { cloud: now.cloud, seconds, presence }),
  rate: (px) => (px > 20 ? 30 : 0),
});
