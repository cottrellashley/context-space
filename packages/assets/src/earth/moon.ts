import { curve, ease, mix, type Part } from '@hkp/engine';
import { placeAt, roundAt } from '../_shared/round.ts';
import { afterwards } from '../_shared/struck.ts';
import type { Held } from './pose.ts';
import type { EarthValues } from './values.ts';

/** The Moon is 3,474.8 kilometres wide, and the Earth 12,742. */
const SIZE = 3_474_800 / 12_742_000;

/**
 * From the middle of the Earth to the middle of the Moon. In truth it is thirty times as far as the Earth is wide, and was three
 * times when the Moon was new, so neither would be on the page. It is drawn as near as it can go round without touching when it is
 * new, and as far off as there is room for today.
 */
const NEAR = 0.64;
const FAR = 0.672;

/** How far off it is between the two, after the curve `distance` in moon/data/curves.json, which names its sources. */
const away = curve([
  { at: 0, value: 1 },
  { at: 9e8, value: 0.91 },
  { at: 2.46e9, value: 0.82 },
  { at: 3.2e9, value: 0.75 },
  { at: 4e9, value: 0.59 },
  { at: 4.35e9, value: 0.24 },
  { at: 4.49e9, value: 0.11 },
  { at: afterwards(200), value: 0 },
]);

/** While it is new it keeps to the ring that it was made of. From then on it is never quite out of sight, as `placeAt` says. */
const free = curve([
  { at: afterwards(1e5), value: 1 },
  { at: afterwards(200), value: 0 },
]);

export const moon: Part<EarthValues> = {
  id: 'moon',
  asset: 'moon',
  is: 'inside',
  loose: true,
  opens: [48, 96],
  at: ({ ago, seconds }) => {
    const [x, y] = placeAt(roundAt(seconds), mix(NEAR, FAR, away.at(ago)), free.at(ago));
    return { x, y, size: SIZE };
  },
  behind: ({ seconds }) => Math.cos(roundAt(seconds)) > 0,
  // it goes before the map comes to where it was
  shown: (hand?: Held) => 1 - ease(hand?.flat ?? 0, 0, 0.35),
  set: { circling: 1 },
};
