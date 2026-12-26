import { describe, expect, it } from 'vitest';
import {
  type AnyAsset,
  type Body,
  Camera,
  type Extent,
  entry,
  type Frame,
  Library,
  type Now,
  tempo,
  toScreen,
  World,
} from '../src/index.ts';
import { ball, grain, stone } from './fixtures.ts';
import { boat, make, nest, twins } from './worlds.ts';

const AGES = tempo([0, 6e3, 3e5, 1.5e8, 6e8, 3.8e9, 4.6e9, 13.6e9, 13.79962e9, 13.8e9]);
const PHONE = { width: 390, height: 844 };
const DESK = { width: 1360, height: 850 };
const TICK = 1 / 60;

/** A world with a camera on it, and what a stage does with the two for every picture. */
async function look(assets: readonly AnyAsset[], screen: Extent = PHONE, fill?: number) {
  const library = new Library(assets.map(entry));
  await Promise.all(library.ids.map((id) => library.load(id)));
  const world = new World({ library, root: assets[0]!.facts.id });
  const camera = new Camera(world, screen, fill === undefined ? {} : { fill });
  let ago = 0;
  const now = (): Now => ({ ago, span: [ago, ago], pace: AGES, seconds: 0 });
  /** One picture: some time passes, and then it is looked at. */
  const picture = (seconds = TICK): readonly Body[] => {
    camera.tick(seconds, now());
    const survey = (): readonly Body[] => world.survey(camera.held, camera.frame, camera.screen, now());
    const bodies = survey();
    camera.follow(bodies, now());
    camera.hold(bodies, now());
    return bodies;
  };
  /** Pictures until nothing moves by itself any more. */
  const settle = (each: (bodies: readonly Body[]) => void = () => {}): number => {
    let count = 0;
    do each(picture());
    while (camera.moving && ++count < 2000);
    expect(count).toBeLessThan(2000);
    return count;
  };
  picture();
  return {
    world,
    camera,
    picture,
    settle,
    now,
    find: (path: string) => world.find(path)!,
    set: (to: number) => {
      ago = to;
    },
    /** Where a thing is on the screen. */
    frameOf: (path: string) => world.frameOf(world.find(path)!, camera.held, camera.frame, now()),
  };
}

const seen = (bodies: readonly Body[]): readonly Body[] =>
  bodies.filter((b) => b.strength > 0.05 && b.view.presence > 0.05);

/** How far everything went from one picture to the next. It is an error if it did not all go together. */
function step(
  before: readonly Body[],
  after: readonly Body[],
  screen: Extent,
): { far: number; zoom: number } {
  let far = 0;
  let zoom = 0;
  let moved: { by: number; x: number; y: number } | undefined;
  for (const a of before) {
    const b = after.find((other) => other.path === a.path);
    if (!b || a.frame.px < 1 || a.frame.px > 5000 || b.frame.px > 5000) continue;
    const by = b.frame.px / a.frame.px;
    // where the middle of the screen has gone, if all of it went as this body did
    const round = b.frame.turn - a.frame.turn;
    const [dx, dy] = [screen.width / 2 - a.frame.x, screen.height / 2 - a.frame.y];
    const x = b.frame.x + (dx * Math.cos(round) - dy * Math.sin(round)) * by;
    const y = b.frame.y + (dx * Math.sin(round) + dy * Math.cos(round)) * by;
    if (moved) {
      expect(by / moved.by).toBeCloseTo(1, 5);
      expect(Math.abs(x - moved.x)).toBeLessThan(0.05);
      expect(Math.abs(y - moved.y)).toBeLessThan(0.05);
    }
    moved = { by, x, y };
    far = Math.max(far, Math.hypot(x - screen.width / 2, y - screen.height / 2));
    zoom = Math.max(zoom, Math.abs(Math.log(by)));
  }
  return { far, zoom };
}

