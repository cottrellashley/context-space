import { describe, expect, it } from 'vitest';
import { type MeshToWrite, readMesh, writeMesh } from '../src/mesh-file.ts';

/** A square of two triangles, and a coarser grade of one. Every kind of row is there, and one of them has an odd length. */
const square: MeshToWrite = {
  middle: [0.5, 0.5, 0],
  radius: Math.SQRT1_2,
  grades: [
    {
      error: 0,
      at: Float32Array.of(0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0),
      normal: Int8Array.of(0, 0, 127, 0, 0, 0, 127, 0, 0, 0, 127, 0, 0, 0, 127, 0),
      uv: Float32Array.of(0, 1, 1, 1, 1, 0, 0, 0),
      colour: Uint8Array.of(255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 9, 8, 7, 6),
      index: Uint32Array.of(0, 1, 2, 0, 2, 3),
    },
    {
      error: 0.1 + 0.2,
      at: Float32Array.of(0, 0, 0, 1, 0, 0, 1, 1, 0),
      normal: Int8Array.of(0, 0, 127, 0, 0, 0, 127, 0, 0, 0, -127, 0),
      uv: Float32Array.of(0, 1, 1, 1, 1, 0),
      colour: Uint8Array.of(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12),
      index: Uint16Array.of(0, 1, 2),
    },
  ],
};
/** Without the rows that not every model has. */
const plain = ({ grades, ...rest }: MeshToWrite): MeshToWrite => ({
  ...rest,
  grades: grades.map(({ error, at, normal, index }) => ({ error, at, normal, index })),
});

/** Reads a file the way its description says, and not with the reader. */
const byHand = (bytes: ArrayBuffer) => {
  const view = new DataView(bytes);
  const long = view.getUint32(4, true);
  const text = new TextDecoder().decode(bytes.slice(8, 8 + long));
  return { view, start: 8 + long, text, words: JSON.parse(text) };
};

describe('a .mesh file', () => {
  it('comes back as it was written', () => {
    for (const mesh of [square, plain(square)]) {
      const back = readMesh(writeMesh(mesh));
      expect(back.middle).toEqual(mesh.middle);
      expect(back.radius).toBe(mesh.radius);
      expect(back.grades).toEqual([
        { ...mesh.grades[0], corners: 4, faces: 2 },
        { ...mesh.grades[1], corners: 3, faces: 1 },
      ]);
      expect(writeMesh(back)).toEqual(writeMesh(mesh));
    }
  });

  it('is laid out as its description says', () => {
    const bytes = writeMesh(square);
    const { view, start, text, words } = byHand(bytes);
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe('mesh');
    expect(start % 4).toBe(0);
    expect(text).toMatch(/^\{.*\} *$/);
    expect(bytes.byteLength % 4).toBe(0);
    const [fine, coarse] = words.grades;
    expect([fine.error, fine.corners, fine.faces]).toEqual([0, 4, 2]);
    const kinds = Object.entries(fine.arrays).map(([name, [, kind]]: any) => [name, kind]);
    expect(kinds).toEqual([
      ['at', 'f32x3'],
      ['normal', 's8x4'],
      ['uv', 'f32x2'],
      ['colour', 'u8x4'],
      ['index', 'u32'],
    ]);
    expect(coarse.arrays.index[1]).toBe('u16');
    for (const { arrays } of words.grades) {
      for (const [from] of Object.values(arrays) as [number, string][]) expect(from % 4).toBe(0);
    }
    // the third corner of the finest grade, and the last number of the odd row
    expect(view.getFloat32(start + fine.arrays.at[0] + 2 * 12 + 4, true)).toBe(1);
    expect(view.getInt8(start + coarse.arrays.normal[0] + 10)).toBe(-127);
    expect(view.getUint16(start + coarse.arrays.index[0] + 4, true)).toBe(2);
  });

  it('is read without copying', () => {
    const bytes = writeMesh(square);
    const { rows, grades } = readMesh(bytes);
    const { start, words } = byHand(bytes);
    expect(rows.buffer).toBe(bytes);
    expect([rows.byteOffset, rows.byteLength]).toEqual([start, bytes.byteLength - start]);
    grades.forEach((grade, i) => {
      for (const name of ['at', 'normal', 'uv', 'colour', 'index'] as const) {
        expect(grade[name]!.buffer).toBe(bytes);
        expect(grade[name]!.byteOffset - rows.byteOffset).toBe(words.grades[i].arrays[name][0]);
      }
    });
  });

  it('keeps a row once when grades share it, or the beginning of it', () => {
    const [fine] = plain(square).grades as [MeshToWrite['grades'][number]];
    const [at, normal, index] = [
      fine.at.subarray(0, 9),
      fine.normal.subarray(0, 12),
      Uint16Array.of(0, 1, 2),
    ];
    const shared = writeMesh({ ...square, grades: [fine, { error: 1, at, normal, index }] });
    const apart = writeMesh({
      ...square,
      grades: [fine, { error: 1, at: at.slice(), normal: normal.slice(), index }],
    });
    expect(readMesh(shared).rows.length).toBe(readMesh(apart).rows.length - 36 - 12);
    const { words } = byHand(shared);
    expect(words.grades[1].arrays.at).toEqual(words.grades[0].arrays.at);
    expect(readMesh(shared).grades).toEqual(readMesh(apart).grades);
  });

  it('puts the coarsest grade first, so that it can be shown first', () => {
    const { words } = byHand(writeMesh(square));
    const ends = words.grades.map(({ arrays }: any) =>
      Math.max(...Object.values(arrays).map(([from]: any) => from)),
    );
    expect(ends[1]).toBeLessThan(words.grades[0].arrays.at[0]);
  });

  it('says what is wrong with a file that it cannot read', () => {
    const bytes = writeMesh(square);
    expect(() => readMesh(new ArrayBuffer(0))).toThrow('This is not a .mesh file.');
    expect(() => readMesh(new TextEncoder().encode('glTF and more').buffer as ArrayBuffer)).toThrow(
      'not a .mesh',
    );
    for (const length of [4, 7, 8, 100, bytes.byteLength - 4]) {
      expect(() => readMesh(bytes.slice(0, length))).toThrow('cut short');
    }
  });

  it('refuses rows that do not fit together', () => {
    const [fine] = square.grades as [MeshToWrite['grades'][number]];
    const wrong = [
      { ...fine, normal: fine.normal.subarray(4) },
      { ...fine, uv: fine.uv!.subarray(1) },
      { ...fine, colour: fine.colour!.subarray(0, 12) },
      { ...fine, at: fine.at.subarray(0, 11) },
      { ...fine, index: fine.index.subarray(0, 4) },
    ];
    for (const grade of wrong)
      expect(() => writeMesh({ ...square, grades: [grade] })).toThrow(/A grade with/);
  });
});
