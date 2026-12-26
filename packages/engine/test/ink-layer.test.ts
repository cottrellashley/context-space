import { type Canvas, createCanvas } from '@napi-rs/canvas';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  asset,
  BOARD,
  CanvasPen,
  drawBody,
  entry,
  facts,
  guess,
  inkLayer,
  Library,
  type Picture,
  World,
} from '../src/index.ts';
import { difference, nowAt } from '../src/testing/index.ts';

/** A box that falls from a long way above the place where it comes to lie. */
const box = asset(
  facts({
    id: 'box',
    name: 'a box',
    say: 'A box that is let fall.',
    realm: 'matter',
    place: {
      size: 1,
      complexity: 0,
      life: { from: 4e9, rise: 2e9 },
      source: guess('It was made up for a test.'),
    },
    values: {},
  }),
  { draw: (pen, { presence }) => pen.fill((to) => to.rect(-0.4, -0.4 - 2 * (1 - presence), 0.8, 0.8)) },
);

const screen = { width: 200, height: 200 };

/** The screen at a moment: once as the layer makes it, and once drawn straight on to the page. In chalk, which shows. */
async function both(ago: number): Promise<{ layer: Canvas; page: Canvas; presence: number }> {
  const library = new Library([entry(box)]);
  await library.load('box');
  const world = new World({ library, root: 'box' });
  const bodies = world.survey(world.root, { x: 100, y: 140, px: 60, turn: 0 }, screen, nowAt(ago, 0));
  const [layer, page] = [createCanvas(200, 200), createCanvas(200, 200)];
  const context = (of: Canvas) => of.getContext('2d') as unknown as CanvasRenderingContext2D;
  inkLayer().draw(context(layer), {
    bodies,
    screen,
    dpr: 1,
    inks: BOARD,
    still: false,
    hurried: false,
  } as unknown as Picture);
  for (const body of bodies) drawBody(new CanvasPen(context(page), BOARD), body);
  return { layer, page, presence: bodies[0]!.view.presence };
}

describe('the layer of drawings', () => {
  // it keeps small drawings on canvases of their own, and there is no page here to make them
  beforeAll(() => vi.stubGlobal('document', { createElement: () => createCanvas(1, 1) }));
  afterAll(() => vi.unstubAllGlobals());

  it('prints a small drawing just as it would be drawn', async () => {
    const { layer, page, presence } = await both(0);
    expect(presence).toBe(1);
    expect(difference(layer, page)).toBe(0);
  });

  it('does not cut off what is still on its way, outside its bounds', async () => {
    const { layer, page, presence } = await both(3e9);
    expect(presence).toBeCloseTo(0.5);
    expect(difference(layer, page)).toBe(0);
    // the box is there to be seen, and a good way above where it will lie
    expect(difference(page, createCanvas(200, 200))).toBeGreaterThan(0.01);
  });
});
