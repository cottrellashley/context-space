import { describe, expect, it } from 'vitest';
import type { Told } from '../worlds.ts';
import { DESK, type Spot } from './browser.ts';
import { ready, STEP } from './ready.ts';
import { useLab } from './use-lab.ts';

const open = useLab();

/** What the planet keeps of what was done to it. */
interface Spun {
  readonly turn: number;
  readonly speed: number;
  readonly held: boolean;
}
const kinds = (told: Told): string[] => told.all.map((g) => g.kind);

describe('a handle', () => {
  it('is dragged, and stays exactly under the finger from where it was taken hold of', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'knob' });
    const { px } = await world.frame();
    await fingers.down(1, [200, 425]);
    // the first of it is too little to be a drag, and is made up for when it becomes one
    await fingers.move({ 1: [203, 427] });
    let at: Spot = [203, 427];
    for (let i = 0; i < 20; i++) {
      at = [at[0] + 4, at[1] - 5];
      await fingers.move({ 1: at });
    }
    await world.frames(2);
    const told = await world.hand<Told>();
    expect(told.x).toBeCloseTo((at[0] - 195) / px, 9);
    expect(told.y).toBeCloseTo((at[1] - 422) / px, 9);
    // the ways it went come to the way it has gone
    const [grab, ...drags] = told.all;
    if (grab?.kind !== 'grab') throw new Error('It was not taken hold of.');
    const sum = [0, 0] as [number, number];
    for (const drag of drags) {
      if (drag.kind !== 'drag') throw new Error('It was not dragged.');
      sum[0] += drag.dx;
      sum[1] += drag.dy;
    }
    expect(grab.x + sum[0]).toBeCloseTo(told.x, 9);
    expect(grab.y + sum[1]).toBeCloseTo(told.y, 9);
    await fingers.up(1);
  });

  it('is held when it is dragged straight up as well, and time stands still', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'knob', ago: 1e6 });
    await fingers.swipe([195, 422], [195, 330], { ms: 200, rest: 200 });
    await world.settle();
    expect((await world.hand<Told>()).y).toBeCloseTo(-92 / 312, 6);
    expect(await world.ago()).toBe(1e6);
  });

  it('is told how fast it was going when it was thrown, and that it was not if the finger was taken away', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'knob' });
    const { px } = await world.frame();
    await fingers.swipe([195, 422], [275, 382], { ms: 100 });
    const thrown = (await world.hand<Told>()).all.at(-1)!;
    if (thrown.kind !== 'release') throw new Error('It was not let go.');
    expect(thrown.vx).toBeCloseTo(800 / px, 1);
    expect(thrown.vy).toBeCloseTo(-400 / px, 1);

    const from: Spot = [275, 382];
    await fingers.down(1, from);
    for (let i = 1; i <= 6; i++) await fingers.move({ 1: [from[0] - i * 10, from[1]] });
    await fingers.cancel();
    const taken = (await world.hand<Told>()).all.at(-1)!;
    expect(taken).toMatchObject({ kind: 'release', vx: 0, vy: 0 });
  });

  it('is let go where the finger was when a second one comes, and the two go in and out', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'knob' });
    const { px } = await world.frame();
    await fingers.down(1, [195, 422]);
    for (let i = 1; i <= 5; i++) await fingers.move({ 1: [195 + i * 8, 422] });
    await fingers.down(2, [300, 700]);
    const told = await world.hand<Told>();
    expect(told.all.at(-1)).toMatchObject({ kind: 'release', vx: 0, vy: 0 });
    const last = told.all.at(-1) as { x: number; y: number };
    expect(last.x).toBeCloseTo(40 / px, 6);
    expect(last.y).toBeCloseTo(0, 6);
    await fingers.move({ 1: [215, 382], 2: [320, 740] });
    await world.frames(2);
    expect((await world.frame()).px).toBeGreaterThan(px);
    expect((await world.hand<Told>()).all.length).toBe(told.all.length);
    await fingers.up(1, 200);
    await fingers.up(2);
  });
});

