import { expect, it } from 'vitest';
import {
  asset,
  type Body,
  controls,
  entry,
  type Frame,
  type Gesture,
  Library,
  type Stage,
  World,
} from '../src/index.ts';
import { nowAt } from '../src/testing/index.ts';
import { grain } from './fixtures.ts';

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

/** The controls on a page that is not there: a finger comes down, moves 30 pixels and is lifted. */
async function draggedFrom(frame: Frame, x: number): Promise<unknown> {
  const library = new Library([entry(noted)]);
  await library.load('grain');
  const world = new World({ library, root: 'grain' });
  const screen = { width: 390, height: 844 };
  const bodies: readonly Body[] = world.survey(world.root, frame, screen, nowAt(0, 0));
  const heard = new Map<string, (event: unknown) => void>();
  const host = {
    style: {},
    hasAttribute: () => true,
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    setPointerCapture: () => {},
    addEventListener: (name: string, listener: (event: unknown) => void) => heard.set(name, listener),
    removeEventListener: () => {},
  };
  const clock = { moving: false, stop: () => {}, step: () => {}, glide: () => {} };
  const camera = { moving: false, stop: () => {}, pan: () => {}, glide: () => {}, screen };
  const stage = { host, clock, camera, world, bodies, at: () => bodies[0], wake: () => {} };
  controls(stage as unknown as Stage);
  const finger = { button: 0, pointerId: 1, pointerType: 'touch', target: { closest: () => null } };
  const at = (name: string, clientX: number) =>
    heard.get(name)!({ ...finger, type: name, clientX, clientY: frame.y });
  at('pointerdown', x);
  at('pointermove', x + 30);
  at('pointerup', x + 30);
  return world.handOf(world.root);
}

it('lets a hand say how near to a thing a finger has to come, in pixels, however large the thing is', async () => {
  for (const px of [60, 300]) {
    const frame = { x: 195, y: 400, px, turn: 0 };
    expect(await draggedFrom(frame, 210), `${px} pixels tall`).toEqual(['grab', 'drag', 'release']);
    expect(await draggedFrom(frame, 220), `${px} pixels tall`).toEqual([]);
  }
});
