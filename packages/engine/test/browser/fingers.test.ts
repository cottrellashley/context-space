import { describe, expect, it } from 'vitest';
import type { Spot } from './browser.ts';
import { ready, STEP } from './ready.ts';
import { useLab } from './use-lab.ts';

const open = useLab();

describe('one finger up and down', () => {
  it('moves time by just as much as it moves, and back again to the same moment', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'chart', fill: 0.97, ago: 1e9 });
    const [ago, before] = [await world.ago(), await world.steps()];
    await fingers.down(1, [200, 300]);
    await fingers.move({ 1: [200, 310] });
    await world.frames(2);
    const began = await world.steps();
    for (let y = 310; y < 610; y += 20) await fingers.move({ 1: [203, y + 20] });
    await world.frames(2);
    expect((await world.steps()) - began).toBeCloseTo(300 / STEP, 6);
    // before it is a drag it is a touch, and the few pixels that takes are not made up for all at once
    expect(began).toBeCloseTo(before, 6);
    for (let y = 610; y > 310; y -= 20) await fingers.move({ 1: [203, y - 20] });
    await fingers.up(1, 200);
    await world.settle();
    expect((await world.ago()) / ago).toBeCloseTo(1, 9);
  });

  it('throws it, and it goes on, slows down and comes to rest', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'chart', fill: 0.97, ago: 1e6 });
    await fingers.swipe([200, 300], [200, 420], { ms: 100 });
    const left = await world.steps();
    expect(await world.settle()).toBe(true);
    const drawn = (await world.drawn()).filter((d) => d.hurried);
    const end = await world.steps();
    // 1200 pixels a second is nine steps, and it goes on for the better part of half a second at that
    expect(end - left).toBeGreaterThan(2);
    expect(end - left).toBeLessThan(5);
    // never back, and never by more at once than it went at first
    const steps = await page.evaluate(
      (all) => all.map((ago) => lab.sets[0]!.stage.clock.pace.stepAt(ago)),
      drawn.map((d) => d.ago),
    );
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i]! - steps[i - 1]!).toBeGreaterThanOrEqual(-1e-9);
      expect((steps[i]! - steps[i - 1]!) / Math.max(drawn[i]!.dt, 0.008)).toBeLessThan(13);
    }
  });

  it('does not throw it if it has stopped before it is lifted, or has been taken away', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'chart', fill: 0.97, ago: 1e6 });
    await fingers.swipe([200, 300], [200, 420], { ms: 100, rest: 120 });
    const held = await world.steps();
    await world.settle();
    expect(await world.steps()).toBeCloseTo(held, 9);

    await fingers.down(1, [200, 300]);
    for (let y = 300; y < 420; y += 12) await fingers.move({ 1: [200, y + 12] }, 10);
    await fingers.cancel();
    const taken = await world.steps();
    await world.settle();
    expect(await world.steps()).toBeCloseTo(taken, 9);
    expect(taken).toBeGreaterThan(held);
  });

  it('catches time as it flies past, and a touch that does chooses nothing', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'chart', fill: 0.97, ago: 1e6 });
    await fingers.swipe([200, 300], [200, 420], { ms: 100 });
    await world.frames(4);
    await fingers.down(1, [150, 500]);
    const caught = await world.ago();
    await world.frames(6);
    expect(await world.ago()).toBe(caught);
    await fingers.up(1, 60);
    await world.settle();
    expect(await world.ago()).toBe(caught);
    expect(await world.chosen()).toBeUndefined();
    // and the same finger can go on with it at once
    await fingers.swipe([200, 300], [200, 420], { ms: 100 });
    await world.frames(4);
    await fingers.down(1, [150, 500]);
    const before = await world.steps();
    await fingers.move({ 1: [150, 503] });
    await world.frames(2);
    expect((await world.steps()) - before).toBeCloseTo(3 / STEP, 6);
    await fingers.up(1, 200);
  });

  it('sideways moves what the reader has gone into, and not time', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'ball', ago: 1e6 });
    await world.zoom(4);
    const [ago, before] = [await world.ago(), await world.frame()];
    await fingers.swipe([300, 400], [180, 410], { ms: 300, rest: 200 });
    await world.settle();
    const after = await world.frame();
    expect(await world.ago()).toBe(ago);
    // all but the few pixels before it was a drag
    expect(before.x - after.x).toBeGreaterThan(105);
    expect(before.x - after.x).toBeLessThan(121);
    expect(after.y).toBeCloseTo(before.y, 6);
  });
});

