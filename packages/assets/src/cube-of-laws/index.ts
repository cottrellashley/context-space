import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { cubeOfLaws } from './facts.ts';

export default asset(cubeOfLaws, { draw, rate: 30 });
