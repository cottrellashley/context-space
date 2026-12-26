import { expect, it } from 'vitest';
import {
  asset,
  type Body,
  Camera,
  controls,
  entry,
  type Frame,
  type Gesture,
  Library,
  type Stage,
  World,
} from '../src/index.ts';
import { nowAt } from '../src/testing/index.ts';
import { grain, shelf } from './fixtures.ts';

/** A thing that notes what is done to it, and can be taken hold of within 20 pixels of its middle. */
const noted = asset(grain.facts, {
  draw: () => {},
  hand: {
    hint: 'Take hold of it.',
    start: [] as readonly Gesture['kind'][],
    on: (state, gesture) => [...state, gesture.kind],
    over: (_, x, y, view) => Math.hypot(x, y) < 20 / view.px,
  },
});

const screen = { width: 390, height: 844 };

/** A stage on a page that is not there, with the controls on it. What is given back is a finger. */
function handled(parts: object): (id: number, does: 'down' | 'move' | 'up', x: number, y: number) => void {
  const heard = new Map<string, (event: unknown) => void>();
  const host = {
    style: {},
    clientLeft: 0,
    clientTop: 0,
    hasAttribute: () => true,
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    setPointerCapture: () => {},
    addEventListener: (name: string, listener: (event: unknown) => void) => heard.set(name, listener),
    removeEventListener: () => {},
  };
  const clock = { moving: false, stop: () => {}, step: () => {}, glide: () => {} };
  controls(Object.assign(parts, { host, clock, wake: () => {} }) as unknown as Stage);
  const finger = { button: 0, pointerType: 'touch', target: { closest: () => null } };
  let timeStamp = 0;
  return (pointerId, does, clientX, clientY) => {
    timeStamp += 8;
    const which = { type: `pointer${does}`, pointerId, isPrimary: pointerId === 1 };
    heard.get(`pointer${does}`)!({ ...finger, ...which, timeStamp, clientX, clientY });
  };
}

/** What a thing has noted when a finger comes down, moves 30 pixels and is lifted. */
async function draggedFrom(frame: Frame, x: number): Promise<unknown> {
  const library = new Library([entry(noted)]);
  await library.load('grain');
  const world = new World({ library, root: 'grain' });
  const bodies: readonly Body[] = world.survey(world.root, frame, screen, nowAt(0, 0));
  const camera = { moving: false, stop: () => {}, pan: () => {}, glide: () => {}, screen };
  const finger = handled({ camera, world, bodies, at: () => bodies[0] });
  finger(1, 'down', x, frame.y);
  finger(1, 'move', x + 30, frame.y);
  finger(1, 'up', x + 30, frame.y);
  return world.handOf(world.root);
}

it('lets a hand say how near to a thing a finger has to come, in pixels, however large the thing is', async () => {
  for (const px of [60, 300]) {
    const frame = { x: 195, y: 400, px, turn: 0 };
    expect(await draggedFrom(frame, 210), `${px} pixels tall`).toEqual(['grab', 'drag', 'release']);
    expect(await draggedFrom(frame, 220), `${px} pixels tall`).toEqual([]);
  }
});

it('opens a small thing under two fingers that were put down beside it', async () => {
  const library = shelf();
  for (const id of ['ball', 'stone', 'grain']) await library.load(id);
  const world = new World({ library, root: 'ball' });
  const camera = new Camera(world, screen);
  camera.stand({ in: 'stone', x: 0, y: 0, size: 0.05 });
  const finger = handled({
    camera,
    world,
    at: () => undefined,
    get bodies() {
      return world.survey(camera.held, camera.frame, screen, nowAt(0, 0));
    },
  });
  // the stone is 20 pixels tall in the middle of the screen, and the middle of the two fingers is 32 beside it
  const [x, y] = [195 + 25, 422 - 20];
  finger(1, 'down', x - 30, y);
  finger(2, 'down', x + 30, y);
  for (let half = 31; half <= 240; half++) {
    finger(1, 'move', x - half, y);
    finger(2, 'move', x + half, y);
  }
  expect(camera.frame.px).toBeCloseTo(8 * 0.05 * 390, 3);
  expect(Math.hypot(camera.frame.x - x, camera.frame.y - y)).toBeLessThan(5);
});
