import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { handprint } from './facts.ts';

export default asset(handprint, { draw });
