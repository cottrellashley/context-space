import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { particleCollision } from './facts.ts';

export default asset(particleCollision, { draw, rate: 30 });
