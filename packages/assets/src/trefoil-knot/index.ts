import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { trefoilKnot } from './facts.ts';

export default asset(trefoilKnot, { draw, rate: 20 });
