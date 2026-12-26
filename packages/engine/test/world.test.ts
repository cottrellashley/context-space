import { beforeAll, describe, expect, it } from 'vitest';
import {
  bodyAt,
  Camera,
  type Frame,
  faultsOf,
  flight,
  into,
  type Library,
  type Now,
  outOf,
  presenceOf,
  tempo,
  World,
} from '../src/index.ts';
import { ball, grain, shelf, stone } from './fixtures.ts';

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
