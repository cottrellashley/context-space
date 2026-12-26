import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { ant } from './facts.ts';

export default asset(ant, { draw, rate: 24 });
