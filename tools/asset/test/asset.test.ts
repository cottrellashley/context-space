import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lifeFrom, lineFor, lives } from '../../../content/forms/built/life.ts';
import { build, model } from '../../../content/forms/built/model.ts';
import { ROW } from '../../../content/forms/built/yard.ts';
import { check, unsure } from '../check.ts';
import { holes } from '../whole.ts';
import { glb, HUT, LIFE, RECORD } from './hut.ts';

const root = join(import.meta.dirname, '../../../content/assets');
const buffer = (b: Uint8Array) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;

/** Puts an asset in a folder of its own, as a contributor would. */
function put(record: object = RECORD, file = glb(HUT), life = LIFE): string {
  const folder = join(mkdtempSync(join(tmpdir(), 'asset-')), 'hut');
  mkdirSync(folder);
  writeFileSync(join(folder, 'asset.json'), JSON.stringify(record));
  writeFileSync(join(folder, 'hut.glb'), file);
  writeFileSync(join(folder, 'life.csv'), life);
  return folder;
}
const says = async (folder: string) => (await check(folder)).map((w) => w.says).join('\n');

describe('every asset meets the standard', () => {
  for (const d of readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()))
    it(d.name, async () => expect(await check(join(root, d.name))).toEqual([]), 60_000);
});

describe('a model from any 3D program', () => {
  it('comes in with its parts, its true size and what it is made of', () => {
    const m = model(buffer(glb(HUT)));
    expect(m.left).toEqual([]);
    expect(m.parts.map((p) => [p.name, p.of])).toEqual([
      ['wall front', 'mudbrick'],
      ['wall back', 'mudbrick'],
      ['roof', 'wood'],
    ]);
    // the front of the file looks along z, which is towards the viewer, and there y is up
    const front = m.parts[0]!.at;
    const y = [...front].filter((_, i) => i % 3 === 1);
    const z = [...front].filter((_, i) => i % 3 === 2);
    expect(Math.min(...y)).toBeCloseTo(-2);
    expect(Math.max(...z)).toBeCloseTo(2.5);
  });

  it('has a life that is read from a table', () => {
    const lines = lives(LIFE);
    expect(lineFor(lines, 'wall back')).toMatchObject({ from: -499, until: 80 });
    expect(lifeFrom(lineFor(lines, 'roof')!)).toEqual({ set: -498, gone: 20, back: 30 });
    const b = build(model(buffer(glb(HUT))), (n) => lifeFrom(lineFor(lines, n)!));
    expect(b.parts).toBe(3);
    expect([...b.rows.slice(4, 7)]).toEqual([-499, 80, 1e9]);
    expect(b.threes.length / 3).toBe(36);
  });

  it('passes the check when all is there', async () => {
    expect(await says(put())).toBe('');
  });
});

describe('the check says in plain words what is wrong', () => {
  it('a size that does not agree', async () => {
    expect(await says(put({ ...RECORD, body: { ...RECORD.body, size: [50, 4, 2.7] } }))).toContain(
      'The model is 5.00 m long, but asset.json says 50.0 m.',
    );
  });
  it('a part without years, and years without a part', async () => {
    const t = await says(put(RECORD, glb(HUT), 'part,from,sure\nwall*,500 BC,guess\ndoor,500 BC,guess\n'));
    expect(t).toContain('1 parts are not in life.csv, such as "roof".');
    expect(t).toContain('life.csv speaks of "door", but no part of the model is called that.');
  });
  it('a part that goes before it comes', async () => {
    const t = await says(
      put(RECORD, glb(HUT), 'part,from,until,sure\nwall*,500 BC,,guess\nroof,20,499 BC,guess\n'),
    );
    expect(t).toContain('1 parts go before they come');
  });
  it('a year that is no year', async () => {
    expect(await says(put(RECORD, glb(HUT), 'part,from,sure\nwall*,long ago,guess\n'))).toContain(
      'life.csv, line 2: "long ago" is not a year.',
    );
  });
  it('a source nobody knows, and guesses that are not told', async () => {
    const t = await says(put({ ...RECORD, sources: ['my uncle'], body: { size: RECORD.body.size } }));
    expect(t).toContain('The source "my uncle" is not in content/sources.json.');
    expect(t).toContain('It does not say what is guessed.');
  });
  it('textures and a material without a name', async () => {
    const box = [{ ...HUT[0]!, material: 'Material.001' }, ...HUT.slice(1)];
    const t = await says(put(RECORD, glb(box, { textures: [{}] })));
    expect(t).toContain('Its textures are left out.');
    expect(t).toContain('"Material.001" does not say what it is made of');
  });
  it('a side of which nothing is said', async () => {
    const { back: _, ...sides } = RECORD.body.sides;
    expect(await says(put({ ...RECORD, body: { ...RECORD.body, sides } }))).toContain(
      'It does not say how sure its back is.',
    );
  });
  it('a file that is not a model', async () => {
    expect(await says(put(RECORD, new Uint8Array(40)))).toContain('This is not a .glb file.');
  });
});

describe('a model is whole, whatever this universe shows of it', () => {
  const hut = build(model(buffer(glb([{ ...HUT[0]!, middle: [0, 1.25, 0], size: [5, 2.5, 4] }]))), () => ({
    set: 0,
  }));

  it('shows only its outside from every side', () => {
    expect(Object.values(holes(hut, ROW))).toEqual([0, 0, 0, 0, 0]);
  });
  it('lets one look in where a side is missing', () => {
    // without the faces that look to the front, one sees the back wall from inside
    const kept = [];
    for (let i = 0; i < hut.threes.length; i += 3)
      if (hut.corners[hut.threes[i]! * 8 + 3]! < 0.9) kept.push(...hut.threes.subarray(i, i + 3));
    const found = holes({ ...hut, threes: new Uint32Array(kept) }, ROW);
    expect(found.front).toBeGreaterThan(0.9);
    expect([found.back, found.left, found.right, found.top]).toEqual([0, 0, 0, 0]);
  });
  it('says which sides are a guess', () => {
    expect(unsure(put())).toEqual(['Its front, back, left, right and inside are guesses.']);
  });
});
