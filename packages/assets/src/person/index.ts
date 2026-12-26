import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { person } from './facts.ts';

export default asset(person, { draw, rate: 24 });
