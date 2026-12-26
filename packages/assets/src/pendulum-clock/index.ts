import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { pendulumClock } from './facts.ts';

export default asset(pendulumClock, { draw, rate: 30 });
