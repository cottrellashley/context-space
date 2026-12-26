import { describe, expect, it } from 'vitest';
import { PHONE } from './browser.ts';
import { useLab } from './use-lab.ts';

const open = useLab();

describe('a stage at rest', () => {
  it('draws what it has to and then asks for nothing', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const { stage, drawn } = await lab.set({ world: 'ball' });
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
});
