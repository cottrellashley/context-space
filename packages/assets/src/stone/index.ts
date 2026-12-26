import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { stone } from './facts.ts';

export default asset(stone, { draw });
