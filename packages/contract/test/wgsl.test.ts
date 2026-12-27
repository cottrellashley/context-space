import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ask, chip, faultsIn } from '../../../tools/chip/chip.ts';

const read = (name: string) => readFileSync(new URL(`../wgsl/${name}.wgsl`, import.meta.url), 'utf8');
const shared = read('shared');
const all = [shared, read('time'), read('noise'), read('light')].join('\n');
const { draws } = await chip();

describe('the words for shaders', () => {
  it('compile, each file with the shared one and all of them together', async () => {
    for (const name of ['time', 'noise', 'light']) {
      expect(await faultsIn(`${shared}\n${read(name)}`), name).toEqual([]);
    }
    expect(await faultsIn(all)).toEqual([]);
  });
});

describe('the guide', () => {
  it('shows a form that compiles', async () => {
    const guide = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    const example = guide.match(/```wgsl\n([\s\S]*?)```/)![1];
    const state = 'struct State { warmth: f32 }\nvar<private> state: State;';
    expect(await faultsIn(`${all}\n${state}\n${example}`)).toEqual([]);
  });
});

/** Runs `answer(i)` on the chip and gives back rows of four numbers. */
const rows = async (code: string, count: number) => {
  const flat = await ask(`${all}\n${code}`, count);
  return Array.from({ length: count }, (_, i) => Array.from(flat.subarray(i * 4, i * 4 + 4)));
};

describe.skipIf(!draws)('gas and dust', () => {
  it('look the same however finely a line of sight is cut up', async () => {
    const [once, often] = await rows(
      `fn answer(i: u32) -> vec4f {
        let cuts = select(1.0, 64.0, i == 1u);
        var seen = unseen(0.0);
        for (var k = 0.0; k < cuts; k += 1.0) {
          seen = before(seen, through_medium(Medium(vec3f(2.0, 0.5, 1e-6), vec3f(3.0)), 1.5 / cuts));
        }
        return vec4f(seen.light, seen.through.x);
      }`,
      2,
    );
    for (let k = 0; k < 4; k++) expect(often![k]! / once![k]!).toBeCloseTo(1, 4);
    // where nothing is taken away, all the light of the whole way arrives
    expect(once![2]).toBeCloseTo(4.5, 4);
  });

  it('join when they lie in the same place, in either order', async () => {
    // red light from a clear gas and grey dust. Adding up what each does alone comes out too dark or too bright
    const [together, one, other] = await rows(
      `const GAS_: Medium = Medium(vec3f(0.0), vec3f(2.0));
      const DUST_: Medium = Medium(vec3f(3.0), vec3f(0.0));
      fn answer(i: u32) -> vec4f {
        if (i == 0u) { return vec4f(through_medium(Medium(GAS_.takes + DUST_.takes, GAS_.gives + DUST_.gives), 1.0).light, 0.0); }
        let a = through_medium(GAS_, 1.0);
        let b = through_medium(DUST_, 1.0);
        return vec4f(select(before(b, a).light, before(a, b).light, i == 1u), 0.0);
      }`,
      3,
    );
    expect(together![0]).toBeCloseTo((2 * (1 - Math.exp(-3))) / 3, 5);
    expect(one![0]).toBeCloseTo(2, 5);
    expect(other![0]).toBeCloseTo(2 * Math.exp(-3), 5);
  });

  it('say how far away most of what was seen is', async () => {
    const [clear, thick] = await rows(
      `fn answer(i: u32) -> vec4f {
        let near = Glow(vec3f(0.0), vec3f(select(1.0, 0.5, i == 1u)), 10.0);
        let far = Glow(vec3f(0.0), vec3f(0.0), 30.0);
        return vec4f(before(near, far).depth, before(unseen(5.0), unseen(9.0)).depth, 0.0, 0.0);
      }`,
      2,
    );
    expect(clear!.slice(0, 2)).toEqual([30, 9]);
    expect(thick![0]).toBeCloseTo(20, 5);
  });

  it('may be joined in any grouping', async () => {
    const [left, right] = await rows(
      `fn answer(i: u32) -> vec4f {
        let a = Glow(vec3f(0.3, 1.0, 2.0), vec3f(0.5, 0.9, 0.1), 1.0);
        let b = Glow(vec3f(5.0, 0.2, 0.0), vec3f(0.2, 0.4, 0.6), 2.0);
        let c = Glow(vec3f(0.7, 9.0, 1.0), vec3f(0.8, 0.0, 1.0), 3.0);
        return vec4f(select(before(a, before(b, c)).light, before(before(a, b), c).light, i == 0u), 0.0);
      }`,
      2,
    );
    for (let k = 0; k < 3; k++) expect(left![k]).toBeCloseTo(right![k]!, 5);
  });
});

