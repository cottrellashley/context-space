import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { crowd } from './facts.ts';

export default asset(crowd, { draw, rate: 24 });
