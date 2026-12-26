import { describe, expect, it } from 'vitest';
import { type Address, brief, readAddress, writeAddress } from '../src/address.ts';

const has = (id: string): boolean => ['earth', 'pendulum'].includes(id);
const read = (hash: string): Address => readAddress(hash, has);

describe('an address', () => {
  it('leads to the library when it is empty, or names what is not there', () => {
    for (const hash of ['', '#', '#library', '#unicorn', '#unicorn?ago=4e9', '#%E0%A4%A']) {
      expect(read(hash).page).toBe('library');
    }
  });

  it('is as short as it can be', () => {
    expect(writeAddress({ page: 'library' })).toBe('#library');
    expect(writeAddress({ page: 'library', ago: 4e9, order: 'age' })).toBe('#library?ago=4e9&order=age');
    expect(writeAddress({ page: 'asset', id: 'earth' })).toBe('#earth');
    expect(writeAddress({ page: 'asset', id: 'earth', ago: 2.4e9 })).toBe('#earth?ago=2.4e9');
    expect(writeAddress({ page: 'asset', id: 'pendulum', complexity: 0.5, maker: true })).toBe(
      '#pendulum?complexity=0.5&maker',
    );
  });

  it('gives back the state it was made from', () => {
    const states: Address[] = [
      { page: 'library', ago: 1.5e8, order: 'world' },
      { page: 'asset', id: 'earth', ago: 13_799_620_000 },
      { page: 'asset', id: 'earth', at: { in: 'moon', x: 0.125, y: -0.2, size: 1.6 } },
      { page: 'asset', id: 'earth', at: { in: '', x: 0, y: 0, size: 0.06 } },
      { page: 'asset', id: 'pendulum', complexity: 0.25, hand: { angles: [0.5, -1], held: false } },
      { page: 'asset', id: 'pendulum', maker: true },
    ];
    for (const state of states) {
      const again = read(writeAddress(state));
      expect(writeAddress(again)).toBe(writeAddress(state));
      expect(again).toMatchObject(state);
    }
  });

  it('says what the reader has done in a few figures, or not at all', () => {
    const handed = (hand: unknown): string | undefined => {
      const [, text] = writeAddress({ page: 'asset', id: 'pendulum', hand }).split('hand=');
      return text && decodeURIComponent(text);
    };
    expect(handed({ turn: 4.419998710975587, seed: 1_234_567_891 })).toBe('{"turn":4.42,"seed":1234567891}');
    const many = (length: number): number[] => Array.from({ length }, (_, i) => i / 7);
    expect(handed(many(40))).toMatch(/^\[0,0\.14286,0\.28571,/);
    expect(handed(many(400))).toBeUndefined();
  });

  it('makes nothing of what it cannot read', () => {
    expect(read('#earth?ago=yesterday&complexity=&size=-3&hand={')).toEqual({
      page: 'asset',
      id: 'earth',
      ago: undefined,
      complexity: undefined,
      at: undefined,
      hand: undefined,
      maker: false,
    });
    expect(read('#library?order=price').page).toBe('library');
    expect(read('#library?order=price')).not.toHaveProperty('order', 'price');
  });
});

describe('a number in an address', () => {
  it('keeps the figures that matter and no more', () => {
    expect(brief(2_400_000_000, 8)).toBe('2.4e9');
    expect(brief(1234.5678, 4)).toBe('1235');
    expect(brief(0.12345, 3)).toBe('0.123');
    expect(brief(57, 8)).toBe('57');
    expect(brief(0, 4)).toBe('0');
  });
});
