import { describe, expect, it } from 'vitest';
import { PHONE } from './browser.ts';
import { useLab } from './use-lab.ts';

const open = useLab();

/** Less than this between a print and the drawing itself is how the edge of a line falls on the pixels. */
const SAME = 0.04;

describe('a drawing that is kept', () => {
  it('is what it would be if it were drawn straight on the page, however it was come to', async () => {
    const { page } = await open(PHONE, { still: true });
    const seen = await page.evaluate(async () => {
      const set = await lab.set({ world: 'chart', fill: 0.97, ago: 2e6 });
      const { clock, camera } = set.stage;
      const random = lab.engine.seeded(5);
      const found: number[] = [];
      for (let i = 0; i < 7; i++) {
        clock.set(clock.pace.agoAt(random() * 8));
        camera.zoom(i % 3 === 2 ? 0.2 : 0.8 + 1.6 * random(), 390 * random(), 844 * random());
        set.stage.wake();
        await lab.rest();
        found.push(lab.differs(set));
      }
      return found;
    });
    for (const far of seen) expect(far).toBeLessThan(SAME);
  });

  it('is not cut off, as far as a drawing may reach and while it falls or sails into its place', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const { make } = lab.worlds;
      // it keeps to its bounds as well as the rules ask of it
      const wide = make('wide', { draw: (pen) => pen.ink((to) => to.rect(-0.518, -0.518, 1.036, 1.036)) });
      const falls = make(
        'falls',
        {
          draw: (pen, { presence }) => pen.fill((to) => to.rect(-0.5, -0.5 - 0.9 * (1 - presence), 1, 1)),
        },
        { life: { from: 2e9, rise: 1e9 } },
      );
      const sails = make(
        'sails',
        { draw: (pen, { presence }) => pen.fill((to) => to.rect(-0.5 + 0.45 * (1 - presence), -0.5, 1, 1)) },
        { life: { from: 2e9, rise: 1e9 } },
      );
      const found: Record<string, number[]> = {};
      for (const [one, px] of [
        [wide, 430],
        [falls, 90],
        [sails, 90],
      ] as const) {
        const set = await lab.set({ assets: [one] });
        const { camera, clock } = set.stage;
        camera.zoom(px / camera.frame.px, 195, 422);
        found[one.facts.id] = [];
        for (const ago of [1.05e9, 1.5e9, 1.8e9]) {
          clock.set(ago);
          await lab.rest();
          found[one.facts.id]!.push(lab.differs(set));
        }
        set.end();
      }
      return found;
    });
    for (const [name, found] of Object.entries(seen)) {
      for (const far of found) expect(far, name).toBeLessThan(SAME);
    }
  });

  it('is there as a whole, and not line by line, when the reader is on the way through it', async () => {
    const { page } = await open(PHONE, { still: true });
    const seen = await page.evaluate(async () => {
      // one coat over the other, which is as much ink as one, and a third one later
      const sheet = lab.worlds.make('sheet', {
        draw(pen, { ago }) {
          for (let i = 0; i < (ago > 1e9 ? 3 : 2); i++) pen.fill((to) => to.rect(-0.5, -0.5, 1, 1));
        },
      });
      const set = await lab.set({ assets: lab.worlds.rows([sheet], 1), controls: false });
      const { stage } = set;
      stage.camera.zoom(5500 / lab.frameOf(set, 'sheet')!.px, 195, 422);
      stage.wake();
      await lab.rest();
      const ink = [lab.inked(set)];
      stage.clock.set(2e9);
      stage.shot();
      ink.push(lab.inked(set));
      await lab.rest();
      ink.push(lab.inked(set));
      return { strength: stage.bodies.at(-1)!.strength, ink };
    });
    expect(seen.strength).toBeGreaterThan(0.1);
    expect(seen.strength).toBeLessThan(0.9);
    for (const ink of seen.ink) expect(ink).toBeCloseTo(seen.strength, 2);
  });

  it('is inked again only if something has changed that it looks at', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const { make, rows, letter } = lab.worlds;
      const inked: Record<string, number> = {};
      const counted = <V extends import('../../src/index.ts').View>(
        id: string,
        draw: (pen: import('../../src/index.ts').Pen, view: V) => void,
        more: object = {},
      ) =>
        make(
          id,
          {
            draw(pen, view) {
              inked[id] = (inked[id] ?? 0) + 1;
              // one that is drawn in no time is drawn again with every picture
              lab.busy(0.5);
              pen.ink((to) => to.rect(-0.5, -0.5, 1, 1));
              draw(pen, view as unknown as V);
            },
          },
          more,
        );
      const { asset: slip, arrive } = letter();
      const states = [
        { at: 0, id: 'high', say: 'It is high.', set: { level: 1 }, source: slip.facts.place.source },
        { at: 13e9, id: 'low', say: 'It is low.', set: { level: 0 }, source: slip.facts.place.source },
      ];
      const lake = { values: { level: 0 }, changes: { time: states } };
      const fill = (pen: import('../../src/index.ts').Pen, level: number) =>
        pen.fill((to) => to.rect(-0.5, 0.5 - level, 1, level));
      const things = [
        counted('plain', () => {}),
        counted('dated', (pen, { ago }) => fill(pen, ago / 14e9)),
        counted('lake', (pen, { now }) => fill(pen, now.level as number), lake),
        // it is told of the lake that is in it, and has no use for it
        counted('shore', () => {}, lake),
        counted('spread', (pen, view) => fill(pen, { ...view }.ago / 14e9)),
        slip,
      ];
      const set = await lab.set({ assets: rows(things, 2), ago: 1e9 });
      await lab.rest();
      for (const id in inked) inked[id] = 0;
      for (let i = 0; i < 20; i++) {
        set.stage.clock.step(0.05);
        await lab.frames(1);
      }
      await lab.rest();
      const moved = { ...inked };
      const right = [lab.differs(set)];
      // once they have stayed as they are for a few pictures, all of them are kept
      for (let i = 0; i < 4; i++) {
        set.stage.wake();
        await lab.frames(1);
      }
      for (const id in inked) inked[id] = 0;
      arrive('word');
      await lab.rest();
      const came = { ...inked };
      right.push(lab.differs(set));
      return { moved, came, right };
    });
    expect(seen.moved.plain).toBe(0);
    expect(seen.moved.shore).toBe(0);
    for (const id of ['dated', 'lake', 'spread']) expect(seen.moved[id], id).toBeGreaterThan(10);
    expect(new Set(Object.values(seen.came))).toEqual(new Set([0]));
    for (const far of seen.right) expect(far).toBeLessThan(SAME);
  });

  it('is carried along when it is turned, and when it is larger than the screen', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      let inked = 0;
      const sheet = lab.worlds.make('sheet', {
        draw(pen, { px }) {
          inked++;
          lab.busy(0.5);
          pen.fill((to) => to.rect(-0.5, -0.5, 1, 1));
          pen.ink((to) => to.arc(0, 0, px / 1e4, 0, 7), { ink: 'maths' });
        },
      });
      const corners = [3, 387].flatMap((x) => [3, 841].map((y) => [x, y] as const));
      const run = async (
        turn: number,
        zoom: number,
        act: (stage: import('../../src/index.ts').Stage) => void,
      ) => {
        const set = await lab.set({ assets: lab.worlds.rows([sheet], 1, turn), controls: false });
        const { stage } = set;
        stage.camera.zoom(zoom, 195, 422);
        stage.wake();
        await lab.rest();
        inked = 0;
        let bare = 0;
        stage.touched = true;
        for (let i = 0; i < 40; i++) {
          act(stage);
          stage.wake();
          await lab.frames(1);
          if (corners.some(([x, y]) => lab.inkAt(set, x, y)[3] !== 255)) bare++;
        }
        const during = inked;
        stage.touched = false;
        await lab.rest();
        const found = { during, bare, far: lab.differs(set) };
        set.end();
        return found;
      };
      return {
        turned: await run(0.4, 0.6, ({ camera }) => camera.pan(2, 0)),
        across: await run(0, 5, ({ camera }) => camera.pan(6, -3)),
        out: await run(0, 9, ({ camera }) => camera.zoom(0.98, 195, 422)),
        in: await run(0, 4, ({ camera }) => camera.zoom(1.02, 250, 300)),
      };
    });
    for (const [name, { during, far }] of Object.entries(seen)) {
      expect(during, name).toBeLessThan(name === 'out' || name === 'in' ? 16 : 8);
      expect(far, name).toBeLessThan(SAME);
    }
    // what is larger than the screen covers all of it in every picture
    expect([seen.across.bare, seen.out.bare, seen.in.bare]).toEqual([0, 0, 0]);
  });
});

