import { asset } from '@hkp/engine';
import { draw } from './draw.ts';
import { snowflake } from './facts.ts';

export default asset(snowflake, { draw, rate: 13 });
