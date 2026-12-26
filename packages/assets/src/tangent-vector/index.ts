import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { tangentVector } from './facts.ts';
import { hand } from './hand.ts';

export default asset(tangentVector, { draw, hand });
