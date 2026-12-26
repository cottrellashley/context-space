import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { dna } from './facts.ts';

export default asset(dna, { draw, rate: 20 });
