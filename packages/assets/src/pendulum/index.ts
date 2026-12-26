import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { pendulum } from './facts.ts';

export default asset(pendulum, { draw, rate: 60 });
