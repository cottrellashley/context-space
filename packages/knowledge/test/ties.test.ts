import { describe, expect, it } from 'vitest';
import { tiesBetween } from '../src/index.ts';
import { readBack, small } from './small.ts';

describe('tiesBetween', () => {
  const ties = tiesBetween(readBack(small()));

  it('counts what one plate needs and what takes it deeper', () => {
    expect(ties.plates('corners', 'adding-up')).toBe(1);
    expect(ties.plates('corners', 'counting')).toBe(1);
  });

  it('is the same from either side', () => {
    expect(ties.plates('counting', 'corners')).toBe(ties.plates('corners', 'counting'));
    expect(ties.fields('shapes', 'numbers')).toBe(ties.fields('numbers', 'shapes'));
  });

  it('adds up the plates of two fields, and of one within itself', () => {
    expect(ties.fields('numbers', 'shapes')).toBe(2);
    expect(ties.fields('numbers', 'numbers')).toBe(1);
    expect(ties.fields('shapes', 'shapes')).toBe(0);
  });

  it('counts both when each has something to say about the other', () => {
    const files = small();
    files['plates/counting.json'].deeper = { 'adding-up': 'to go faster' };
    expect(tiesBetween(readBack(files)).plates('counting', 'adding-up')).toBe(2);
  });

  it('is nothing for what is not there', () => {
    expect(ties.plates('corners', 'nowhere')).toBe(0);
  });
});