describe('many drawings that take a while', () => {
  it('never make a picture late, and none of them goes away while it waits', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const set = await lab.crowd();
      const { stage } = set;
      let gone = 0;
      stage.touched = true;
      for (let i = 0; i < 24; i++) {
        stage.camera.zoom(1.05, 195, 422);
        stage.wake();
        await lab.frames(1);
        for (const { frame } of stage.bodies.slice(1)) {
          if (frame.x < 5 || frame.x > 385 || frame.y < 5 || frame.y > 839) continue;
          if (lab.inkAt(set, frame.x, frame.y)[3]! < 250) gone++;
        }
      }
      stage.touched = false;
      await lab.rest();
      const many = set.each.map(({ hurried, of }) => [hurried, Object.keys(of).length] as const);
      return { many, gone, far: lab.differs(set) };
    });
    const [moving, after] = [true, false].map((is) => seen.many.filter(([h]) => h === is).map(([, n]) => n));
    expect(Math.max(...moving!)).toBeLessThanOrEqual(3);
    expect(Math.max(...after!)).toBeLessThanOrEqual(5);
    expect(seen.gone).toBe(0);
    // and in the end every one of them is as it should be
    expect(seen.far).toBeLessThan(SAME);
  });

  it('do not keep what is in the hand waiting', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      // all the others move by themselves, and there is never time for all of them
      const { stage, each, hands } = await lab.crowd({ rate: 60 });
      const { node, path } = stage.bodies.find((body) => body.path === 'thing-17')!;
      let late = 0;
      each.length = 0;
      stage.onPicture(() => {
        if (hands[path] !== stage.world.handOf(node)) late++;
      });
      stage.touched = true;
      for (let i = 0; i < 20; i++) {
        stage.world.setHand(node, i + 1);
        stage.wake();
        await lab.frames(1);
      }
      stage.touched = false;
      const others = new Set(each.flatMap(({ of }) => Object.keys(of)));
      return { late, many: each.length, others: others.size };
    });
    expect(seen.many).toBeGreaterThan(15);
    expect(seen.late).toBe(0);
    expect(seen.others).toBeGreaterThan(10);
  });

  it('are all there in a picture that is asked for by itself, and all on the same surface', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const set = await lab.crowd();
      const { stage } = set;
      stage.camera.zoom(1.4, 195, 422);
      stage.shot();
      const far = [lab.differs(set)];
      stage.wake();
      await lab.rest();
      // and one of them has changed while nothing has moved
      const { node } = stage.bodies.find(({ path }) => path === 'thing-9')!;
      stage.world.setHand(node, 1);
      stage.shot();
      far.push(lab.differs(set));
      await lab.rest();
      const style = document.createElement('style');
      style.textContent =
        ':root[data-surface="board"] { --surface: board; --ink: #eceade; --paper: #1e2725 }';
      document.head.append(style);
      const shades: boolean[][] = [];
      stage.onPicture(() => {
        shades.push(
          stage.bodies
            .slice(1)
            .filter(({ frame: { x, y } }) => x > 5 && x < 385 && y > 5 && y < 839)
            .map(({ frame }) => lab.inkAt(set, frame.x, frame.y)[0]! > 128),
        );
      });
      document.documentElement.dataset.surface = 'board';
      await lab.rest();
      // and the reader does not have to wait for them when things begin to move again
      const { length } = set.each;
      stage.touched = true;
      stage.camera.pan(2, 1);
      await lab.frames(3);
      stage.touched = false;
      const moved = set.each.slice(length).map(({ of }) => Object.keys(of).length);
      return { far, moved, shades: shades.map((all) => new Set(all).size), last: shades.at(-1)![0] };
    });
    for (const far of seen.far) expect(far).toBeLessThan(SAME);
    expect(new Set(seen.shades)).toEqual(new Set([1]));
    expect(seen.last).toBe(true);
    expect(seen.moved.length).toBeGreaterThan(0);
    expect(Math.max(...seen.moved)).toBeLessThanOrEqual(1);
  });
});

