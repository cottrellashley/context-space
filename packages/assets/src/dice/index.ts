import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { dice } from './facts.ts';

export default asset(dice, { draw });
