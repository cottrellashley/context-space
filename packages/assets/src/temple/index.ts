import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { temple } from './facts.ts';

export default asset(temple, { draw });
