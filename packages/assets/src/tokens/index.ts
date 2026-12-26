import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { tokens } from './facts.ts';

export default asset(tokens, { draw });
