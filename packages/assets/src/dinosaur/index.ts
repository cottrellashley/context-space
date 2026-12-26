import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { dinosaur } from './facts.ts';

export default asset(dinosaur, { draw, rate: 24 });