describe('a flight', () => {
  const deep = (levels: number): string => Array(levels).fill('in').join('/');

  it('goes forty powers of ten in and out again without a jump, a gap or a slip', async () => {
    const view = await look(nest());
    for (const [to, seconds] of [
      [deep(13), 9],
      ['', 9],
    ] as const) {
      view.camera.fly(view.find(to), view.now(), { fill: 0.6, seconds });
      let before: readonly Body[] | undefined;
      let blank = 0;
      view.settle((bodies) => {
        if (seen(bodies).length === 0) blank++;
        if (before) {
          const { far, zoom } = step(before, bodies, PHONE);
          expect(far).toBeLessThan(200);
          expect(zoom).toBeLessThan(0.5);
        }
        before = bodies;
      });
      expect(blank).toBe(0);
      expect(view.camera.held.path).toBe(to);
      expect(view.camera.frame).toEqual({ x: 195, y: 422, px: 234, turn: 0 });
    }
  });

  it('goes from deep in one thing to deep in another, out and in again', async () => {
    const view = await look(twins());
    view.camera.fly(view.find(`left/${deep(7)}`), view.now(), { fill: 0.6, seconds: 0 });
    view.settle();
    view.camera.fly(view.find(`right/${deep(7)}`), view.now(), { fill: 0.6, seconds: 8 });
    let before: readonly Body[] | undefined;
    let blank = 0;
    let least = Number.POSITIVE_INFINITY;
    view.settle((bodies) => {
      if (seen(bodies).length === 0) blank++;
      least = Math.min(least, view.frameOf('').px);
      if (before) {
        const { far, zoom } = step(before, bodies, PHONE);
        expect(far).toBeLessThan(200);
        expect(zoom).toBeLessThan(0.5);
      }
      before = bodies;
    });
    expect(blank).toBe(0);
    // it went out as far as it had to, so that both could be seen, and no further
    expect(least).toBeGreaterThan(100);
    expect(least).toBeLessThan(4000);
    expect(view.camera.frame).toEqual({ x: 195, y: 422, px: 234, turn: 0 });
  });

  it('turns the short way, and about the middle of the screen', async () => {
    const turned = make(
      'turned',
      { draw: () => {} },
      {
        parts: [
          { id: 'a', asset: 'stone', is: 'inside', at: { x: 0.2, y: 0, size: 0.1, turn: 3 } },
          { id: 'b', asset: 'stone', is: 'inside', at: { x: -0.2, y: 0, size: 0.1, turn: -3 } },
        ],
      },
    );
    const view = await look([turned, stone, grain]);
    view.camera.fly(view.find('a'), view.now(), { seconds: 0 });
    view.settle();
    view.camera.fly(view.find('b'), view.now());
    let round = 0;
    let last = view.frameOf('').turn;
    let before: readonly Body[] | undefined;
    view.settle((bodies) => {
      const { turn } = view.frameOf('');
      const by = Math.abs(turn - last) % (Math.PI * 2);
      round += Math.min(by, Math.PI * 2 - by);
      last = turn;
      // it is never flung aside by the turning
      if (before) expect(step(before, bodies, PHONE).far).toBeLessThan(60);
      before = bodies;
    });
    expect(round).toBeCloseTo(Math.PI * 2 - 6, 6);
    expect(view.camera.frame.turn).toBeCloseTo(0, 9);
  });

  it('arrives where the thing is by then, if time goes by on the way', async () => {
    const view = await look([ball, stone, grain]);
    view.camera.fly(view.find('stone'), view.now(), { seconds: 0 });
    view.settle();
    view.camera.fly(view.find('moon'), view.now(), { fill: 0.5 });
    let ago = 0;
    let before: readonly Body[] | undefined;
    view.settle((bodies) => {
      const root = bodies.find((b) => b.path === '');
      const was = before?.find((b) => b.path === '');
      if (root && was && was.frame.px < 5000) {
        expect(Math.hypot(root.frame.x - was.frame.x, root.frame.y - was.frame.y)).toBeLessThan(400);
        expect(Math.abs(Math.log(root.frame.px / was.frame.px))).toBeLessThan(0.3);
      }
      before = bodies;
      ago = Math.min(ago + 4e7, 3e9);
      view.set(ago);
    });
    expect(ago).toBe(3e9);
    expect(view.camera.held.path).toBe('moon');
    expect(view.camera.frame).toEqual({ x: 195, y: 422, px: 195, turn: 0 });
  });

  it('arrives in the middle of a window that has changed on the way', async () => {
    const view = await look([ball, stone, grain]);
    view.camera.fly(view.find('stone'), view.now(), { fill: 0.6 });
    let count = 0;
    let before: readonly Body[] = [];
    view.settle((bodies) => {
      if (count++ === 20) view.camera.resize({ width: 844, height: 390 });
      else if (count > 22) expect(step(before, bodies, view.camera.screen).zoom).toBeLessThan(0.3);
      before = bodies;
    });
    expect(view.camera.held.path).toBe('stone');
    expect(view.camera.frame).toEqual({ x: 422, y: 195, px: 234, turn: 0 });
  });

  it('that is stopped on the way leaves the reader with something to see', async () => {
    for (const at of [20, 70, 120]) {
      const view = await look(twins());
      view.camera.fly(view.find(`left/${deep(7)}`), view.now(), { seconds: 0 });
      view.settle();
      view.camera.fly(view.find(`right/${deep(7)}`), view.now(), { seconds: 3 });
      for (let i = 0; i < at; i++) view.picture();
      view.camera.stop();
      const held = view.camera.held;
      const bodies = view.picture();
      expect(seen(bodies).length).toBeGreaterThan(0);
      expect(view.camera.held).not.toBe(held);
      view.settle();
      expect(seen(view.picture()).length).toBeGreaterThan(0);
    }
  });
});

