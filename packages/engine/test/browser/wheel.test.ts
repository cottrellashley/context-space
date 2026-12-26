import type { Page } from 'playwright-core';
import { describe, expect, it } from 'vitest';
import type { Told } from '../worlds.ts';
import { DESK } from './browser.ts';
import { ready } from './ready.ts';
import { useLab } from './use-lab.ts';

const open = useLab();

/** One turn of a wheel that clicks, as Chrome tells of it. */
const CLICK = 120;

/** The most that a picture went on from the one before it, in steps of time and as a power of e. */
const most = (page: Page) =>
  page.evaluate(() => {
    const { stage, drawn } = lab.sets[0]!;
    let [steps, zoom] = [0, 0];
    for (let i = 1; i < drawn.length; i++) {
      const [a, b] = [drawn[i - 1]!, drawn[i]!];
      steps = Math.max(steps, Math.abs(stage.clock.pace.stepAt(b.ago) - stage.clock.pace.stepAt(a.ago)));
      if (a.held === b.held) zoom = Math.max(zoom, Math.abs(Math.log(b.frame.px / a.frame.px)));
    }
    return { steps, zoom };
  });

describe('a wheel with clicks', () => {
  it('moves time without a jump, by half a step for each, and back again to the same moment', async () => {
    const { page } = await open(DESK);
    const world = await ready(page, { world: 'chart', fill: 0.97, ago: 1e9 });
    await page.mouse.move(680, 400);
    const before = await world.steps();
    await page.mouse.wheel(0, CLICK);
    await world.settle();
    expect((await world.steps()) - before).toBeCloseTo(0.5, 6);
    expect((await most(page)).steps).toBeLessThan(0.25);
    for (let i = 0; i < 3; i++) await page.mouse.wheel(0, CLICK);
    await world.settle();
    expect((await world.steps()) - before).toBeCloseTo(2, 6);
    for (let i = 0; i < 4; i++) {
      await page.mouse.wheel(0, -CLICK);
      await world.frames(3);
    }
    await world.settle();
    expect((await world.ago()) / 1e9).toBeCloseTo(1, 9);
  });

  it('goes in with a key held, towards what is under the pointer', async () => {
    const { page } = await open(DESK);
    const world = await ready(page, { world: 'ball' });
    await page.mouse.move(800, 300);
    const before = await world.frame();
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -CLICK);
    await world.settle();
    await page.mouse.wheel(0, -CLICK);
    await world.settle();
    await page.keyboard.up('Control');
    const after = await world.frame();
    const by = after.px / before.px;
    expect(by).toBeCloseTo(Math.exp(2 * 60 * 0.0085), 6);
    expect(after.x).toBeCloseTo(800 + (before.x - 800) * by, 1);
    expect(after.y).toBeCloseTo(300 + (before.y - 300) * by, 1);
    expect((await most(page)).zoom).toBeLessThan(0.3);
  });
});

describe('a pad', () => {
  /** Two fingers on a pad: a little every few milliseconds. */
  const swipe = async (page: Page, dx: number, dy: number, times: number): Promise<void> => {
    for (let i = 0; i < times; i++) await page.mouse.wheel(dx, dy);
  };

  it('is followed exactly', async () => {
    const { page } = await open(DESK);
    const world = await ready(page, { world: 'chart', fill: 0.97, ago: 1e9 });
    await page.mouse.move(680, 400);
    const before = await world.steps();
    await swipe(page, 0, 12, 10);
    await world.frames(1);
    expect((await world.steps()) - before).toBeCloseTo(0.5, 9);
    await swipe(page, 0, -12, 10);
    await world.settle();
    expect((await world.ago()) / 1e9).toBeCloseTo(1, 9);
  });

  it('moves across when the fingers go sideways, in what the reader has gone into', async () => {
    const { page } = await open(DESK);
    const world = await ready(page, { world: 'ball', ago: 1e6 });
    await world.zoom(3);
    await page.mouse.move(680, 400);
    const before = await world.frame();
    await swipe(page, 15, 2, 10);
    await world.settle();
    expect((await world.frame()).x).toBeCloseTo(before.x - 150, 6);
    expect(await world.ago()).toBe(1e6);
  });
});

describe('two fingers on a pad in Safari', () => {
  it('go in and out by gestures of its own', async () => {
    const { page } = await open(DESK);
    const world = await ready(page, { world: 'ball' });
    const { px } = await world.frame();
    // made up here, because Chrome says the same thing with a wheel
    const left = await page.evaluate(async () => {
      const { host } = lab.sets[0]!;
      let prevented = true;
      for (const [name, scale] of [
        ['gesturestart', 1],
        ['gesturechange', 1.2],
        ['gesturechange', 1.5],
        ['gestureend', 1.5],
        ['gesturestart', 1],
        ['gesturechange', 0.8],
      ] as const) {
        const e = new Event(name, { bubbles: true, cancelable: true });
        Object.assign(e, { scale, clientX: 700, clientY: 400 });
        host.dispatchEvent(e);
        prevented &&= e.defaultPrevented;
        await lab.frames(1);
      }
      return prevented;
    });
    expect(left).toBe(true);
    expect((await world.frame()).px / px).toBeCloseTo(1.2, 6);
  });
});

