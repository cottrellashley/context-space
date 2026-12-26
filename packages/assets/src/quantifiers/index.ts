import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { quantifiers } from './facts.ts';

export default asset(quantifiers, { draw });
