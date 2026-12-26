import { beforeAll, describe, expect, it } from 'vitest';
import {
  type AnyAsset,
  bodyAt,
  Camera,
  Clock,
  entry,
  type Frame,
  faultsOf,
  flight,
  into,
  Library,
  leanings,
  type Moved,
  type Now,
  type Outside,
  outOf,
  presenceOf,
  tempo,
  World,
} from '../src/index.ts';
import { ball, grain, shelf, stone, top } from './fixtures.ts';
import { make } from './worlds.ts';

const AGES = tempo([0, 6e3, 3e5, 1.5e8, 6e8, 3.8e9, 4.6e9, 13.6e9, 13.79962e9, 13.8e9]);
const screen = { width: 390, height: 844 };
const at = (ago: number, seconds = 0): Now => ({ ago, span: [ago, ago], pace: AGES, seconds });
const near = (a: Frame, b: Frame, by = 1e-6) => {
  expect(Math.abs(a.x - b.x)).toBeLessThan(by);
  expect(Math.abs(a.y - b.y)).toBeLessThan(by);
  expect(a.px / b.px).toBeCloseTo(1, 9);
  expect(a.turn).toBeCloseTo(b.turn, 9);
};

let library: Library;
beforeAll(async () => {
  library = shelf();
  await Promise.all(library.ids.map((id) => library.load(id)));
});

describe('a placement', () => {
  it('goes in and comes out again to the same place', () => {
    const whole = { x: 100, y: 40, px: 320, turn: 0.7 };
    const place = { x: 0.3, y: -0.2, size: 0.01, turn: 1.1 };
    near(outOf(into(whole, place), place), whole, 1e-9);
  });
});

describe('presence', () => {
  const life = { from: 1e3, to: 100, rise: 10, fall: 10 };
  it('is whole whenever the thing was there, and is gone today if it has gone', () => {
    expect(presenceOf(life, 500, AGES)).toBe(1);
    expect(presenceOf(life, 990, AGES)).toBe(1);
    expect(presenceOf(life, 110, AGES)).toBe(1);
    expect(presenceOf(life, 0, AGES)).toBe(0);
    expect(presenceOf(life, 1e6, AGES)).toBe(0);
  });
  it('does not blink out at a quick pace, and goes in its own time at a slow one', () => {
    expect(presenceOf(life, 1010, AGES)).toBeGreaterThan(0.9);
    const slow = tempo(Array.from({ length: 2000 }, (_, i) => i));
    expect(presenceOf(life, 995, slow)).toBeCloseTo(0.5, 1);
    expect(presenceOf(life, 1010, slow)).toBe(0);
  });
});

describe('a world', () => {
  it('surveys what is there, from the back to the front', () => {
    const world = new World({ library, root: 'ball' });
    const frame = { x: 195, y: 422, px: 390, turn: 0 };
    const names = (ago: number) => world.survey(world.root, frame, screen, at(ago)).map((b) => b.path);
    expect(names(0)).toEqual(['', 'stone']);
    expect(names(5e9)).toEqual([]);
    const small = { x: 195, y: 422, px: 90, turn: 0 };
    expect(world.survey(world.root, small, screen, at(0)).map((b) => b.path)).toEqual(['']);
  });

  it('gives the same picture whichever thing the camera holds', () => {
    const world = new World({ library, root: 'ball' });
    const frame = { x: 100, y: 300, px: 500, turn: 0 };
    const now = at(2.5e9);
    const direct = world.survey(world.root, frame, screen, now);
    const moon = world.find('moon')!;
    const held = world.frameOf(moon, world.root, frame, now);
    const other = world.survey(moon, held, screen, now);
    expect(other.map((b) => b.path)).toEqual(direct.map((b) => b.path));
    direct.forEach((b, i) => {
      near(b.frame, other[i]!.frame);
    });
  });

  it('finds the part in front of the whole under a finger, and gives a small thing room', () => {
    const world = new World({ library, root: 'ball' });
    const frame = { x: 195, y: 422, px: 1000, turn: 0 };
    const bodies = world.survey(world.root, frame, screen, at(0));
    expect(bodyAt(bodies, 195 + 200 + 15, 422 - 100)?.path).toBe('stone');
    expect(bodyAt(bodies, 195, 422)?.path).toBe('');
  });

  it('finds what a finger is on before what it is only near', async () => {
    const row = make(
      'row',
      { draw: () => {} },
      {
        parts: [0, 1, 2].map((i) => ({
          id: `p${i}`,
          asset: 'grain',
          is: 'inside' as const,
          at: { x: i * 0.03, y: 0, size: 0.02 },
          opens: [10, 20] as const,
        })),
      },
    );
    const own = new Library([row, grain].map(entry));
    const world = new World({ library: own, root: 'row' });
    // things ten pixels tall and fifteen apart, so that the room each is given for a finger covers its neighbours
    const bodies = world.survey(world.root, { x: 100, y: 422, px: 500, turn: 0 }, screen, at(0));
    for (const i of [0, 1, 2]) expect(bodyAt(bodies, 100 + i * 15, 422)?.path).toBe(`p${i}`);
    expect(bodyAt(bodies, 100 + 18, 422 + 9)?.path).toBe('p1');
    // and a small one that is close by before the large one that it is on
    expect(bodyAt(bodies, 100 - 14, 422)?.path).toBe('p0');
    expect(bodyAt(bodies, 100 - 60, 422)?.path).toBe('');
  });

  it('can go round in a circle', () => {
    const world = new World({
      library,
      root: 'stone',
      outside: (id) =>
        id === 'stone'
          ? { asset: 'ball', part: 'stone' }
          : id === 'ball'
            ? { asset: 'loop', part: 'ball' }
            : undefined,
    });
    const outer = world.root.whole!;
    expect(outer.facts.id).toBe('ball');
    expect(outer.path).toBe('..');
    expect(outer.parts.find((p) => p.part!.id === 'stone')).toBe(world.root);
    expect(world.find('../moon')!.facts.id).toBe('stone');
    expect(world.find('../moon')!.path).toBe('../moon');
  });
});

