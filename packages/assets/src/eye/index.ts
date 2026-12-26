import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { eye } from './facts.ts';

export default asset(eye, { draw, rate: 24 });
