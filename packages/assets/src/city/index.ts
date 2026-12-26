import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { city } from './facts.ts';

export default asset(city, { draw });
