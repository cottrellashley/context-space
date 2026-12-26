import { describe, expect, it } from 'vitest';
import {
  asset,
  bodyAt,
  entry,
  facts,
  faultsOf,
  Library,
  type Now,
  type Part,
  tempo,
  World,
} from '../src/index.ts';
import { ball, grain, stone, top } from './fixtures.ts';

const AGES = tempo([0, 6e3, 3e5, 1.5e8, 6e8, 3.8e9, 4.6e9, 13.6e9, 13.79962e9, 13.8e9]);
const screen = { width: 390, height: 844 };
const at = (ago: number, seconds = 0): Now => ({ ago, span: [ago, ago], pace: AGES, seconds });

describe('a part', () => {
  it('finds what can be held behind the paper beside the one in front, and else the one in front', async () => {
    // each is a round thing in a square, and can be held only where it is round
    const round = (id: string, parts: Part[] = []) =>
      asset(facts({ ...stone.facts, id, place: { ...stone.facts.place, life: 'always' }, parts }), {
        ...stone.form,
        hand: { hint: '', start: 0, on: (state) => state, over: (_, x, y) => Math.hypot(x, y) < 0.5 },
      });
    const small = round('small');
    const large = round('large', [
      {
        id: 'small',
        asset: 'small',
        is: 'inside',
        at: { x: 0.45, y: 0.45, size: 0.2 },
        behind: true,
        opens: [1, 2],
      },
    ]);
    const shelf = new Library([entry(large), entry(small)]);
    await Promise.all(shelf.ids.map((id) => shelf.load(id)));
    const world = new World({ library: shelf, root: 'large' });
    const bodies = world.survey(world.root, { x: 200, y: 200, px: 200, turn: 0 }, screen, at(0));
    const find = (x: number, y: number) => bodyAt(bodies, x, y)?.path;
    expect(find(200, 200)).toBe('');
    expect(find(290, 290)).toBe('small');
    // in the other corner there is nothing behind it
    expect(find(110, 110)).toBe('');
    expect(find(20, 110)).toBeUndefined();
  });

  it('settles for good what is said of a part, and leaves the same thing alone by itself', async () => {
    const hot = { id: 'hot', asset: 'ball', is: 'inside', at: { x: 0, y: 0, size: 0.5 } } as const;
    const pair = asset(
      facts({
        ...stone.facts,
        id: 'pair',
        place: { ...stone.facts.place, size: 1e8 },
        values: {},
        parts: [{ ...hot, set: { heat: 0.25 } }],
      }),
      stone.form,
    );
    const shelf = new Library([entry(pair), entry(ball), entry(stone), entry(grain)]);
    await Promise.all(shelf.ids.map((id) => shelf.load(id)));
    const heat = (root: string, path: string) => {
      const world = new World({ library: shelf, root });
      const frame = { x: 195, y: 400, px: 400, turn: 0 };
      return world.survey(world.root, frame, screen, at(3.5e9)).find((b) => b.path === path)?.view.now.heat;
    };
    expect(heat('pair', 'hot')).toBe(0.25);
    expect(heat('ball', '')).toBeCloseTo(0.5);

    const wrong = { ...pair.facts, parts: [{ ...hot, set: { colour: 1 } }] };
    expect(faultsOf(wrong as never, shelf, new Set()).map((f) => f.what)).toEqual([
      'Its part "hot" sets "colour", which is not one of the values of "ball".',
    ]);
  });

  it('lets a part go away for what the reader does to the whole', async () => {
    const spun = top(false);
    const shy = asset(
      facts({
        ...spun.facts,
        id: 'shy',
        parts: [
          {
            id: 'grain',
            asset: 'grain',
            is: 'inside',
            at: { x: 0, y: 0, size: 0.02 },
            shown: (hand?: { turned: number }) => 1 - (hand?.turned ?? 0),
          },
        ],
      }),
      spun.form,
    );
    const shelf = new Library([entry(shy), entry(grain)]);
    const world = new World({ library: shelf, root: 'shy' });
    const there = () =>
      world
        .survey(world.root, { x: 195, y: 422, px: 600, turn: 0 }, screen, at(0))
        .find((b) => b.path === 'grain')?.view.presence;
    expect(there()).toBe(1);
    await shelf.load('shy');
    world.setHand(world.root, { turned: 0.75, speed: 0 });
    expect(there()).toBe(0.25);
    world.setHand(world.root, { turned: 1, speed: 0 });
    expect(there()).toBeUndefined();
  });
});
