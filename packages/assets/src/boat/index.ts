import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { boat } from './facts.ts';

export default asset(boat, { draw, rate: 16 });
