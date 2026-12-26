import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { town } from './facts.ts';

export default asset(town, { draw });
