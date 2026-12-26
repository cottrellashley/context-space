import { expect, it } from 'vitest';
import { inWords } from '../build/words.ts';

it.each([
  [0, 'no'],
  [7, 'seven'],
  [19, 'nineteen'],
  [40, 'forty'],
  [56, 'fifty-six'],
  [100, 'a hundred'],
  [116, 'a hundred and sixteen'],
  [230, 'two hundred and thirty'],
  [999, 'nine hundred and ninety-nine'],
  [1200, '1,200'],
])('says %i as "%s"', (n, words) => {
  expect(inWords(n)).toBe(words);
});
