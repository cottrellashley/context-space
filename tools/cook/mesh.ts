/**
 * Makes a model ready for the graphics chip.
 *
 *     node tools/cook/mesh.ts <in.glb|in.gltf|in.obj> <out.mesh> [--up y|z] [--scale 1] [--crease 60]
 *
 * What the options mean, and what is in the file, is in the README beside this.
 */
import { statSync, writeFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { parseArgs } from 'node:util';
import { type MeshToWrite, writeMesh } from '@hkp/contract';
import { readGltf } from './gltf.ts';
import { gradesOf } from './grades.ts';
import { readObj } from './obj.ts';
import { ballOf, type Wishes, wholeOf } from './whole.ts';

export interface Cooked {
  readonly mesh: MeshToWrite;
  /** What was left out or guessed, in plain words. */
  readonly notes: readonly string[];
}

/** Reads a model and makes its grades. */
export const cookMesh = async (path: string, wishes: Partial<Wishes> = {}): Promise<Cooked> => {
  const kind = extname(path).toLowerCase();
  if (!['.glb', '.gltf', '.obj'].includes(kind))
    throw new Error(`${path} is not a .glb, .gltf or .obj file.`);
  const { pieces, notes } = kind === '.obj' ? readObj(path) : await readGltf(path);
  // glTF says that y is up. OBJ says nothing, and is taken as it is
  const whole = await wholeOf(pieces, { up: kind === '.obj' ? 'z' : 'y', scale: 1, crease: 60, ...wishes });
  const grades = await gradesOf(whole);
  const beyond = whole.uv?.some((x) => x < -0.001 || x > 1.001);
  return {
    mesh: { ...ballOf(grades.map(({ at }) => at)), grades },
    notes: beyond
      ? [...notes, 'Its places in the picture go beyond 0 to 1, so the picture has to repeat.']
      : notes,
  };
};

const USAGE =
  'node tools/cook/mesh.ts <in.glb|in.gltf|in.obj> <out.mesh> [--up y|z] [--scale 1] [--crease 60]';

const run = async (): Promise<void> => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { up: { type: 'string' }, scale: { type: 'string' }, crease: { type: 'string' } },
  });
  const [from, to] = positionals;
  const { up } = values;
  const [scale, crease] = [Number(values.scale ?? 1), Number(values.crease ?? 60)];
  const wrong = (up && up !== 'y' && up !== 'z') || !(scale > 0) || !(crease >= 0 && crease <= 180);
  if (!from || !to || extname(to) !== '.mesh' || positionals.length > 2 || wrong)
    throw new Error(`Use it like this: ${USAGE}`);

  const { mesh, notes } = await cookMesh(from, { scale, crease, ...(up && { up: up as 'y' | 'z' }) });
  writeFileSync(to, new Uint8Array(writeMesh(mesh)));
  const line = (...parts: readonly string[]) => console.log(parts.map((part) => part.padStart(12)).join(''));
  line('faces', 'corners', 'error in m');
  for (const { error, at, index } of mesh.grades) {
    line(`${index.length / 3}`, `${at.length / 3}`, error ? error.toPrecision(3) : '0');
  }
  console.log(
    `${basename(to)}: ${Math.ceil(statSync(to).size / 1024)} KB, in a ball of ${mesh.radius.toPrecision(4)} m.`,
  );
  for (const note of notes) console.log(note);
};

if (import.meta.main) {
  run().catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
