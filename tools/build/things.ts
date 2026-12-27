/**
 * Makes what a browser loads from what people gave, for things that stand on the ground.
 *
 * The form says what the shapes are. This makes each of them once, takes away what this universe can never show, and
 * writes the rest as files, with a list of which file stands for what.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Build, type Form, type Mesh, metres, type Shape, writeMesh } from '@hkp/contract';
import type { Made } from '@hkp/engine';
import { allOverSky, sidesOf, toWrite, wayToEye } from './sides.ts';

export interface Told {
  readonly name: string;
  readonly was: number;
  readonly is: number;
  readonly bytes: number;
}

/** Writes the files for one thing into a folder, and says what became of each shape. */
export const buildThing = (form: Form, turn: number, build: Build, to: string): readonly Told[] => {
  const finest = metres(build.finest);
  const told: Told[] = [];
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  const keep = (name: string, shape: Shape, cut: (mesh: Mesh) => Mesh): string | undefined => {
    // only what a form makes by itself is made here. What comes from a file is cooked already
    if (!('make' in shape)) return undefined;
    const was = shape.make(finest);
    const is = build.near === 'whole' ? was : cut(was);
    const bytes = new Uint8Array(writeMesh(toWrite(is)));
    writeFileSync(join(to, name), bytes);
    told.push({ name, was: was.faces.length / 3, is: is.faces.length / 3, bytes: bytes.length });
    return name;
  };
  const parts = form.parts.map((part, i) => {
    if (part.draw !== 'solid') return {};
    const eye = [wayToEye(build.angle, turn)];
    const shape = keep(`${i}.mesh`, part.shape, (mesh) => sidesOf(mesh, eye, finest));
    const shadow =
      typeof part.shadow === 'object'
        ? keep(`${i}-shade.mesh`, part.shadow, (mesh) => sidesOf(mesh, allOverSky(16), finest * 5))
        : undefined;
    return { ...(shape && { shape }), ...(shadow && { shadow }) };
  });
  const lists: { [name: string]: string } = {};
  for (const [name, list] of Object.entries(form.lists ?? {})) {
    if (!('make' in list)) continue;
    const row = list.make();
    const file = `${name}.bin`;
    writeFileSync(join(to, file), new Uint8Array(row.buffer, row.byteOffset, row.byteLength));
    lists[name] = file;
  }
  writeFileSync(join(to, 'made.json'), JSON.stringify({ parts, lists } satisfies Made));
  return told;
};