describe('a great many of the same small thing', () => {
  it('take no more room and no more time than it takes to draw them, and are all there at once', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      // as molecules in a drop of water: a few hundred that jostle, each turned its own way, and that open all at once
      let inked = 0;
      const { make } = lab.worlds;
      const molecule = make('molecule', {
        draw(pen) {
          inked++;
          for (const [x, y, r] of [
            [0, 0, 0.42],
            [-0.3, 0.3, 0.2],
            [0.3, 0.3, 0.2],
          ] as const) {
            pen.fill((to) => to.arc(x, y, r, 0, 7), 'rule');
            pen.ink((to) => to.arc(x, y, r, 0, 7));
          }
        },
      });
      const drop = make(
        'drop',
        { draw: (pen) => pen.ink((to) => to.arc(0, 0, 0.5, 0, 7)), rate: 30 },
        {
          parts: Array.from({ length: 900 }, (_, i) => ({
            id: `m-${i}`,
            asset: 'molecule',
            is: 'made-of' as const,
            at: ({ seconds }: { seconds: number }) => ({
              x: ((i % 30) - 14.5) * 0.032 + 0.003 * Math.sin(seconds * 3 + i),
              y: (Math.floor(i / 30) - 14.5) * 0.032 + 0.003 * Math.cos(seconds * 2 + i),
              size: 0.027,
              turn: i,
            }),
            opens: [1500, 1500] as const,
          })),
        },
      );
      const set = await lab.set({ assets: [drop, molecule], controls: false });
      const { stage } = set;
      stage.camera.zoom(1490 / stage.camera.frame.px, 195, 422);
      stage.wake();
      await lab.frames(20);
      const screens = () =>
        [...lab.watched.canvases].reduce((sum, c) => sum + c.width * c.height, 0) / (1170 * 2532);
      const missing = () =>
        stage.bodies.filter(({ path, frame: { x, y } }) => {
          const isIn = path !== '' && x > 1 && x < 389 && y > 1 && y < 843;
          return isIn && lab.inkAt(set, x, y)[3]! < 250;
        }).length;
      const holes: number[] = [];
      stage.touched = true;
      for (let i = 0; i < 12; i++) {
        stage.camera.zoom(1.02, 195, 422);
        stage.wake();
        await lab.frames(1);
        holes.push(missing());
      }
      stage.touched = false;
      const made = lab.watched.canvases.size;
      let most = 0;
      let pictures = 0;
      inked = 0;
      stage.onPicture(() => pictures++);
      for (let i = 0; i < 60; i++) {
        await lab.frames(1);
        most = Math.max(most, screens());
      }
      return {
        bodies: stage.bodies.length,
        holes,
        most,
        made: lab.watched.canvases.size - made,
        each: inked / pictures / stage.bodies.length,
        far: lab.differs(set),
      };
    });
    expect(seen.bodies).toBeGreaterThan(60);
    // none of them is late in the picture in which they open
    expect(Math.max(...seen.holes)).toBe(0);
    expect(seen.most).toBeLessThan(4);
    expect(seen.made).toBeLessThan(10);
    expect(seen.each).toBeLessThan(1.1);
    expect(seen.far).toBeLessThan(SAME);
  });
});