describe('very far in', () => {
  const settle = async (assets: readonly AnyAsset[], outside?: (id: string) => Outside | undefined) => {
    const own = new Library(assets.map(entry));
    await Promise.all(own.ids.map((id) => own.load(id)));
    return new World({ library: own, root: assets[0]!.facts.id, ...(outside && { outside }) });
  };
  const paths = (world: World, from: string, px: number, ago: number) =>
    world.survey(world.find(from)!, { x: 195, y: 422, px, turn: 0 }, screen, at(ago)).map((b) => b.path);

  it('what the reader has gone into hides nothing when its own time is over', async () => {
    const world = await settle([ball, stone, grain]);
    // the stone is older than the ball, so there is a time when there is a stone and no ball
    expect(paths(world, 'stone', 300, 4.1e9)).toEqual(['stone']);
    expect(paths(world, '', 300, 4.1e9)).toEqual([]);
  });

  it('a world that goes round in a circle can be looked at before there was anybody to think of it', async () => {
    const mind = make(
      'mind',
      { draw: () => {} },
      {
        life: { from: 3e5 },
        parts: [{ id: 'all', asset: 'ball', is: 'inside', at: { x: 0, y: 0, size: 1e-3 } }],
      },
    );
    const outside = (id: string) => (id === 'ball' ? { asset: 'mind', part: 'all' } : undefined);
    const world = await settle([ball, stone, grain, mind], outside);
    expect(paths(world, '', 300, 2e9)).toContain('');
  });

  it('goes out to a whole of which not every part is in the library', async () => {
    const whole = make(
      'whole',
      { draw: () => {} },
      {
        parts: [
          { id: 'here', asset: 'grain', is: 'inside', at: { x: 0, y: 0, size: 0.1 } },
          { id: 'gone', asset: 'not-made-yet', is: 'inside', at: { x: 0.3, y: 0, size: 0.1 } },
        ],
      },
    );
    const world = await settle([grain, whole], () => ({ asset: 'whole', part: 'here' }));
    expect(world.root.whole!.parts.map((p) => p.part!.id)).toEqual(['here']);
  });

  it('a part that shrinks away to nothing, or is put nowhere, does not take the camera with it', async () => {
    for (const size of [0, Number.NaN]) {
      const whole = make(
        'whole',
        { draw: () => {} },
        {
          parts: [
            {
              id: 'part',
              asset: 'grain',
              is: 'inside',
              at: ({ ago }) => ({ x: ago > 1e9 ? size : 0.1, y: 0, size: ago > 1e9 ? size : 0.1 }),
            },
          ],
        },
      );
      const world = await settle([whole, grain]);
      const camera = new Camera(world, screen);
      camera.fly(world.find('part')!, at(0), { seconds: 0 });
      for (const ago of [0, 2e9, 0]) {
        const now = at(ago);
        for (let i = 0; i < 200; i++) {
          camera.zoom(ago > 1e9 ? 0.98 : 1.02);
          camera.tick(1 / 60, now);
          const bodies = world.survey(camera.held, camera.frame, screen, now);
          camera.follow(bodies, now);
          camera.hold(bodies);
        }
        const { x, y, px } = camera.frame;
        expect(Number.isFinite(x + y + px)).toBe(true);
      }
      camera.fly(world.root, at(0), { seconds: 0 });
      expect(paths(world, camera.held.path, camera.frame.px, 0)).toContain('');
    }
  });
});

