import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { bubbleChamber } from './facts.ts';

export default asset(bubbleChamber, { draw, rate: 30 });
