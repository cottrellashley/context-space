import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { phone } from './facts.ts';

export default asset(phone, { draw, rate: 14 });
