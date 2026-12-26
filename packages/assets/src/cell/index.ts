import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { cell } from './facts.ts';

export default asset(cell, { draw, rate: 13 });
