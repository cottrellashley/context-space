import { asset } from '@hkp/engine';
import { drawNucleon } from '../_shared/water/nucleon.ts';
import { neutron } from './facts.ts';

export default asset(neutron, {
  draw: (pen, { now, seconds, turn, presence }) =>
    drawNucleon(pen, 'neutron', { inside: now.inside, seconds, turn, presence }),
  rate: (px) => (px < 160 ? 30 : 0),
});