describe('a hand', () => {
  const here = { x: 195, y: 422, px: 100, turn: 0 };
  const away = { ...here, x: -5000 };
  const setUp = async (runs: boolean) => {
    const own = new Library([entry(top(runs))]);
    await own.load('top');
    const world = new World({ library: own, root: 'top' });
    const look = (frame: Frame) => world.survey(world.root, frame, screen, at(0));
    const state = () => world.handOf(world.root) as { turned: number; speed: number };
    return { world, look, state };
  };

  it('goes on after it is let go, in the same steps however the pictures fall, and comes to rest', async () => {
    const turned: number[] = [];
    for (const rate of [60, 23]) {
      const { world, look, state } = await setUp(false);
      look(here);
      expect(world.tick(0.5, at(0))).toBe(false);
      world.setHand(world.root, { turned: 0, speed: 1 });
      let pictures = 0;
      while (world.tick(1 / rate, at(0)) && pictures++ < 1e4) look(here);
      expect(pictures).toBeLessThan(1e4);
      turned.push(state().turned);
    }
    expect(turned[0]).toBeGreaterThan(0);
    expect(turned[1]).toBe(turned[0]);
  });

  it('moves by the same amount for every picture, though the browser counts in whole milliseconds', async () => {
    const { world, look, state } = await setUp(false);
    look(here);
    world.setHand(world.root, { turned: 0, speed: 1 });
    // the clock of a browser that says 16, 17, 17 where a sixtieth of a second has passed each time
    const by: number[] = [];
    for (let i = 0; i < 60; i++) {
      const { turned, speed } = state();
      world.tick((i % 3 === 0 ? 16 : 17) / 1000, at(0));
      by.push((state().turned - turned) / speed);
      look(here);
    }
    expect(Math.max(...by) / Math.min(...by)).toBeLessThan(1.001);
  });

  it('runs by itself if it is made to, but not out of sight, and not for a reader who wants it still', async () => {
    const { world, look, state } = await setUp(true);
    look(here);
    expect(world.tick(0.05, at(0), true)).toBe(false);
    expect(state().turned).toBe(0);
    expect(world.tick(0.05, at(0))).toBe(true);
    const { turned } = state();
    expect(turned).toBeGreaterThan(0);
    look(away);
    expect(world.tick(0.05, at(0))).toBe(false);
    expect(state().turned).toBe(turned);
    look(here);
    expect(world.tick(0.05, at(0))).toBe(true);
    expect(state().turned).toBeGreaterThan(turned);
  });
});

