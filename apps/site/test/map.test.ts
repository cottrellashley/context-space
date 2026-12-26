import type { Idea, Place, Spot } from '@hkp/knowledge';
import { describe, expect, it } from 'vitest';
import { DISC, distance, written } from '../build/arrows.ts';
import { drawn, nameOf } from '../build/map.ts';

const idea = (id: string, at: Spot, needs: string[] = [], more: Partial<Place> = {}): Idea => ({
  id,
  name: id,
  say: '',
  part: 'part',
  needs,
  keywords: '',
  place: { at, lines: [id], ...more },
});
const ideas = [
  idea('first', [60, 200]),
  idea('second', [300, 120], ['first', 'elsewhere']),
  idea('third', [300, 280], ['first'], { bends: { first: [20, 60, -60, 0] } }),
];
const { arrows, streams } = drawn([400, 400], ideas);

/** Every place that a path goes through. */
const placesOf = (path: string): Spot[] =>
  path
    .replaceAll(/[MZ]/g, '')
    .split('L')
    .map((place) => place.split(' ').map(Number) as unknown as Spot);

describe('a map of ideas', () => {
  it('has an arrow for each need on the same map, and none for the others', () => {
    expect(arrows.map(({ from, to }) => [from, to])).toEqual([
      ['first', 'second'],
      ['first', 'third'],
    ]);
  });

  it('draws an arrow from the edge of one disc to the edge of the other', () => {
    for (const { from, to, points } of arrows) {
      const [start, end] = [from, to].map((id) => ideas.find((it) => it.id === id)!.place.at) as [Spot, Spot];
      for (const [disc, near] of [
        [start, points[0]!],
        [end, points.at(-1)!],
      ] as const) {
        expect(distance(disc, near)).toBeGreaterThan(DISC);
        expect(distance(disc, near)).toBeLessThan(DISC + 8);
      }
    }
  });

  it('bends only the arrow that it is told to', () => {
    // half way along an arrow that is not bent it is half way down as well
    expect(arrows[0]!.points[16]![1]).toBeCloseTo(160, 0);
    expect(arrows[1]!.points[16]![1]).toBeGreaterThan(250);
  });

  it('keeps the fine lines on the sheet and out from under the discs', () => {
    expect(streams.length).toBeGreaterThan(5);
    for (const [x, y] of streams.flatMap(({ line }) => placesOf(line))) {
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(5);
      expect(Math.max(x, y)).toBeLessThanOrEqual(395);
      for (const { place } of ideas) expect(distance([x, y], place.at)).toBeGreaterThan(DISC);
    }
  });

  it('puts a name on the side of the disc that it is told', () => {
    const name = (more: Partial<Place>) => nameOf({ at: [0, 0], lines: ['two', 'lines'], ...more });
    expect(name({})).toMatchObject({ anchor: 'middle', x: 0, y: 33.5 });
    expect(name({ side: 'above', nudge: [14, 0] })).toMatchObject({ anchor: 'middle', x: 14, y: -38.5 });
    expect(name({ side: 'right' })).toMatchObject({ anchor: 'start', x: 23.5, y: -3 });
    expect(name({ side: 'left', nudge: [0, 9] })).toMatchObject({ anchor: 'end', x: -23.5, y: 6 });
  });

  it('writes a place that is half way between two digits as the even one', () => {
    expect(written([13.5, 14.5], 0)).toBe('14 14');
    expect(written([-0.25, 0.75], 1)).toBe('-0.2 0.8');
    expect(written([1, -2.26], 1)).toBe('1.0 -2.3');
  });
});
