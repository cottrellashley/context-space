import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { lorenzAttractor } from './facts.ts';

export default asset(lorenzAttractor, { draw, rate: 24 });
