import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { violin } from './facts.ts';

export default asset(violin, { draw, rate: 13 });
