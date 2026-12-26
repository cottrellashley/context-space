import { asset } from '@hkp/engine';
import { drawNucleon } from '../_shared/water/nucleon.ts';
import { proton } from './facts.ts';

export default asset(proton, {
  draw: (pen, { now, seconds, turn, presence }) =>
    drawNucleon(pen, 'proton', { inside: now.inside, seconds, turn, presence }),
  rate: (px) => (px < 160 ? 30 : 0),
});
