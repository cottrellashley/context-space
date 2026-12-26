import { beforeAll, describe, expect, it } from 'vitest';
import {
  aim,
  asset,
  type Body,
  entry,
  type Frame,
  facts,
  guess,
  Library,
  MISS,
  type Point,
  World,
} from '../src/index.ts';
import { nowAt } from '../src/testing/index.ts';
import { grain, shelf } from './fixtures.ts';

const screen = { width: 390, height: 844 };
const middle: Point = { x: 195, y: 422 };
let world: World;

beforeAll(async () => {
  const library = shelf();
  for (const id of ['ball', 'stone', 'grain']) await library.load(id);
  world = new World({ library, root: 'ball' });
});

/** What is on the screen when the stone in the ball is this tall, and in the middle. */
function around(px: number): readonly Body[] {
  const stone = world.find('stone')!;
  return world.survey(stone, { ...middle, px, turn: 0 }, screen, nowAt(0, 0));
}

/** Where a thing comes to be when the reader goes in on a place, so many times. */
function after(bodies: readonly Body[], path: string, at: Point, by: number, miss?: number): Frame {
  const { frame } = bodies.find((body) => body.path === path)!;
  const about = aim(bodies, at, by, screen, miss);
  return {
    ...frame,
    x: about.x + (frame.x - about.x) * by,
    y: about.y + (frame.y - about.y) * by,
    px: frame.px * by,
  };
}
const beside = (frame: Frame, at: Point): number => Math.hypot(frame.x - at.x, frame.y - at.y);

describe('aim', () => {
  it('brings what two fingers are beside closer to them as it grows, however fast it grows', () => {
    const fingers = { x: middle.x + 25, y: middle.y - 20 };
    const missed = beside({ ...middle, px: 0, turn: 0 }, fingers);
    for (const by of [1.01, 1.5, 4, 30]) {
      const to = after(around(60), 'stone', fingers, by, MISS.fingers);
      expect(beside(to, fingers), `${by} times`).toBeCloseTo(missed / by, 6);
    }
  });

  it('takes the reader to the same place in one step or in many', () => {
    const fingers = { x: middle.x + 30, y: middle.y };
    let bodies = around(20);
    const once = after(bodies, 'stone', fingers, 8, MISS.fingers);
    for (let i = 0; i < 30; i++) {
      const next = after(bodies, 'stone', fingers, 8 ** (1 / 30), MISS.fingers);
      bodies = world.survey(world.find('stone')!, next, screen, nowAt(0, 0));
    }
    const { frame } = bodies.find(({ path }) => path === 'stone')!;
    expect(frame.px).toBeCloseTo(once.px, 3);
    expect(frame.x).toBeCloseTo(once.x, 3);
  });

  it('means the part and not the whole that it is in, even if the middle of the whole is nearer', async () => {
    const nest = asset(
      facts({
        id: 'nest',
        name: 'a nest',
        say: 'A nest.',
        realm: 'matter',
        place: { size: 0.1, complexity: 0, life: 'always', source: guess('It was made up for a test.') },
        values: {},
        parts: [
          { id: 'egg', asset: 'grain', is: 'inside', at: { x: 0.3, y: 0, size: 0.2 }, opens: [10, 20] },
        ],
      }),
      { draw: () => {} },
    );
    const library = new Library([entry(nest), entry(grain)]);
    for (const id of ['nest', 'grain']) await library.load(id);
    const nested = new World({ library, root: 'nest' });
    const bodies = nested.survey(nested.root, { ...middle, px: 100, turn: 0 }, screen, nowAt(0, 0));
    const fingers = { x: middle.x + 12, y: middle.y };
    expect(beside(after(bodies, 'egg', fingers, 3, MISS.fingers), fingers)).toBeCloseTo(18 / 3, 6);
  });

  it('goes in on the very place when nothing is near it, and always goes out from there', () => {
    const bodies = around(60);
    const far = { x: middle.x + 90, y: middle.y };
    expect(aim(bodies, far, 2, screen, MISS.fingers)).toEqual(far);
    const near = { x: middle.x + 20, y: middle.y };
    expect(aim(bodies, near, 0.5, screen, MISS.fingers)).toEqual(near);
  });

  it('lets a reader who is in a thing go in on any place of it', () => {
    const near = { x: middle.x + 20, y: middle.y };
    expect(aim(around(300), near, 2, screen, MISS.fingers)).toEqual(near);
  });

  it('still means a thing with nothing in it when that is large', () => {
    const only = new World({ library: world.library, root: 'grain' });
    const bodies = only.survey(only.root, { ...middle, px: 3000, turn: 0 }, screen, nowAt(0, 0));
    const near = { x: middle.x + 20, y: middle.y };
    expect(aim(bodies, near, 2, screen, MISS.fingers)).not.toEqual(near);
  });

  it('expects more care of a pointer than of two fingers', () => {
    const bodies = around(60);
    const near = { x: middle.x + 40, y: middle.y };
    expect(aim(bodies, near, 2, screen, MISS.fingers)).not.toEqual(near);
    expect(aim(bodies, near, 2, screen)).toEqual(near);
  });

  it('keeps a thing where it is, for a glide that has no last step', () => {
    const near = { x: middle.x + 30, y: middle.y };
    expect(aim(around(60), near, Number.POSITIVE_INFINITY, screen, MISS.fingers)).toEqual(middle);
  });
});
