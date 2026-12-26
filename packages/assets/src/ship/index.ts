import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { ship } from './facts.ts';

export default asset(ship, { draw, rate: 16 });
