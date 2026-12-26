import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { computerChip } from './facts.ts';

export default asset(computerChip, { draw });
