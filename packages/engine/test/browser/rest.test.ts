import { describe, expect, it } from 'vitest';
import { PHONE } from './browser.ts';
import { useLab } from './use-lab.ts';

const open = useLab();

describe('a stage at rest', () => {
  it('draws what it has to and then asks for nothing', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const { stage, drawn } = await lab.set({ world: 'ball' });
      await lab.rest();
      const before = { asked: lab.watched.asked, drawn: drawn.length };
      await lab.frames(30);
      const after = { asked: lab.watched.asked, drawn: drawn.length };
      stage.wake();
      await lab.rest();
      return { before, after, woken: drawn.length - after.drawn };
    });
    expect(seen.after).toEqual(seen.before);
    expect(seen.before.drawn).toBeLessThan(5);
    expect(seen.woken).toBe(1);
  });

  it('draws only as often as what is on it asks for, and does not ask in between', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const slow = lab.worlds.make('slow', { draw: () => {}, rate: 5 });
      const { stage, drawn } = await lab.set({ assets: [slow] });
      const [asked, count, seconds, from] = [
        lab.watched.asked,
        drawn.length,
        stage.now.seconds,
        performance.now(),
      ];
      await new Promise((done) => setTimeout(done, 2000));
      const real = (performance.now() - from) / 1000;
      return {
        asked: (lab.watched.asked - asked) / real,
        drawn: (drawn.length - count) / real,
        // the reader's own seconds, for each second that has passed
        pace: (stage.now.seconds - seconds) / real,
      };
    });
    expect(seen.drawn).toBeGreaterThan(3.5);
    expect(seen.drawn).toBeLessThan(6);
    expect(seen.asked).toBeLessThan(12);
    expect(seen.pace).toBeGreaterThan(0.85);
    expect(seen.pace).toBeLessThan(1.1);
  });

  it('stops asking when the last thing that moved by itself has come to rest', async () => {
    const { page } = await open();
    const asked = await page.evaluate(async () => {
      let rate = 20;
      const layer: import('../../src/index.ts').Layer<'none'> = {
        name: 'mover',
        kind: 'none',
        get rate() {
          return rate;
        },
        draw: () => false,
      };
      await lab.set({ world: 'ball', layers: [layer] });
      await lab.frames(10);
      rate = 0;
      await lab.frames(30);
      const before = lab.watched.asked;
      await lab.frames(30);
      return lab.watched.asked - before;
    });
    expect(asked).toBe(0);
  });

  it('rests under a finger that is down and does not move', async () => {
    const { page, fingers } = await open();
    await page.evaluate(async () => void (await lab.set({ world: 'ball', ago: 2e9 })));
    await fingers.down(1, [195, 300]);
    await fingers.move({ 1: [195, 340] });
    const drawn = await page.evaluate(async () => {
      await new Promise((done) => setTimeout(done, 700));
      const [before, asked] = [lab.sets[0]!.drawn.length, lab.watched.asked];
      await lab.frames(40);
      return { drawn: lab.sets[0]!.drawn.length - before, asked: lab.watched.asked - asked };
    });
    expect(drawn).toEqual({ drawn: 0, asked: 0 });
    await fingers.up(1);
  });

  it('waits when it is out of sight, and goes on when it is seen again', async () => {
    const { page } = await open(PHONE);
    const seen = await page.evaluate(async () => {
      const host = document.createElement('div');
      host.style.cssText = 'height:300px';
      const below = document.createElement('div');
      below.style.height = '4000px';
      document.body.append(host, below);
      const { stage, drawn } = await lab.set({ world: 'ball', host, controls: false });
      scrollTo(0, 3000);
      await lab.frames(6);
      stage.clock.travel(2e9, 0.3);
      stage.wake();
      const away = drawn.length;
      await new Promise((done) => setTimeout(done, 500));
      const waited = { drawn: drawn.length - away, ago: stage.clock.ago };
      scrollTo(0, 0);
      await lab.rest();
      return { waited, ago: stage.clock.ago };
    });
    expect(seen.waited).toEqual({ drawn: 0, ago: 0 });
    expect(seen.ago).toBe(2e9);
  });

  it('believes the last thing it is told of whether it can be seen', async () => {
    const { page } = await open();
    await page.addInitScript(() => {
      // a page that is busy hands over several sightings at once, the oldest first
      const Real = IntersectionObserver;
      window.IntersectionObserver = class extends Real {
        constructor(tell: IntersectionObserverCallback, how?: IntersectionObserverInit) {
          super((entries, self) => {
            const gone = { ...entries[0]!, isIntersecting: false } as IntersectionObserverEntry;
            tell([gone, ...entries], self);
          }, how);
        }
      };
    });
    await page.reload();
    await page.waitForFunction(() => 'lab' in window);
    const drawn = await page.evaluate(async () => {
      const { stage, drawn } = await lab.set({ world: 'ball' });
      const before = drawn.length;
      stage.wake();
      await lab.rest();
      return drawn.length - before;
    });
    expect(drawn).toBe(1);
  });

  it('asks again if the browser has lost the picture it was waiting for', async () => {
    const { page } = await open();
    const drawn = await page.evaluate(async () => {
      const { stage, drawn } = await lab.set({ world: 'ball' });
      const before = drawn.length;
      lab.watched.lose = true;
      stage.wake();
      await lab.frames(5);
      const lost = drawn.length - before;
      // the reader has been to another page and comes back
      document.dispatchEvent(new Event('visibilitychange'));
      await lab.rest();
      return [lost, drawn.length - before];
    });
    expect(drawn).toEqual([0, 1]);
  });

  it('starts at once: what is set going from rest has moved in the first picture', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const { stage, drawn } = await lab.set({ world: 'ball', ago: 2e9 });
      const before = drawn.length;
      stage.clock.glide(2);
      stage.wake();
      await lab.rest();
      return { ago: drawn.slice(before).map((d) => d.ago), at: stage.clock.ago };
    });
    expect(seen.ago[0]).toBeGreaterThan(2e9);
    expect(seen.ago.length).toBeGreaterThan(10);
  });
});