describe('the camera', () => {
  it('takes hold of what the reader comes to, and nothing moves by it', () => {
    const world = new World({ library, root: 'ball' });
    const camera = new Camera(world, screen, { fill: 0.8 });
    const now = at(0);
    const survey = () => world.survey(camera.held, camera.frame, screen, now);
    const seen: string[] = [];
    let last = camera.held.path;
    for (let i = 0; i < 900; i++) {
      const bodies = survey();
      // the zoom is towards the stone, and then towards the grain within it
      const aim =
        bodies.find((b) => b.path === (camera.held.path === '' ? 'stone' : 'stone/grain')) ?? bodies.at(-1)!;
      camera.pan((screen.width / 2 - aim.frame.x) * 0.2, (screen.height / 2 - aim.frame.y) * 0.2);
      camera.zoom(1.02);
      const before = survey();
      camera.follow(before, now);
      const after = survey();
      before.forEach((b) => {
        const same = after.find((a) => a.path === b.path)!;
        near(b.frame, same.frame, 1e-4);
      });
      camera.hold(after);
      if (camera.held.path !== last) seen.push(camera.held.path);
      last = camera.held.path;
    }
    expect(seen).toEqual(['stone', 'stone/grain']);
    for (let i = 0; i < 1500; i++) {
      camera.zoom(1 / 1.02);
      camera.follow(survey(), now);
      camera.hold(survey());
    }
    expect(camera.held.path).toBe('');
  });

  it('flies to a thing and is exactly there', () => {
    const world = new World({ library, root: 'ball' });
    const camera = new Camera(world, screen);
    camera.fly(world.find('stone/grain')!, at(0), { fill: 0.5 });
    let before = camera.frame;
    let most = 0;
    while (camera.tick(1 / 60)) {
      most = Math.max(most, Math.abs(Math.log(camera.frame.px / before.px)));
      before = camera.frame;
    }
    expect(camera.frame).toEqual({ x: 195, y: 422, px: 195, turn: 0 });
    // never more than a third larger from one picture to the next
    expect(most).toBeLessThan(0.3);
  });

  it('says how far it has gone, unbroken when it takes hold of something else', () => {
    const world = new World({ library, root: 'ball' });
    const camera = new Camera(world, screen, { fill: 0.8 });
    const now = at(0);
    const [mx, my] = [screen.width / 2, screen.height / 2];
    // a mark on the page itself, carried only by what the camera says of itself
    let mark = { x: 260, y: 300, px: 50, turn: 0 };
    const carry = (m: Moved) => {
      const by = Math.exp(m.zoom);
      const [cos, sin] = [Math.cos(m.turn) * by, Math.sin(m.turn) * by];
      const [x, y] = [mark.x - mx, mark.y - my];
      mark = {
        x: mx + m.x + x * cos - y * sin,
        y: my + m.y + x * sin + y * cos,
        px: mark.px * by,
        turn: mark.turn + m.turn,
      };
    };
    const place = outOf(world.frameOf(world.root, camera.held, camera.frame, now), {
      x: (camera.frame.x - mark.x) / mark.px,
      y: (camera.frame.y - mark.y) / mark.px,
      size: camera.frame.px / mark.px,
    });
    near(place, mark);
    const check = () => {
      const root = world.frameOf(world.root, camera.held, camera.frame, now);
      const true_ = outOf(root, {
        x: (195 - 260) / 50,
        y: (422 - 300) / 50,
        size: 312 / 50,
      });
      expect(mark.px / true_.px).toBeCloseTo(1, 6);
      expect(mark.turn).toBeCloseTo(true_.turn, 9);
      expect(Math.hypot(mark.x - true_.x, mark.y - true_.y) / mark.px).toBeLessThan(1e-6);
    };
    const follow = () => {
      const bodies = world.survey(camera.held, camera.frame, camera.screen, now);
      camera.follow(bodies, now);
      camera.hold(bodies);
      carry(camera.takeMoved());
    };
    camera.zoom(3, 40, 600);
    camera.pan(-20, 33);
    follow();
    check();
    camera.fly(world.find('moon/grain')!, now);
    while (camera.tick(1 / 30)) carry(camera.takeMoved());
    carry(camera.takeMoved());
    expect(camera.held.path).toBe('moon/grain');
    check();
    camera.fly(world.root, now);
    while (camera.tick(1 / 30)) follow();
    follow();
    check();
    expect(camera.takeMoved()).toEqual({ x: 0, y: 0, zoom: 0, turn: 0 });
  });

  it('keeps a place that can be come back to', () => {
    const world = new World({ library, root: 'ball' });
    const camera = new Camera(world, screen);
    camera.zoom(3, 100, 200);
    const kept = JSON.parse(JSON.stringify(camera.standpoint));
    const other = new Camera(world, { width: 1360, height: 800 });
    expect(other.stand(kept)).toBe(true);
    expect(other.standpoint.x).toBeCloseTo(kept.x, 9);
    expect(other.standpoint.size).toBeCloseTo(kept.size, 9);
    expect(other.stand({ in: 'nowhere', x: 0, y: 0, size: 1 })).toBe(false);
  });
});

describe('the tempo of what the reader is close to', () => {
  it('is the same whichever thing the camera holds, and grows on the way in', () => {
    const world = new World({ library, root: 'ball' });
    const frame = { x: 195, y: 422, px: 100, turn: 0 };
    const share = (px: number) =>
      leanings(world, world.root, { ...frame, px }, screen, 0, AGES).map(([, much]) => much);
    expect(share(100)).toEqual([]);
    expect(share(300)[0]).toBeGreaterThan(0);
    expect(share(300)[0]).toBeLessThan(share(420)[0]!);
    expect(share(800)).toEqual([1]);
    const moon = world.find('moon')!;
    const held = world.frameOf(moon, world.root, { ...frame, px: 420 }, at(0));
    expect(leanings(world, moon, held, screen, 0, AGES)[0]![1]).toBeCloseTo(share(420)[0]!, 9);
    // before it was there, there is nothing to slow down for, and time passes as it does for the whole
    const clock = new Clock({ tempo: AGES, ago: 13e9 });
    clock.lean(leanings(world, world.root, { ...frame, px: 800 }, screen, 13e9, AGES));
    clock.step(-0.1);
    expect(AGES.stepAt(clock.ago)).toBeCloseTo(AGES.stepAt(13e9) - 0.1, 9);
  });
});