describe('a thing that can be held anywhere', () => {
  it('leaves time to a finger that sets off up or down', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'planet', ago: 1e6 });
    const before = await world.steps();
    await fingers.swipe([200, 380], [206, 480], { ms: 300, rest: 200 });
    await world.settle();
    expect((await world.steps()) - before).toBeGreaterThan(85 / STEP);
    expect((await world.hand<Spun>()).turn).toBe(0);
  });

  it('is turned by one that sets off sideways, wherever it goes then, and goes on when it is thrown', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'planet', ago: 1e6 });
    const { px } = await world.frame();
    await fingers.down(1, [160, 420]);
    for (let i = 1; i <= 8; i++) await fingers.move({ 1: [160 + i * 8, 420] });
    for (let i = 1; i <= 8; i++) await fingers.move({ 1: [224 + i * 4, 420 + i * 10] });
    await world.frames(2);
    const held = await world.hand<Spun>();
    expect(held.turn).toBeCloseTo((2 * 96) / px, 6);
    expect(held.held).toBe(true);
    await fingers.up(1);
    const thrown = await world.hand<Spun>();
    expect(thrown.speed).toBeGreaterThan(0);
    await page.evaluate(() => lab.rest());
    const after = await world.hand<Spun>();
    expect(after.turn).toBeGreaterThan(held.turn + 0.2);
    expect(after.speed).toBe(0);
    expect(await world.ago()).toBe(1e6);
  });

  it('is taken hold of by a finger that rests on it first, and then it can be moved any way', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'slab', ago: 1e6 });
    await fingers.down(1, [200, 420]);
    fingers.wait(260);
    for (let i = 1; i <= 8; i++) await fingers.move({ 1: [200, 420 - i * 9] });
    await fingers.up(1, 200);
    expect(kinds(await world.hand<Told>())).toEqual(['grab', ...Array(8).fill('drag'), 'release']);
    expect(await world.ago()).toBe(1e6);
  });

  it('is moved by a mouse any way at all, because a mouse has a wheel for time', async () => {
    const { page } = await open(DESK);
    const world = await ready(page, { world: 'slab', ago: 1e6 });
    await page.mouse.move(700, 420);
    expect(await page.evaluate(() => lab.sets[0]!.host.style.cursor)).toBe('grab');
    await page.mouse.down();
    await page.mouse.move(700, 300, { steps: 6 });
    expect(await page.evaluate(() => lab.sets[0]!.host.style.cursor)).toBe('grabbing');
    await page.mouse.up();
    expect(await page.evaluate(() => lab.sets[0]!.host.style.cursor)).toBe('grab');
    const told = await world.hand<Told>();
    expect(told.y).toBeCloseTo((300 - 425) / 680, 6);
    expect(await world.ago()).toBe(1e6);
  });

  it('is let go when the button was let go where nobody heard of it', async () => {
    const { page } = await open(DESK);
    const world = await ready(page, { world: 'slab' });
    await page.mouse.move(700, 420);
    await page.mouse.down();
    await page.mouse.move(760, 420, { steps: 6 });
    await page.evaluate(() => {
      const stop = (e: Event): void => {
        e.stopImmediatePropagation();
        window.removeEventListener('pointerup', stop, true);
      };
      window.addEventListener('pointerup', stop, true);
    });
    await page.mouse.up();
    await page.mouse.move(700, 500, { steps: 3 });
    const told = await world.hand<Told>();
    expect(told.all.at(-1)).toMatchObject({ kind: 'release', vx: 0, vy: 0 });
    expect(told.x).toBeCloseTo((760 - 680) / 680, 6);
  });

  it('is told of a touch in the units it stands in when it is turned', async () => {
    const { page, fingers } = await open();
    await page.evaluate(async () => {
      const { make, slab } = lab.worlds;
      const table = make(
        'table',
        { draw: () => {} },
        {
          parts: [
            { id: 'slab', asset: 'slab', is: 'inside', at: { x: 0, y: 0, size: 0.6, turn: Math.PI / 2 } },
          ],
        },
      );
      await lab.set({ assets: [table, slab], fill: 1.4 });
    });
    const at = await page.evaluate(() => lab.frameOf(lab.sets[0]!, 'slab')!);
    await fingers.swipe([at.x, at.y], [at.x + 60, at.y], { ms: 100 });
    const told = (await page.evaluate(() => {
      const { world } = lab.sets[0]!.stage;
      return world.handOf(world.find('slab')!);
    })) as Told;
    // it lies on its side, clockwise, so what is right on the screen is up to it
    expect(told.x).toBeCloseTo(0, 6);
    expect(told.y).toBeCloseTo(-60 / at.px, 6);
    const thrown = told.all.at(-1) as { vx: number; vy: number };
    expect(thrown.vx).toBeCloseTo(0, 6);
    expect(thrown.vy).toBeCloseTo(-600 / at.px, 1);
  });
});

describe('what the page has put on the stage', () => {
  it('has its touches, and a drag that begins there is for the stage', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'chart', fill: 0.97, ago: 1e6 });
    await page.evaluate(() => {
      const link = document.createElement('a');
      link.href = '#there';
      link.textContent = 'A name on the chart';
      link.style.cssText = 'position:absolute;left:100px;top:300px;width:200px;height:44px;font-size:20px';
      const field = document.createElement('input');
      field.style.cssText = 'position:absolute;left:100px;top:500px;width:200px;height:44px';
      lab.sets[0]!.host.append(link, field);
    });
    const before = await world.steps();
    await fingers.swipe([200, 320], [200, 420], { ms: 200, rest: 200 });
    await world.frames(3);
    expect((await world.steps()) - before).toBeGreaterThan(85 / STEP);
    expect(new URL(page.url()).hash).toBe('');
    await fingers.tap([200, 320]);
    await page.waitForFunction(() => location.hash === '#there');
    expect(await world.chosen()).toBeUndefined();
    // what is written in is left alone altogether
    const now = await world.steps();
    await fingers.swipe([200, 520], [200, 620], { ms: 200, rest: 200 });
    expect(await world.steps()).toBe(now);
  });

  it('is not carried off by a mouse, and a drag that ends on it does not press it', async () => {
    const { page } = await open(DESK);
    const world = await ready(page, { world: 'chart', fill: 0.97, ago: 1e6 });
    await page.evaluate(() => {
      const link = document.createElement('a');
      link.href = '#there';
      link.textContent = 'A name on the chart';
      link.style.cssText = 'position:absolute;left:600px;top:300px;width:200px;height:200px;font-size:20px';
      lab.sets[0]!.host.append(link);
    });
    const before = await world.steps();
    await page.mouse.move(700, 330);
    await page.mouse.down();
    await page.mouse.move(700, 430, { steps: 8 });
    await page.waitForTimeout(120);
    await page.mouse.up();
    await world.frames(5);
    expect((await world.steps()) - before).toBeGreaterThan(85 / (850 * 0.16));
    expect(new URL(page.url()).hash).toBe('');
    await page.mouse.click(700, 330);
    await page.waitForFunction(() => location.hash === '#there');
  });
});
