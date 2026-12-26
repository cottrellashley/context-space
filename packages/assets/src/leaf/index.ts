import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { leaf } from './facts.ts';

export default asset(leaf, { draw, rate: 13 });
