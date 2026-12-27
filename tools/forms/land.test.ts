import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ask, chip } from '../chip/chip.ts';

const root = join(import.meta.dirname, '../..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

/** Hills that nobody measured, for the cover to lie on. */
const HILLS = `
struct State { woods: f32, scrub: f32, olives: f32, fields: f32, herbs: vec3f, odd: f32, corn: vec4f, today: f32 }
var<private> state: State;
fn hills(at: Ground) -> vec4f { return bumps(at.metres / 1024.0, vec3i(8)); }
fn rise(at: Ground) -> f32 { return 200.0 + 180.0 * hills(at).w; }
fn rise_slope(at: Ground) -> vec2f {
  let s = hills(at).xyz * 180.0 / 1024.0;
  return vec2f(dot(s, east_at(at)), dot(s, north_at(at)));
}
fn tint(at: Ground) -> vec4f { return vec4f(0.4, 0.35, 0.25, 1.0); }`;

const code = [
  ...['shared', 'noise'].map((n) => read(`packages/contract/wgsl/${n}.wgsl`)),
  HILLS,
  read('content/forms/earth/grain.wgsl'),
  ...['cover', 'grown', 'land'].map((n) => read(`content/forms/land/${n}.wgsl`)),
  `fn spot(i: u32) -> Ground {
    let up = normalize(vec3f(0.72, 0.32, 0.61));
    let r = random_of(i, 5u);
    var at: Ground;
    at.up = up;
    at.normal = up;
    at.lon = 24.0;
    at.lat = 37.6;
    at.step = 1.0;
    at.metres = vec3f(4100.0, 3300.0, 2700.0);
    at.metres += (east_at(at) * (r.x - 0.5) + north_at(at) * (r.y - 0.5)) * 6000.0;
    at.height = rise(at);
    return at;
  }`,
].join('\n');

const MANY = 1500;
const shares = async (asked: readonly number[]) => {
  const kinds = await ask(
    `${code}
fn answer(i: u32) -> vec4f {
  state = State(${asked.map((x) => x.toFixed(4))}, vec3f(0.1), 0.0, vec4f(0.1), 0.0);
  let at = spot(i);
  return vec4f(f32(cover_at(at, lie_of(at).slope).kind));
}`,
    MANY,
  );
  const count = [0, 0, 0, 0, 0];
  for (let i = 0; i < MANY; i++) count[kinds[i * 4]!]! += 1 / MANY;
  return count as [open: number, woods: number, scrub: number, olives: number, fields: number];
};

const { draws } = await chip();
describe.runIf(draws)('the land', { timeout: 60_000 }, () => {
  // the shares of 400 BC, of the year 1100 and of 1834 in Attica
  it.each(['0.22 0.32 0.1 0.27', '0.3 0.34 0.07 0.16', '0.22 0.45 0.04 0.11'])(
    'gives each cover about the share that the record says: %s',
    async (said) => {
      const asked = said.split(' ').map(Number);
      const got = await shares(asked);

      for (const [i, a] of asked.entries()) expect(Math.abs(got[i + 1]! - a)).toBeLessThan(0.06);
    },
  );
  it('has no fields before anybody ploughed', async () => {
    const got = await shares([0.7, 0.2, 0, 0]);
    expect(got[3] + got[4]).toBe(0);
  });
});