describe('a thing that is wider than it is tall', () => {
  const extent = (frame: Frame): number => 2.44 * frame.px;
  it('is shown whole on a phone and on a desk', async () => {
    for (const screen of [PHONE, DESK]) {
      const first = await look([boat], screen);
      expect(extent(first.camera.frame)).toBeCloseTo(screen.width * 0.8, 6);
      const shelf = make(
        'shelf',
        { draw: () => {} },
        { parts: [{ id: 'boat', asset: 'boat', is: 'inside', at: { x: 0.2, y: 0.1, size: 0.05 } }] },
      );
      const view = await look([shelf, boat], screen);
      view.camera.fly(view.find('boat'), view.now(), { fill: 0.9 });
      view.settle();
      expect(extent(view.camera.frame)).toBeCloseTo(screen.width * 0.9, 6);
      // the camera has hold of it, and does not think that it has gone past it
      expect(view.camera.held.path).toBe('boat');
    }
  });
});

describe('the ends of depth, and its places', () => {
  it('give a little under a hand, less and less, and take it back when it is let go', async () => {
    const view = await look([make('plain', { draw: () => {} })]);
    const { camera } = view;
    for (const [by, end] of [
      [0.9, 390 * 0.4],
      [1.1, 390 * 14],
    ] as const) {
      camera.touched = true;
      for (let i = 0; i < 80; i++) {
        camera.zoom(by, 195, 422);
        view.picture();
      }
      const past = Math.abs(Math.log(camera.frame.px / end));
      expect(past).toBeGreaterThan(0.1);
      expect(past).toBeLessThan(0.4);
      // it comes back as it went, for as long as the hand is on it
      camera.touched = false;
      const count = view.settle();
      expect(count).toBeGreaterThan(5);
      expect(count).toBeLessThan(60);
      expect(camera.frame.px / end).toBeCloseTo(1, 3);
    }
  });

  it('keep what is under two fingers under them, also when all of it is on the screen', async () => {
    const view = await look([ball, stone, grain]);
    view.camera.touched = true;
    const spot = [260, 330] as const;
    const before = view.frameOf('');
    const mine = [(spot[0] - before.x) / before.px, (spot[1] - before.y) / before.px] as const;
    for (let i = 0; i < 30; i++) {
      view.camera.zoom(1.02, ...spot);
      view.picture();
      const [x, y] = toScreen(view.frameOf(''), ...mine);
      expect(Math.hypot(x - spot[0], y - spot[1])).toBeLessThan(1e-6);
    }
    // and it stays there when they are lifted
    view.camera.touched = false;
    view.settle();
    const [x, y] = toScreen(view.frameOf(''), ...mine);
    expect(Math.hypot(x - spot[0], y - spot[1])).toBeLessThan(0.1);
  });

  it('lead back to the same place after a click of a wheel one way and one the other', async () => {
    const view = await look([ball, stone, grain]);
    const before = view.camera.frame;
    view.camera.nudge(1.3, 230, 400);
    view.picture();
    view.picture();
    view.camera.nudge(1.3, 230, 400);
    view.settle();
    expect(view.frameOf('').px / before.px).toBeCloseTo(1.69, 6);
    view.camera.nudge(1 / 1.69, 230, 400);
    view.settle();
    for (const key of ['x', 'y', 'px'] as const) expect(view.camera.frame[key]).toBeCloseTo(before[key], 3);
  });

  it('do not pull the reader back while they look about, and never leave them with nothing to see', async () => {
    const view = await look([ball, stone, grain]);
    const { camera } = view;
    // close to the stone, which is a hundredth of the ball, but not yet at it
    camera.fly(view.find('stone'), view.now(), { fill: 0.2 });
    view.settle();
    expect(camera.held.path).toBe('');
    const close = camera.frame.px;
    expect(close).toBeGreaterThan(390 * 14);
    // the stone goes off the side
    camera.touched = true;
    for (let i = 0; i < 40; i++) {
      camera.pan(-10, 0);
      const bodies = view.picture();
      expect(view.frameOf('').px).toBeCloseTo(close, 6);
      if (i === 39) expect(bodies.some((b) => b.path === 'stone')).toBe(false);
    }
    camera.touched = false;
    let last = camera.frame.px;
    const count = view.settle(() => {
      // gently, and not at one blow
      expect(Math.abs(Math.log(view.frameOf('').px / last))).toBeLessThan(0.2);
      last = view.frameOf('').px;
    });
    expect(count).toBeGreaterThan(5);
    expect(seen(view.picture()).length).toBeGreaterThan(0);
  });
});