describe('a touch', () => {
  it('chooses a thing, and one on nothing chooses nothing', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'chart', fill: 0.97 });
    const pebble = await world.frame('pebble-0');
    await fingers.tap([pebble.x, pebble.y]);
    expect(await world.chosen()).toBe('pebble-0');
    await world.frames(30);
    await fingers.tap([195, 3]);
    expect(await world.chosen()).toBeUndefined();
  });

  it('and another at once goes in to a small thing, until it fills the screen', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'chart', fill: 0.97 });
    const { x, y } = await world.frame('pebble-0');
    await fingers.tap([x, y]);
    await fingers.tap([x + 3, y - 2]);
    await world.frames(200);
    const after = await world.frame('pebble-0');
    expect(after.x).toBeCloseTo(195, 3);
    expect(after.y).toBeCloseTo(422, 3);
    expect(after.px).toBeCloseTo(312, 3);
    expect(await world.held()).toBe('pebble-0');
  });

  it('and another at once in a large thing goes closer to that place in it', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'ball' });
    await world.zoom(1.5);
    const before = await world.frame();
    const spot: Spot = [250, 380];
    await fingers.tap(spot);
    await fingers.tap(spot);
    await world.settle();
    const after = await world.frame();
    const by = after.px / before.px;
    expect(by).toBeGreaterThan(2.5);
    expect(by).toBeLessThan(4);
    expect(after.x).toBeCloseTo(spot[0] + (before.x - spot[0]) * by, 3);
    expect(after.y).toBeCloseTo(spot[1] + (before.y - spot[1]) * by, 3);
  });
});

