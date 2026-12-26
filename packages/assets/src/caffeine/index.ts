import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { caffeine } from './facts.ts';

export default asset(caffeine, { draw, rate: 16 });
