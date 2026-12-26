import type { Page } from 'playwright-core';
import { describe, expect, it } from 'vitest';
import type { Told } from '../worlds.ts';
import { DESK, type Spot } from './browser.ts';
import { ready } from './ready.ts';
import { useLab } from './use-lab.ts';

const open = useLab();

/** A page of words with a small stage among them, as a lesson has. */
async function lesson(page: Page, world: 'knob' | 'slab' | 'ball', depth = true): Promise<Spot> {
  await page.evaluate(
    async ([name, deep]) => {
      const words = (): HTMLElement => {
        const p = document.createElement('p');
        p.style.cssText = 'height:700px;margin:0';
        p.textContent = 'Words above and below.';
        return p;
      };
      const host = document.createElement('div');
      host.style.cssText = 'width:300px;height:300px;margin:0 auto';
      document.body.append(words(), host, words(), words());
      window.scrollTo(0, 500);
      await lab.set({ world: name, host, ago: 1e6, controls: { time: false, depth: deep } });
      await lab.frames(3);
    },
    [world, depth] as const,
  );
  return page.evaluate(() => {
    const box = lab.sets[0]!.host.getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2] as const;
  });
}
const scrolled = (page: Page): Promise<number> => page.evaluate(() => window.scrollY);
const told = (page: Page): Promise<Told> =>
  page.evaluate(() => {
    const { world } = lab.sets[0]!.stage;
    return world.handOf(world.root) as Told;
  });
const frame = (page: Page) => page.evaluate(() => lab.frameOf(lab.sets[0]!, '')!);

describe('a stage in a page that scrolls', () => {
  it('lets the page scroll under a finger that goes up, and time stands still', async () => {
    const { page, fingers } = await open();
    const [x, y] = await lesson(page, 'slab');
    const before = await scrolled(page);
    await fingers.swipe([x, y + 60], [x + 4, y - 120], { ms: 300, steps: 20, rest: 200 });
    await page.waitForTimeout(100);
    expect((await scrolled(page)) - before).toBeGreaterThan(120);
    expect(await page.evaluate(() => lab.sets[0]!.stage.clock.ago)).toBe(1e6);
    // the finger was taken away from the stage, which had not been told anything of it
    expect((await told(page)).all).toEqual([]);
    expect(await page.evaluate(() => lab.sets[0]!.stage.touched)).toBe(false);
  });

  it('gives a finger that goes sideways to the thing, and the page stands still', async () => {
    const { page, fingers } = await open();
    const [x, y] = await lesson(page, 'slab');
    const before = await scrolled(page);
    await fingers.down(1, [x - 60, y]);
    for (let i = 1; i <= 15; i++) await fingers.move({ 1: [x - 60 + i * 8, y] });
    for (let i = 1; i <= 15; i++) await fingers.move({ 1: [x + 60, y - i * 4] });
    await fingers.up(1, 200);
    await page.waitForTimeout(100);
    expect(await scrolled(page)).toBe(before);
    expect((await told(page)).x).toBeCloseTo(60 / 240, 6);
    expect((await told(page)).y).toBeCloseTo(-60 / 240, 6);
  });

  it('keeps hold of a handle that is dragged up, and the page stands still', async () => {
    const { page, fingers } = await open();
    const [x, y] = await lesson(page, 'knob');
    const before = await scrolled(page);
    await fingers.swipe([x, y], [x, y - 90], { ms: 300, steps: 20, rest: 200 });
    await page.waitForTimeout(100);
    expect(await scrolled(page)).toBe(before);
    expect((await told(page)).y).toBeCloseTo(-90 / 240, 6);
    expect((await told(page)).all.at(-1)!.kind).toBe('release');
  });

  it('takes two fingers to go in, and the page is neither scrolled nor made larger', async () => {
    const { page, fingers } = await open();
    const [x, y] = await lesson(page, 'ball');
    const before = await scrolled(page);
    const { px } = await frame(page);
    await fingers.down(1, [x, y - 40]);
    await fingers.down(2, [x, y + 40]);
    for (let i = 1; i <= 20; i++) await fingers.move({ 1: [x, y - 40 - i * 3], 2: [x, y + 40 + i * 3] });
    await fingers.up(1, 200);
    await fingers.up(2, 100);
    await page.waitForTimeout(100);
    expect(await scrolled(page)).toBe(before);
    expect(await page.evaluate(() => visualViewport!.scale)).toBe(1);
    expect((await frame(page)).px / px).toBeCloseTo(200 / 80, 2);
  });

  it('leaves two fingers to the page if it has no depth', async () => {
    const { page, fingers } = await open();
    const [x, y] = await lesson(page, 'ball', false);
    const { px } = await frame(page);
    await fingers.down(1, [x, y - 40]);
    await fingers.down(2, [x, y + 40]);
    for (let i = 1; i <= 20; i++) await fingers.move({ 1: [x, y - 40 - i * 3], 2: [x, y + 40 + i * 3] });
    await fingers.up(1, 200);
    await fingers.up(2, 100);
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => visualViewport!.scale)).toBeGreaterThan(1.5);
    expect((await frame(page)).px).toBe(px);
  });

  it('leaves the wheel to the page', async () => {
    const { page } = await open(DESK);
    const [x, y] = await lesson(page, 'slab');
    const before = await scrolled(page);
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, 120);
    await page.waitForFunction((was) => window.scrollY > was + 100, before);
    expect(await page.evaluate(() => lab.sets[0]!.stage.clock.ago)).toBe(1e6);
  });
});

describe('a stage that has all of the page', () => {
  it('keeps the page from scrolling, and from being made larger', async () => {
    const { page, fingers } = await open();
    const world = await ready(page, { world: 'chart', fill: 0.97, ago: 1e6 });
    await page.evaluate(() => {
      const p = document.createElement('p');
      p.style.height = '3000px';
      document.body.append(p);
    });
    await fingers.swipe([200, 600], [200, 300], { ms: 200 });
    await world.settle();
    await fingers.down(1, [180, 380]);
    await fingers.down(2, [210, 460]);
    for (let i = 1; i <= 10; i++) await fingers.move({ 1: [180, 380 - i * 8], 2: [210, 460 + i * 8] });
    await fingers.up(1, 200);
    await fingers.up(2);
    await page.waitForTimeout(100);
    expect(await scrolled(page)).toBe(0);
    expect(await page.evaluate(() => visualViewport!.scale)).toBe(1);
    expect((await world.frame()).px).toBeGreaterThan(844);
  });
});