describe('two things that lie into each other', () => {
  it('are both to be gone into, whichever of them the reader came to first', async () => {
    // as the atoms of a molecule, of which each covers a third of the next
    const atom = make(
      'atom',
      { draw: () => {} },
      { parts: [{ id: 'kern', asset: 'grain', is: 'made-of', at: { x: 0, y: 0, size: 1e-4 } }] },
    );
    const pair = make(
      'pair',
      { draw: () => {} },
      {
        parts: ['one', 'two'].map((id, i) => {
          return { id, asset: 'atom', is: 'made-of' as const, at: { x: i * 0.4 - 0.2, y: 0, size: 0.6 } };
        }),
      },
    );
    const view = await look([pair, atom, grain]);
    const { camera } = view;
    camera.fly(view.find('one'), view.now(), { fill: 1 });
    view.settle();
    expect(camera.held.path).toBe('one');
    // a little to one side it is still the first, and it does not go to and fro between the two
    const held: string[] = [];
    for (let i = 0; i < 26; i++) {
      camera.pan(-10, 0);
      view.picture();
      if (held.at(-1) !== camera.held.path) held.push(camera.held.path);
    }
    expect(held).toEqual(['one', 'two']);
    expect(view.frameOf('two').x).toBeCloseTo(195, 6);
    camera.touched = true;
    for (let i = 0; i < 400; i++) {
      camera.zoom(1.03);
      view.picture();
    }
    camera.touched = false;
    view.settle();
    expect(camera.held.path).toBe('two/kern');
  });
});

describe('the place a reader is at', () => {
  it('is kept in the units of the thing, however it is turned', async () => {
    const view = await look([ball, stone, grain]);
    // by hand, and not by a flight that would set it upright
    for (let i = 0; i < 60; i++) {
      const { x, y } = view.frameOf('moon');
      view.camera.pan((195 - x) * 0.2, (422 - y) * 0.2);
      view.camera.zoom(1.03);
      view.picture();
    }
    expect(view.camera.held.path).toBe('moon');
    expect(view.camera.frame.turn).toBeCloseTo(0.5, 9);
    const kept = JSON.parse(JSON.stringify(view.camera.standpoint));
    const other = await look([ball, stone, grain]);
    expect(other.camera.stand(kept)).toBe(true);
    const [a, b] = [view.camera.frame, other.camera.frame];
    for (const key of ['x', 'y', 'px', 'turn'] as const) expect(b[key]).toBeCloseTo(a[key], 6);
  });

  it('is the same again when a phone has been turned on its side and back', async () => {
    for (const zoom of [1, 1.7, 6]) {
      const view = await look([ball, stone, grain]);
      view.camera.zoom(zoom, 120, 500);
      view.settle();
      const before = view.camera.frame;
      for (const screen of [
        { width: 390, height: 760 },
        { width: 844, height: 390 },
        { width: 500, height: 500 },
        PHONE,
      ]) {
        view.camera.resize(screen);
        view.picture();
      }
      const after = view.camera.frame;
      for (const key of ['x', 'y', 'px'] as const) expect(after[key]).toBeCloseTo(before[key], 6);
    }
  });
});
