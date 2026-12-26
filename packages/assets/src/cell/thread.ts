import { ease, mix, type Pen, TAU } from '@hkp/engine';
import { curve } from '../_shared/curve.ts';
import { between, type Dot, pairs, poly } from '../_shared/marks.ts';

/** One long thread without ends, lying in loops about 0, 0. It wandered at random until it came back to its start. */
const LIES = pairs([
  0.26, -0.111, 0.288, -0.042, 0.271, 0.029, 0.221, 0.085, 0.165, 0.135, 0.112, 0.188, 0.043, 0.213, -0.029,
  0.193, -0.093, 0.154, -0.163, 0.129, -0.237, 0.114, -0.288, 0.063, -0.277, -0.009, -0.213, -0.043, -0.14,
  -0.028, -0.068, -0.009, 0.003, -0.028, 0.05, -0.085, 0.069, -0.157, 0.028, -0.215, -0.043, -0.204, -0.084,
  -0.142, -0.128, -0.082, -0.199, -0.077, -0.239, -0.135, -0.194, -0.189, -0.122, -0.176, -0.07, -0.123,
  -0.053, -0.052, -0.084, 0.015, -0.142, 0.063, -0.189, 0.12, -0.178, 0.191, -0.11, 0.215, -0.04, 0.189,
  0.018, 0.142, 0.029, 0.071, -0.031, 0.035, -0.085, 0.08, -0.068, 0.15, -0.001, 0.177, 0.066, 0.146, 0.104,
  0.082, 0.133, 0.013, 0.192, -0.03, 0.261, -0.01, 0.279, 0.06, 0.244, 0.125, 0.184, 0.169, 0.111, 0.185,
  0.039, 0.168, -0.021, 0.123, -0.072, 0.068, -0.119, 0.01, -0.147, -0.059, -0.118, -0.125, -0.048, -0.143,
  0.023, -0.119, 0.095, -0.099, 0.17, -0.09, 0.228, -0.047, 0.221, 0.024, 0.154, 0.051, 0.093, 0.011, 0.071,
  -0.059, 0.09, -0.131, 0.143, -0.18, 0.212, -0.161, 0.26, -0.111,
]);
const THREAD = curve(LIES);

/** It is never still: slow waves go round it, a whole number of them so that it has no seam. */
const stirred = (seconds: number): Dot[] =>
  THREAD.map(([x, y], i) => {
    const round = (i / (THREAD.length - 1)) * TAU;
    return [x + 0.011 * Math.sin(5 * round - 1.1 * seconds), y + 0.011 * Math.sin(4 * round + 0.9 * seconds)];
  });

/** The DNA of a cell that has no room to keep it in. When it is very small there is place for only some of it. */
export function thread(pen: Pen, px: number, seconds: number): void {
  const long = mix(0.25, 1, ease(px, 16, 140));
  pen.ink((to) => poly(to, between(stirred(seconds), 0, long), false), { weight: 0.62 });
}
