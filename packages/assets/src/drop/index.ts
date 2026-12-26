import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { drop } from './facts.ts';

export default asset(drop, { draw, rate: (px) => (px > 700 ? 30 : 0) });
