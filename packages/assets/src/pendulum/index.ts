import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { pendulum } from './facts.ts';
import { hand } from './hand.ts';

export default asset(pendulum, { draw, hand });