describe('the canvas of the drawings', () => {
  it('is left as it is while something behind it moves by itself', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      let field = 0;
      const behind: import('../../src/index.ts').Layer<'none'> = {
        name: 'field',
        kind: 'none',
        rate: 30,
        draw: () => {
          field++;
          return false;
        },
      };
      const set = await lab.set({ world: 'ball', layers: [behind, lab.engine.inkLayer()] });
      const canvas = set.host.querySelector<HTMLCanvasElement>('canvas[data-layer="ink"]')!;
      const context = canvas.getContext('2d')!;
      const wipe = context.clearRect.bind(context);
      let wiped = 0;
      context.clearRect = (...of) => {
        wiped++;
        wipe(...of);
      };
      await lab.frames(10);
      field = wiped = 0;
      await lab.frames(40);
      const alone = [field, wiped];
      const before = lab.inked(set);
      // a canvas that is given another size is empty, and has to be drawn on however little has changed
      set.host.style.width = '389px';
      await lab.frames(5);
      set.host.style.width = '';
      await lab.frames(5);
      return { alone, before, after: lab.inked(set) };
    });
    expect(seen.alone[0]).toBeGreaterThan(10);
    expect(seen.alone[1]).toBe(0);
    expect(seen.after).toBeCloseTo(seen.before, 6);
  });

  it('is drawn on straight by a large thing that is never twice the same, for as long as that is so', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      let inked = 0;
      const ball = lab.worlds.make('ball', {
        draw(pen, { ago }) {
          inked++;
          lab.busy(0.5);
          pen.fill((to) => to.arc(0, 0, 0.5, 0, 7), 'rule');
          pen.ink((to) => to.arc(0, 0, 0.1 + ago / 5e10, 0, 7), { ink: 'maths' });
        },
      });
      const set = await lab.set({ assets: [ball], ago: 1e9, controls: false });
      const { stage } = set;
      const screens = () =>
        [...lab.watched.canvases].reduce((sum, c) => sum + c.width * c.height, 0) / (1170 * 2532);
      const run = async (act: () => void) => {
        inked = 0;
        for (let i = 0; i < 20; i++) {
          act();
          stage.wake();
          await lab.frames(1);
        }
        return { inked, screens: screens(), far: lab.differs(set) };
      };
      await lab.rest();
      stage.touched = true;
      const time = await run(() => stage.clock.step(0.02));
      const across = await run(() => stage.camera.pan(1, 0));
      stage.touched = false;
      await lab.rest();
      return { time, across, far: lab.differs(set) };
    });
    // there is the canvas of the page, and no other while time goes by
    expect(seen.time.screens).toBeCloseTo(1, 1);
    expect(seen.time.inked).toBeLessThanOrEqual(22);
    // when it only moves it is kept again, and carried along
    expect(seen.across.screens).toBeGreaterThan(1.2);
    expect(seen.across.inked).toBeLessThan(4);
    for (const far of [seen.time.far, seen.across.far, seen.far]) expect(far).toBeLessThan(SAME);
  });

  it('is not joined by more others than a phone has room for', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      const things = Array.from({ length: 24 }, (_, i) =>
        lab.worlds.make(`thing-${i}`, { draw: (pen) => pen.fill((to) => to.arc(0, 0, 0.5, 0, 7)) }),
      );
      const set = await lab.set({ assets: lab.worlds.rows(things, 1), controls: false });
      const { stage } = set;
      stage.camera.zoom(420 / ((stage.camera.frame.px * 0.9) / 24), 195, 422);
      stage.wake();
      await lab.rest();
      const screens = () =>
        [...lab.watched.canvases].reduce((sum, c) => sum + c.width * c.height, 0) / (1170 * 2532);
      let most = 0;
      // along all of them, and back
      for (let i = 0; i < 160; i++) {
        stage.camera.pan(0, i < 80 ? -70 : 70);
        stage.wake();
        await lab.frames(1);
        most = Math.max(most, screens());
      }
      return { most, bodies: stage.bodies.length };
    });
    expect(seen.bodies).toBeGreaterThan(1);
    expect(seen.most).toBeLessThan(7);
  });

  it('is drawn on straight where there is no room for all of them, and nothing goes away', async () => {
    const { page } = await open();
    const seen = await page.evaluate(async () => {
      // one behind the other, each larger than the screen, and a stone in front
      const { make, rows } = lab.worlds;
      const sheets = Array.from({ length: 9 }, (_, i) =>
        make(`sheet-${i}`, {
          draw: (pen) => {
            pen.fill((to) => to.rect(-0.5 + i / 100, -0.5 + i / 100, 1 - i / 50, 1 - i / 50), 'rule');
            pen.ink((to) => to.arc(0, 0, 0.05 + i / 40, 0, 7), { ink: 'maths' });
          },
        }),
      );
      const [top, ...rest] = rows(sheets, 1);
      const parts = top!.facts.parts!.map((part) => ({ ...part, at: { x: 0, y: 0, size: 0.4 } }));
      const pile = { facts: { ...top!.facts, parts }, form: top!.form };
      const set = await lab.set({ assets: [pile, ...rest], controls: false });
      const { stage } = set;
      let [bare, most] = [0, 0];
      stage.touched = true;
      for (let i = 0; i < 60; i++) {
        stage.camera.zoom(i < 30 ? 1.06 : 1 / 1.06, 195, 422);
        stage.wake();
        await lab.frames(1);
        if (lab.inkAt(set, 195, 422 + 0.1 * stage.camera.frame.px)[3] !== 255) bare++;
        const pixels = [...lab.watched.canvases].reduce((sum, c) => sum + c.width * c.height, 0);
        most = Math.max(most, pixels / (1170 * 2532));
      }
      const before = lab.differs(set);
      stage.touched = false;
      await lab.rest();
      return { bare, most, before, far: lab.differs(set) };
    });
    expect(seen.bare).toBe(0);
    expect(seen.most).toBeLessThan(8);
    expect(seen.far).toBeLessThan(SAME);
  });
});