describe('the keyboard', () => {
  it('moves time with the arrows, evenly while one is held down', async () => {
    const { page } = await open(DESK);
    const world = await ready(page, { world: 'chart', fill: 0.97, ago: 1e6 });
    await page.focus('.full');
    const before = await world.steps();
    await page.keyboard.press('ArrowDown');
    await world.settle();
    expect((await world.steps()) - before).toBeCloseTo(0.25, 6);
    await page.keyboard.press('ArrowUp');
    await world.settle();
    expect((await world.ago()) / 1e6).toBeCloseTo(1, 9);
    // held down for half a second, it goes further than any number of presses in that time would
    for (let i = 0; i < 16; i++) {
      await page.keyboard.down('ArrowDown');
      await page.waitForTimeout(24);
    }
    await page.keyboard.up('ArrowDown');
    await world.settle();
    expect((await world.steps()) - before).toBeGreaterThan(1);
    expect((await most(page)).steps).toBeLessThan(0.15);
  });

  it('goes from stop to stop, and two stops for two presses', async () => {
    const { page } = await open(DESK);
    const world = await ready(page, { world: 'chart', fill: 0.97 });
    await page.focus('.full');
    await page.keyboard.press('PageDown');
    await page.keyboard.press('PageDown');
    await world.settle();
    expect(await world.ago()).toBe(3e5);
    await page.keyboard.press('PageUp');
    await world.settle();
    expect(await world.ago()).toBe(6e3);
  });

  it('goes from thing to thing, in to one and out again as far as there is anything to go out of', async () => {
    const { page } = await open(DESK);
    const world = await ready(page, { world: 'ball' });
    await world.zoom(2);
    await page.focus('.full');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    const chosen = await world.chosen();
    expect(chosen).not.toBe('');
    await page.keyboard.press('Enter');
    await world.settle();
    expect(await world.held()).toBe(chosen);
    await page.keyboard.press('Escape');
    await world.settle();
    expect(await world.held()).toBe('');
    expect((await world.frame()).px).toBeCloseTo(680, 6);
    // in once more by hand, and out by one press to all of it
    await world.zoom(5);
    await page.keyboard.press('Escape');
    await world.settle();
    expect((await world.frame()).px).toBeCloseTo(680, 6);
    // and now there is nothing left to come out of, and the page can have the key
    const left = await page.evaluate(() => {
      const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
      lab.sets[0]!.host.dispatchEvent(e);
      return e.defaultPrevented;
    });
    expect(left).toBe(false);
  });

  it('comes out two at once for two presses', async () => {
    const { page } = await open(DESK);
    const world = await ready(page, { world: 'nest' });
    await page.evaluate(() => {
      lab.sets[0]!.stage.go('in/in/in', { seconds: 0 });
    });
    await page.focus('.full');
    await page.keyboard.press('Escape');
    await world.frames(3);
    await page.keyboard.press('Escape');
    await world.settle();
    expect(await world.held()).toBe('in');
  });

  it('moves what can be handled, for a reader who has no hand to drag it with', async () => {
    const { page } = await open(DESK);
    const world = await ready(page, { world: 'knob', ago: 1e6 });
    await page.focus('.full');
    await page.keyboard.press('Shift+ArrowUp');
    await page.keyboard.press('Shift+Enter');
    // there is only the one thing here, so left and right have nothing else to do
    await page.keyboard.press('ArrowLeft');
    const { all } = await world.hand<Told>();
    expect(all).toEqual([
      { kind: 'key', key: 'up' },
      { kind: 'key', key: 'enter' },
      { kind: 'key', key: 'left' },
    ]);
    expect(await world.ago()).toBe(1e6);
  });
});

describe('a reader who has asked for less motion', () => {
  it('is taken there at once by whatever they do, and nothing goes on by itself', async () => {
    const { page, fingers } = await open(undefined, { still: true });
    const world = await ready(page, { world: 'chart', fill: 0.97, ago: 1e6 });
    // a hundred things are on the screen that would move of their own accord
    expect(await page.evaluate(() => lab.rest())).toBe(true);
    const drawn = (await world.drawn()).length;
    await page.waitForTimeout(300);
    expect((await world.drawn()).length).toBe(drawn);

    const before = await world.steps();
    await fingers.swipe([200, 300], [200, 420], { ms: 100 });
    await world.frames(2);
    const steps = await world.steps();
    expect(steps - before).toBeGreaterThan(0.7);
    await world.settle();
    expect(await world.steps()).toBe(steps);

    const { x, y } = await world.frame('pebble-0');
    await fingers.tap([x, y]);
    await fingers.tap([x, y]);
    await world.frames(2);
    expect((await world.frame('pebble-0')).px).toBeCloseTo(312, 6);
    expect(await page.evaluate(() => lab.sets[0]!.stage.camera.moving)).toBe(false);

    await page.focus('.full');
    await page.keyboard.press('Escape');
    await page.keyboard.press('PageDown');
    await world.frames(2);
    expect(await world.held()).toBe('');
    expect(await world.ago()).toBe(6e8);
    // and what is past an end is back at it with the next picture
    await fingers.down(1, [60, 200]);
    await fingers.down(2, [330, 640]);
    for (let i = 1; i <= 10; i++) {
      await fingers.move({ 1: [60 + i * 12, 200 + i * 20], 2: [330 - i * 12, 640 - i * 20] });
    }
    await fingers.up(1, 200);
    await fingers.up(2, 100);
    await world.frames(3);
    expect((await world.frame()).px).toBeCloseTo(844 * 0.4, 3);
  });
});
