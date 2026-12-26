import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { sumOverHistories } from './facts.ts';

export default asset(sumOverHistories, { draw, rate: 24 });
