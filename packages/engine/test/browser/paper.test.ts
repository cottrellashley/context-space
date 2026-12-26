import { describe, expect, it } from 'vitest';
import { DESK, PHONE } from './browser.ts';
import { useLab } from './use-lab.ts';

const open = useLab();

describe('a window that changes', () => {
  it('keeps what was in the middle in the middle, and as large against the screen as it was', async () => {
    const { page } = await open(DESK);
    await page.evaluate(async () => {
      const { stage } = await lab.set({ world: 'ball' });
      stage.camera.zoom(2.5, 900, 300);
      stage.wake();
      await lab.rest();
    });
    const place = () => page.evaluate(() => lab.sets[0]!.stage.camera.standpoint);
    const before = await place();
    await page.setViewportSize({ width: 700, height: 500 });
    await page.evaluate(() => lab.rest());
    const after = await place();
    expect(after.in).toBe(before.in);
    expect(after.x).toBeCloseTo(before.x, 9);
    expect(after.y).toBeCloseTo(before.y, 9);
    expect(after.size).toBeCloseTo(before.size, 9);
    const canvas = await page.evaluate(() => {
      const c = document.querySelector('canvas')!;
      return [c.width, c.height, lab.inked(lab.sets[0]!) > 0.01];
    });
    expect(canvas).toEqual([700, 500, true]);
  });

  it('does not strand a flight that it interrupts', async () => {
    const { page } = await open();
    await page.evaluate(async () => {
      const { stage } = await lab.set({ world: 'ball' });
      stage.go('stone', { fill: 0.6 });
      await lab.frames(12);
    });
    const midway = await page.evaluate(() => lab.sets[0]!.stage.camera.flying);
    // the bar of the browser folds away, and then the phone is turned on its side
    await page.setViewportSize({ width: 390, height: 780 });
    await page.evaluate(() => lab.frames(4));
    await page.setViewportSize({ width: 844, height: 390 });
    const end = await page.evaluate(async () => {
      await lab.rest();
      const { camera } = lab.sets[0]!.stage;
      return { held: camera.held.path, frame: camera.frame };
    });
    expect(midway).toBe(true);
    expect(end).toEqual({ held: 'stone', frame: { x: 422, y: 195, px: 390 * 0.6, turn: 0 } });
  });

  it('keeps the place of a stage that is hidden for a while, however far in it is', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const set = await lab.set({ world: 'ball' });
      const { stage, host } = set;
      stage.go('stone', { seconds: 0 });
      await lab.rest();
      stage.camera.zoom(9);
      stage.wake();
      await lab.rest();
      const before = { place: stage.camera.standpoint, ink: lab.inked(set), drawn: set.drawn.length };
      host.style.display = 'none';
      await lab.frames(5);
      stage.wake();
      await lab.frames(5);
      const hidden = set.drawn.length - before.drawn;
      host.style.display = '';
      await lab.rest();
      return { before, hidden, after: { place: stage.camera.standpoint, ink: lab.inked(set) } };
    });
    expect(seen.hidden).toBe(0);
    expect(seen.after.place).toEqual(seen.before.place);
    expect(seen.after.ink).toBeCloseTo(seen.before.ink, 6);
  });

  it('is drawn with the pixels of the screen it is on, when it is carried to another', async () => {
    const { page, cdp } = await open(DESK);
    await page.evaluate(async () => {
      const host = document.createElement('div');
      host.style.cssText = 'width:300px;height:300px';
      document.body.append(host);
      await lab.set({ world: 'ball', host });
    });
    const width = () => page.evaluate(() => document.querySelector('canvas')!.width);
    expect(await width()).toBe(300);
    // the window is a little narrower there, because Chrome does not tell the page when only the density is put on
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1300,
      height: 850,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await page.evaluate(async () => {
      await lab.frames(10);
      await lab.rest();
    });
    expect(await width()).toBe(600);
    expect(await page.evaluate(() => lab.inked(lab.sets[0]!))).toBeGreaterThan(0.01);
  });
});

describe('the two surfaces', () => {
  it('are changed under the drawings, which are inked again in the colours of the other', async () => {
    const { page } = await open(PHONE);
    const seen = await page.evaluate(async () => {
      const style = document.createElement('style');
      style.textContent = `
        :root { --surface: paper; --ink: #0e0e10; --paper: #fdfdfb }
        :root[data-surface="board"] { --surface: board; --ink: #eceade; --paper: #1e2725 }`;
      document.head.append(style);
      const set = await lab.set({ world: 'chart', fill: 0.97 });
      const stone = set.stage.bodies.find((body) => body.path === 'pebble-0')!.frame;
      // the middle of a large pebble is bare paper with a wash on it
      const colours = () => [set.stage.inks.board, set.stage.inks.line.ink];
      const at = () => lab.inkAt(set, stone.x - stone.px * 0.2, stone.y - stone.px * 0.1);
      const paper = [colours(), at()];
      document.documentElement.dataset.surface = 'board';
      await lab.frames(12);
      return { paper, board: [colours(), at()] };
    });
    expect(seen.paper[0]).toEqual([false, '#0e0e10']);
    expect(seen.board[0]).toEqual([true, '#eceade']);
    const [light] = seen.paper[1] as number[];
    const [dark] = seen.board[1] as number[];
    expect(light).toBeGreaterThan(180);
    expect(dark).toBeLessThan(90);
  });

  it('are left alone by a change to the page that has nothing to do with colour', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const { stage, drawn } = await lab.set({ world: 'ball' });
      await lab.rest();
      const [inks, before] = [stage.inks, drawn.length];
      document.documentElement.classList.add('menu-is-open');
      await lab.rest();
      return [stage.inks === inks, drawn.length - before];
    });
    expect(seen).toEqual([true, 0]);
  });
});

describe('type', () => {
  it('is set again when its font has come', async () => {
    const { page } = await open();
    const font = await import('node:fs/promises').then((fs) =>
      fs.readFile(new URL('../../../look/fonts/TSDisplay-Regular.woff2', import.meta.url)),
    );
    let send = (): void => {};
    const asked = new Promise<void>((done) => {
      void page.route('**/late.woff2', async (route) => {
        done();
        await new Promise<void>((go) => {
          send = go;
        });
        await route.fulfill({ body: font, contentType: 'font/woff2' });
      });
    });
    const before = await page.evaluate(async () => {
      const style = document.createElement('style');
      style.textContent = `
        @font-face { font-family: Late; src: url(/late.woff2); font-display: swap }
        :root { --f-ui: Late, serif }`;
      document.head.append(style);
      const sign = lab.worlds.make('sign', {
        draw: (pen) => pen.letters('Handgloves', 0, 0, { size: 0.2 }),
      });
      const set = await lab.set({ assets: [sign], fill: 0.9 });
      return lab.inked(set);
    });
    await asked;
    send();
    const after = await page.evaluate(async () => {
      await document.fonts.ready;
      await lab.frames(5);
      const set = lab.sets[0]!;
      const now = lab.inked(set);
      // the same drawing by a stage that has had the font from the start
      set.end();
      const { facts, form } = set.stage.bodies[0]!;
      const fresh = await lab.set({ assets: [{ facts, form: form! }], fill: 0.9 });
      return { now, fresh: lab.inked(fresh) };
    });
    expect(Math.abs(before - after.fresh)).toBeGreaterThan(1e-4);
    expect(after.now).toBeCloseTo(after.fresh, 6);
  });
});
