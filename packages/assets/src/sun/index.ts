import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { sun } from './facts.ts';

export default asset(sun, { draw, rate: 13 });