describe.skipIf(!draws)('small helpers', () => {
  it('ease up and down', async () => {
    const got = await rows(
      `fn answer(i: u32) -> vec4f { let x = f32(i) * 0.5; return vec4f(eased(0.0, 1.0, x), eased(1.0, 0.0, x), 0.0, 0.0); }`,
      3,
    );
    expect(got.map((r) => r.slice(0, 2))).toEqual([
      [0, 1],
      [0.5, 0.5],
      [1, 0],
    ]);
  });

  it('look the same way everywhere when the lines of sight run side by side', async () => {
    const [near, far] = await rows(
      `fn answer(i: u32) -> vec4f {
        eye.toward = vec3f(0.0, 0.6, -0.8);
        eye.pixel = 0.25;
        eye.parallel = 1.0;
        let p = vec3f(f32(i) * 1000.0, 7.0, 3.0);
        return vec4f(to_eye(p), pixel_at(p));
      }`,
      2,
    );
    expect(near).toEqual(far);
    expect(near![3]).toBe(0.25);
  });

  it('give the slope of the bumps that belongs to their height', async () => {
    const got = await rows(
      `fn answer(i: u32) -> vec4f {
        let p = random_of(i, 5u) * 40.0 - 20.0;
        let e = 0.01;
        let found = vec3f(
          noise(p + vec3f(e, 0.0, 0.0)) - noise(p - vec3f(e, 0.0, 0.0)),
          noise(p + vec3f(0.0, e, 0.0)) - noise(p - vec3f(0.0, e, 0.0)),
          noise(p + vec3f(0.0, 0.0, e)) - noise(p - vec3f(0.0, 0.0, e)),
        ) / (2.0 * e);
        return vec4f(found - bumps(p, FAR_ROUND).xyz, noise(p));
      }`,
      200,
    );
    for (const [x, y, z, high] of got) {
      expect(Math.hypot(x!, y!, z!)).toBeLessThan(0.02);
      expect(Math.abs(high!)).toBeLessThanOrEqual(1);
    }
  });

  it('repeat the bumps of the ground every 8,192 metres, so that a globe has no seams', async () => {
    const got = await rows(
      `fn answer(i: u32) -> vec4f {
        var a: Ground;
        a.metres = random_of(i, 9u) * 8192.0;
        a.step = 0.001;
        var b = a;
        b.metres.x -= 8192.0;
        return vec4f(ground_bumps(a, 4.0).w, ground_bumps(b, 4.0).w, ground_bumps(a, 4096.0).w, ground_bumps(b, 4096.0).w);
      }`,
      50,
    );
    for (const [a, b, c, d] of got) {
      expect(a).toBeCloseTo(b!, 2);
      expect(c).toBeCloseTo(d!, 4);
    }
  });

  it('give the face of the Sun its colour and its light', async () => {
    const [sun, lava] = await rows(
      `fn answer(i: u32) -> vec4f { return vec4f(blackbody(select(1400.0, 5772.0, i == 0u)), 0.0); }`,
      2,
    );
    for (let k = 0; k < 3; k++) expect(sun![k]! / 46_239).toBeCloseTo(1, 3);
    expect(lava![0]).toBeGreaterThan(lava![1]! * 3);
    expect(lava![1]).toBeGreaterThan(lava![2]! * 3);
  });

  it('find a ball that is far away', async () => {
    const [hit] = await rows(
      `fn answer(i: u32) -> vec4f { return vec4f(through_ball(vec3f(-1e6, 0.0, 0.0), vec3f(1.0, 0.0, 0.0), 1.0), 0.0, 0.0); }`,
      1,
    );
    expect(hit![0]).toBeCloseTo(999_999, 0);
    expect(hit![1]).toBeCloseTo(1_000_001, 0);
  });

  it('carry a pattern on without a jump where the beats start again', async () => {
    const [last, first] = await rows(
      `fn answer(i: u32) -> vec4f {
        now.beat = select(0.0, 4095.999, i == 0u);
        let f = flowing(8.0);
        return vec4f(f.mix, f.second, f.second_seed, f.first_seed * (1.0 - f.mix));
      }`,
      2,
    );
    for (let k = 0; k < 3; k++) expect(last![k]).toBeCloseTo(first![k]!, 2);
  });
});
