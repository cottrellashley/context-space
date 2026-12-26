import type { Ago, Standpoint } from '@hkp/engine';
import { isOrder, type Order } from './library/order.ts';

/**
 * Every state of the workbench is in its address, so that a pull request can link to one moment of one asset:
 *
 *     #library?ago=4e9&order=age
 *     #earth?ago=2.4e9
 *     #earth?ago=2.4e9&in=moon&x=0.1&y=-0.2&size=1.6
 *     #pendulum?complexity=0.5
 *
 * What is left out is as it is to begin with.
 */
export type Address = LibraryAddress | AssetAddress;

export interface LibraryAddress {
  readonly page: 'library';
  readonly ago?: Ago | undefined;
  readonly order?: Order | undefined;
}

export interface AssetAddress {
  readonly page: 'asset';
  readonly id: string;
  readonly ago?: Ago | undefined;
  /** How far along complexity the reader has put it, from 0 to 1. */
  readonly complexity?: number | undefined;
  /** Where the reader stands: in which part, over what, and how close. */
  readonly at?: Standpoint | undefined;
  /** What the reader has done to it. It is one plain value, so it can be sent on. */
  readonly hand?: unknown;
  /** The page has what a maker needs on it. */
  readonly maker?: boolean | undefined;
}

/** The most characters that what the reader has done may take up. A very long address would be of no use to anybody. */
const LONG = 400;

/** A number as short as it can be written with so many figures: 2.4e9, 0.125, 57. */
export function brief(value: number, figures: number): string {
  const near = Number(value.toPrecision(figures));
  const plain = String(near);
  const powers = near.toExponential().replace('e+', 'e');
  return powers.length < plain.length ? powers : plain;
}

export function writeAddress(address: Address): string {
  const words: string[] = [];
  const add = (name: string, value: string | undefined): void => {
    if (value !== undefined) words.push(`${name}=${value}`);
  };
  // enough figures for any year of the Earth's life, and for the time between the Big Bang and the first atoms
  add('ago', address.ago === undefined ? undefined : brief(address.ago, 8));
  if (address.page === 'library') {
    add('order', address.order);
  } else {
    const { at } = address;
    add('complexity', address.complexity === undefined ? undefined : brief(address.complexity, 3));
    if (at) {
      add('in', at.in === '' ? undefined : at.in);
      add('x', brief(at.x, 4));
      add('y', brief(at.y, 4));
      add('size', brief(at.size, 4));
    }
    add('hand', wrap(address.hand));
    if (address.maker) words.push('maker');
  }
  const id = address.page === 'library' ? 'library' : address.id;
  return `#${id}${words.length > 0 ? `?${words.join('&')}` : ''}`;
}

/** Read an address. One that names nothing there is leads to the library. */
export function readAddress(hash: string, has: (id: string) => boolean): Address {
  const [name = '', rest = ''] = hash.replace(/^#/, '').split(/\?(.*)/s);
  const id = plainly(name);
  const given = new URLSearchParams(rest);
  const number = (key: string): number | undefined => {
    const text = given.get(key);
    const value = text === null || text === '' ? Number.NaN : Number(text);
    return Number.isFinite(value) ? value : undefined;
  };
  const past = number('ago');
  const ago = past !== undefined && past >= 0 ? past : undefined;
  if (!has(id)) {
    const order = given.get('order') ?? '';
    return { page: 'library', ago, order: isOrder(order) ? order : undefined };
  }
  const size = number('size');
  return {
    page: 'asset',
    id,
    ago,
    complexity: number('complexity'),
    at:
      size !== undefined && size > 0
        ? { in: given.get('in') ?? '', x: number('x') ?? 0, y: number('y') ?? 0, size }
        : undefined,
    hand: unwrap(given.get('hand')),
    maker: given.has('maker'),
  };
}

/** What somebody has typed or cut short may not be a word at all, and that is no reason to stop. */
function plainly(name: string): string {
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/** What the reader has done, as short as it can be written, or nothing if it would still be too long. */
function wrap(hand: unknown): string | undefined {
  // a whole number may stand for something that has no neighbours, so only the others are cut short
  const text = JSON.stringify(hand, (_, value: unknown) =>
    typeof value === 'number' && !Number.isInteger(value) ? Number(value.toPrecision(5)) : value,
  );
  return text === undefined || text.length > LONG ? undefined : encodeURIComponent(text);
}

function unwrap(text: string | null): unknown {
  if (text === null) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