describe('two fingers', () => {
  /** Where two points of the screen are in the units of the first thing. */
  const units = (frame: { x: number; y: number; px: number }, [x, y]: Spot): Spot => [
    (x - frame.x) / frame.px,
    (y - frame.y) / frame.px,
  ];

  it('keep what is under them under them, wherever they go', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'ball' });
    const from: [Spot, Spot] = [
      [150, 350],
      [230, 460],
    ];
    await fingers.down(1, from[0]);
    await fingers.down(2, from[1]);
    await world.frames(2);
    const before = await world.frame();
    const under = from.map((at) => units(before, at));
    // apart, together, and off to one side, as fingers do: each with a will of its own
    for (let i = 1; i <= 40; i++) {
      const far = 1 + 1.1 * Math.sin((i / 40) * 2.2);
      const middle = [190 + i * 1.5, 405 - i * 3];
      const at: [Spot, Spot] = [
        [middle[0]! - 40 * far, middle[1]! - 55 * far],
        [middle[0]! + 40 * far, middle[1]! + 55 * far],
      ];
      await fingers.move({ 1: at[0] }, 8);
      await fingers.move({ 2: at[1] }, 8);
      if (i % 10 === 0) {
        await world.frames(2);
        const now = await world.frame();
        for (const k of [0, 1] as const) {
          const [u, v] = units(now, at[k]);
          expect(Math.hypot(u - under[k]![0], v - under[k]![1]) * now.px).toBeLessThan(0.01);
        }
      }
    }
    await fingers.up(2);
    await fingers.up(1);
  });

  it('go on going in when they are thrown apart, and it comes to rest', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'ball' });
    await fingers.down(1, [180, 400]);
    await fingers.down(2, [210, 444]);
    for (let i = 1; i <= 8; i++) {
      await fingers.move({ 1: [180 - i * 6, 400 - i * 8], 2: [210 + i * 6, 444 + i * 8] }, 12);
    }
    await fingers.up(2, 4);
    await fingers.up(1, 20);
    const left = await world.frame();
    expect(await world.settle()).toBe(true);
    const after = await world.frame();
    expect(after.px / left.px).toBeGreaterThan(1.1);
    expect(after.px / left.px).toBeLessThan(4);
  });

  it('leave the one that stays behind alone, unless it goes on to do something', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'chart', fill: 0.97, ago: 1e8 });
    await fingers.down(1, [150, 350]);
    await fingers.down(2, [230, 460]);
    for (let i = 1; i <= 10; i++)
      await fingers.move({ 1: [150 - i * 3, 350 - i * 3], 2: [230 + i * 3, 460] });
    await fingers.up(2, 150);
    await world.frames(3);
    const before = await world.ago();
    // it slips a little as it is lifted, as they all do
    await fingers.move({ 1: [122, 330] });
    await world.frames(2);
    expect(await world.ago()).toBe(before);
    // and now it means it
    const steps = await world.steps();
    for (let y = 330; y < 480; y += 10) await fingers.move({ 1: [122, y + 10] });
    await world.frames(2);
    expect((await world.steps()) - steps).toBeGreaterThan(110 / STEP);
    await fingers.up(1, 200);
  });

  it('are not disturbed by a third, whichever of them is lifted first', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'ball' });
    await fingers.down(1, [150, 350]);
    await fingers.down(2, [230, 460]);
    await fingers.move({ 1: [140, 340], 2: [240, 470] });
    await world.frames(2);
    const before = await world.frame();
    await fingers.down(3, [300, 200]);
    await world.frames(2);
    expect(await world.frame()).toEqual(before);
    await fingers.up(1, 100);
    await world.frames(3);
    // nothing has moved, and the two that are left are two fingers like any others
    expect(await world.frame()).toEqual(before);
    await fingers.move({ 2: [240, 500], 3: [310, 180] });
    await world.frames(2);
    const after = await world.frame();
    expect(after.px / before.px).toBeCloseTo(Math.hypot(70, 320) / Math.hypot(60, 270), 6);
    await fingers.up(2, 100);
    await fingers.up(3, 100);
  });

  it('give a little at the ends, and it goes back when they are lifted', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'ball' });
    await fingers.down(1, [60, 200]);
    await fingers.down(2, [330, 640]);
    for (let i = 1; i <= 20; i++)
      await fingers.move({ 1: [60 + i * 6, 200 + i * 10], 2: [330 - i * 6, 640 - i * 10] });
    await world.frames(2);
    const held = await world.frame();
    await fingers.up(1, 200);
    await fingers.up(2, 100);
    expect(await world.settle()).toBe(true);
    const after = await world.frame();
    expect(held.px).toBeLessThan(390 * 0.39);
    expect(after.px).toBeCloseTo(390 * 0.4, 1);
    expect(after.x).toBeCloseTo(195, 0);
  });
});

describe('a finger whose lifting was never heard of', () => {
  it('is forgotten when another is put down', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'chart', fill: 0.97, ago: 1e8 });
    await page.evaluate(() => {
      const stop = (e: Event): void => {
        e.stopImmediatePropagation();
        window.removeEventListener('pointerup', stop, true);
      };
      window.addEventListener('pointerup', stop, true);
    });
    await fingers.swipe([200, 300], [200, 360], { ms: 100, rest: 200 });
    const [before, frame] = [await world.steps(), await world.frame()];
    await fingers.swipe([100, 500], [100, 607], { ms: 200, rest: 200 });
    await world.settle();
    expect((await world.steps()) - before).toBeGreaterThan(90 / STEP);
    expect(await world.frame()).toEqual(frame);
  });
});
