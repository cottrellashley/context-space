import { later, moment, TILE_STEPS, TILE_WIDE, UNMEASURED } from '@hkp/contract';
import { describe, expect, it } from 'vitest';
import { Fields, getWith, HOLE, mapsFrom, NONE, STEPS, WIDE, written } from '../src/index.ts';

const file = (root = 'one') => ({
  format: 'fields@1',
  fields: Object.fromEntries(
    (
      [
        ['crust', '4.4 Ga', '4.4 Ga'],
        ['sea', '4.2 Ga', '4.1 Ga'],
        ['end', '4 Ga', '3 Ga'],
      ] as const
    ).map(([id, from, to]) => [
      id,
      {
        ...{ in: 'moon', of: 'height', root: [root] },
        ...{ from: written(moment(from)), to: written(moment(to)) },
      },
    ]),
  ),
});

describe('the maps that the engine asks for', () => {
  const fields = new Fields(
    file() as never,
    getWith(() => undefined),
  );
  const maps = mapsFrom(fields);
  const at = (when: string) => {
    const found = maps.at('moon', 'height', moment(when));
    return (
      found && {
        maps: found.maps.map((m) => m?.id.split(' ')[0]),
        ...{ share: Math.round(found.share * 1000) / 1000 },
        ...{ passed: Math.round(found.passed / 1e6), left: Math.round(found.left / 1e6) },
      }
    );
  };

  it('come in tiles as large as the engine reads them', () => {
    expect([STEPS, WIDE, NONE]).toEqual([TILE_STEPS, TILE_WIDE, UNMEASURED]);
    expect(HOLE).not.toBe(UNMEASURED);
  });

  it('are the two round a date, with how many years went by and how many are left', () => {
    expect(at('4.35 Ga')).toEqual({ maps: ['crust', 'sea'], share: 0.25, passed: 50, left: 150 });
    // the first of the two holds for a while, and years are counted from its beginning
    expect(at('4.05 Ga')).toEqual({ maps: ['sea', 'end'], share: 0.5, passed: 150, left: 50 });
    expect(at('4.15 Ga')).toMatchObject({ maps: ['sea'], share: 0, passed: 50 });
  });

  it('are only what is to come before the first of all, and none after the last', () => {
    expect(at('4.5 Ga')).toEqual({ maps: [undefined, 'crust'], share: 0, passed: 0, left: 100 });
    expect(at('2.9 Ga')).toBeUndefined();
    expect(maps.at('moon', 'light', moment('4.5 Ga'))).toBeUndefined();
  });

  it('say from when to when that is so, so that nobody has to ask again before', () => {
    for (const when of ['4.5 Ga', '4.35 Ga', '4.15 Ga', '3.5 Ga']) {
      const found = maps.at('moon', 'height', moment(when))!;
      const same = maps.at('moon', 'height', later(found.to, -1))!;
      expect(same.maps.map((m) => m?.id)).toEqual(found.maps.map((m) => m?.id));
    }
  });

  it('have another name as soon as one of them was made anew', () => {
    const before = maps.at('moon', 'height', moment('4.35 Ga'))!.maps[0]!;
    expect(maps.at('moon', 'height', moment('4.4 Ga'))!.maps[0]).toBe(before);
    fields.file = file('two') as never;
    expect(maps.at('moon', 'height', moment('4.35 Ga'))!.maps[0]!.id).not.toBe(before.id);
  });
});
