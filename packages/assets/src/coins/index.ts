import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { coins } from './facts.ts';

export default asset(coins, { draw });