describe('time close to a thing', () => {
  const close = { x: 195, y: 422, px: 800, turn: 0 };

  it('goes at the pace of the thing however deep in it the reader is', async () => {
    const world = new World({ library, root: 'ball' });
    const pace = (path: string, px: number): number => {
      const clock = new Clock({ tempo: AGES, ago: 2.5e9 });
      clock.lean(leanings(world, world.find(path)!, { ...close, px }, screen, clock.ago, AGES));
      clock.step(0.5);
      return clock.ago;
    };
    expect(pace('', 800)).toBeCloseTo(3e9, -7);
    // in the grain in the stone in the ball, which is then a hundred thousand times as tall again
    for (const px of [100, 1e4, 1e9, 1e14]) expect(pace('stone/grain', px)).toBe(pace('', 800));
  });

  it('comes back to the same moment when the hand does, through the beginning of a thing too', async () => {
    const world = new World({ library, root: 'ball' });
    for (const px of [250, 420, 800]) {
      const clock = new Clock({ tempo: AGES, ago: 3.2e9 });
      const lean = () => clock.lean(leanings(world, world.root, { ...close, px }, screen, clock.ago, AGES));
      const go = (steps: number): void => {
        lean();
        clock.step(steps);
      };
      for (let i = 0; i < 60; i++) go(0.03);
      expect(clock.ago).toBeGreaterThan(4.1e9);
      for (let i = 0; i < 60; i++) go(-0.03);
      expect(clock.ago / 3.2e9).toBeCloseTo(1, 9);
    }
  });

  it('has the stops of the thing, and beyond its life those of the whole', () => {
    const world = new World({ library, root: 'ball' });
    const clock = new Clock({ tempo: AGES });
    clock.lean(leanings(world, world.root, close, screen, 0, AGES));
    expect(clock.pace.stops).toEqual([0, 1e9, 2e9, 3e9, 4e9, 4.6e9, 13.6e9, 13.79962e9, 13.8e9]);
  });
});

describe('a flight', () => {
  it('has no jump in the middle, however different the two ends are', () => {
    for (const ratio of [1, 1.0000001, 3, 1e-3, 1e6, 1e11]) {
      for (const far of [0, 1e-9, 0.4, 5, 300]) {
        const from = { x: 195, y: 422, px: 300, turn: 0 };
        const px = 300 * ratio;
        const to = { x: 195 - far * px, y: 422, px, turn: 0 };
        const way = flight(from, to, screen);
        const steps = 4000;
        let a = way.at(0);
        for (let i = 1; i <= steps; i++) {
          const b = way.at(i / steps);
          // where the middle of the screen was, seen from the next picture
          const shift = Math.abs(195 - (b.x + ((195 - a.x) / a.px) * b.px));
          expect(shift).toBeLessThan(((way.length + 1) * 390 * 4) / steps);
          expect(Math.abs(Math.log(b.px / a.px))).toBeLessThan(((way.length + 1) * 4) / steps);
          a = b;
        }
      }
    }
  });
});

describe('the rules of the space', () => {
  const sources = new Set(['a-book']);
  it('find nothing wrong with what is right', () => {
    for (const a of [ball, stone, grain]) expect(faultsOf(a.facts, library, sources)).toEqual([]);
  });
  it('find what is wrong', () => {
    const wrong = {
      ...ball.facts,
      id: 'Ball',
      place: { size: 10, complexity: 0, life: { from: 5e9 }, source: 'no-book' },
      changes: {
        time: [
          { at: 6e9, id: 'a', say: 'It is hot.', set: { heat: 1, colour: 2 }, source: 'a-book' },
          { at: 1e9, id: 'a', say: 'no sentence', set: {}, source: { guess: '' } },
        ],
        complexity: [{ at: 2, id: 'b', say: 'More.', set: { heat: 1 }, source: 'a-book' }],
      },
      stops: [3, 2],
    };
    const found = faultsOf(wrong as never, library, sources);
    const said = found.map((f) => `${f.rule}: ${f.what}`).join('\n');
    for (const hint of [
      'lower case',
      'no-book',
      'outside its life',
      'colour',
      'twice',
      'not a sentence',
      'does not say why',
      'Complexity runs',
      'along both',
      'is itself only',
      'came after it',
      'stops go',
    ]) {
      expect(said).toContain(hint);
    }
  });
});
