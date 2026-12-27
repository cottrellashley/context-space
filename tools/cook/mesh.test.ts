import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Grade, readMesh, writeMesh } from '@hkp/contract';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { differenceFrom, distanceTo } from './distance.ts';
import { cookMesh } from './mesh.ts';
import { cut } from './obj.ts';

let folder = '';
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'cook-'));
});
afterAll(() => rmSync(folder, { recursive: true }));

/** Puts a file into a folder that goes away afterwards, and gives its path. */
const file = (name: string, text: string): string => {
  const path = join(folder, name);
  writeFileSync(path, text);
  return path;
};

// ---- models made in code

type Three = readonly [number, number, number];

/** A ball in OBJ. Its picture is wrapped round it once, so that there is a seam from pole to pole. */
const ball = (steps: number, { normals = true } = {}): string => {
  const lines: string[] = [];
  for (let j = 0; j <= steps; j++) {
    for (let i = 0; i <= steps * 2; i++) {
      const [a, b] = [((i % (steps * 2)) * Math.PI) / steps, (j * Math.PI) / steps];
      const p = [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)].map((v) => v.toFixed(6));
      lines.push(`v ${p.join(' ')}`, `vt ${i / steps / 2} ${1 - j / steps}`);
      if (normals) lines.push(`vn ${p.join(' ')}`);
    }
  }
  for (let j = 0; j < steps; j++) {
    for (let i = 1; i <= steps * 2; i++) {
      const row = steps * 2 + 1;
      const corners = [j * row + i, (j + 1) * row + i, (j + 1) * row + i + 1, j * row + i + 1];
      lines.push(`f ${corners.map((c) => (normals ? `${c}/${c}/${c}` : `${c}/${c}`)).join(' ')}`);
    }
  }
  return lines.join('\n');
};

/** A box in OBJ, from 0 to its size, with no normals. */
const BOX = [
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `v ${(i & 1) * 2} ${((i >> 1) & 1) * 3} ${(i >> 2) * 4}`),
  ...['1 3 4 2', '5 6 8 7', '1 2 6 5', '3 7 8 4', '1 5 7 3', '2 4 8 6'].map((f) => `f ${f}`),
].join('\n');

/** One triangle in glTF, with whatever else is given. */
const triangle = (more: object, primitive: object = {}): string => {
  const at = Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1, 0);
  return JSON.stringify({
    asset: { version: '2.0' },
    buffers: [
      {
        byteLength: 36,
        uri: `data:application/octet-stream;base64,${Buffer.from(at.buffer).toString('base64')}`,
      },
    ],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, ...primitive }] }],
    ...more,
  });
};

// ---- what is asked of a grade

const corner = ({ at, index }: Pick<Grade, 'at' | 'index'>, i: number): Three => {
  const c = index[i]! * 3;
  return [at[c]!, at[c + 1]!, at[c + 2]!];
};
const minus = (a: Three, b: Three): Three => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Three, b: Three): Three => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Three, b: Three): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Square to a face, and twice as long as the face is large. */
const square = (grade: Pick<Grade, 'at' | 'index'>, face: number): Three => {
  const [a, b, c] = [0, 1, 2].map((k) => corner(grade, face * 3 + k)) as [Three, Three, Three];
  return cross(minus(b, a), minus(c, a));
};
const normal = (grade: Pick<Grade, 'normal'>, c: number): Three => {
  const [x, y, z] = [grade.normal[c * 4]!, grade.normal[c * 4 + 1]!, grade.normal[c * 4 + 2]!];
  const long = Math.hypot(x, y, z);
  return [x / long, y / long, z / long];
};
const faces = (grade: Pick<Grade, 'index'>): readonly number[] =>
  Array.from({ length: grade.index.length / 3 }, (_, i) => i);

/** Goes the whole way, into the bytes of a file and out again. */
const cooked = async (path: string, wishes = {}) => {
  const { mesh, notes } = await cookMesh(path, wishes);
  return { ...readMesh(writeMesh(mesh)), notes };
};

describe('the grades of a model', () => {
  /** A ball that is made ready once for all that is asked of it here, because that takes a while. */
  let round: Awaited<ReturnType<typeof cooked>>;
  beforeAll(async () => {
    round = await cooked(file('ball.obj', ball(32)));
  }, 30_000);

  it('get coarser while their errors grow', () => {
    const { grades, middle, radius } = round;
    expect(grades.length).toBeGreaterThan(4);
    expect(grades[0]!.error).toBe(0);
    expect(grades[0]!.faces).toBe(32 * 64 * 2 - 64 * 2);
    grades.slice(1).forEach((grade, i) => {
      const before = grades[i]!;
      expect(grade.faces).toBeLessThan(before.faces * 0.55);
      expect(grade.error).toBeGreaterThan(before.error);
    });
    expect(grades.at(-1)!.faces).toBeLessThanOrEqual(150);
    expect(grades.at(-1)!.faces).toBeGreaterThan(50);

    for (const grade of grades) {
      // the middles of the faces of the finest are a little inside the ball
      const slack = grade.error + 0.0035;
      for (const face of faces(grade)) {
        const at = [0, 1, 2].map((k) => corner(grade, face * 3 + k)) as [Three, Three, Three];
        const inside = [0, 1, 2].map((k) => (at[0][k]! + at[1][k]! + at[2][k]!) / 3);
        for (const p of [...at, inside]) expect(Math.abs(Math.hypot(...p) - 1)).toBeLessThan(slack);
        for (const p of at) expect(Math.hypot(...minus(p, middle))).toBeLessThanOrEqual(radius);
      }
      for (let c = 0; c < grade.corners; c++) {
        const out: Three = [grade.at[c * 3]!, grade.at[c * 3 + 1]!, grade.at[c * 3 + 2]!];
        expect(dot(normal(grade, c), out)).toBeGreaterThan(0.95);
      }
      expect(Math.max(...grade.index)).toBe(grade.corners - 1);
    }
    expect(Math.hypot(...middle)).toBeLessThan(0.02);
    expect(radius).toBeLessThan(1.05);
  });

  it('open no gaps where the picture jumps', () => {
    for (const grade of round.grades) {
      const edges = new Set<string>();
      for (const face of faces(grade)) {
        for (let k = 0; k < 3; k++) {
          const [a, b] = [corner(grade, face * 3 + k), corner(grade, face * 3 + ((k + 1) % 3))];
          edges.add(`${a} to ${b}`);
        }
      }
      // whatever runs one way along one face runs the other way along its neighbour
      for (const edge of edges) expect(edges.has(edge.split(' to ').reverse().join(' to '))).toBe(true);
    }
  });

  it('are the model alone if it has few faces', async () => {
    const { grades } = await cooked(file('few.obj', BOX));
    expect(grades.map(({ faces }) => faces)).toEqual([12]);
  });
});

describe('a model without normals', () => {
  it('gets sharp ones where its faces meet sharply', async () => {
    const { grades, middle, radius } = await cooked(file('box.obj', BOX));
    const [box] = grades as [Grade];
    // each of the eight corners has three normals
    expect(box.corners).toBe(24);
    for (const face of faces(box)) {
      const way = square(box, face);
      for (let k = 0; k < 3; k++) {
        expect(dot(normal(box, box.index[face * 3 + k]!), way)).toBeCloseTo(Math.hypot(...way), 3);
      }
    }
    expect(radius).toBeGreaterThanOrEqual(Math.hypot(2, 3, 4) / 2);
    expect(radius).toBeLessThan((Math.hypot(2, 3, 4) / 2) * 1.01);
    [1, 1.5, 2].forEach((v, k) => {
      expect(middle[k]).toBeCloseTo(v, 1);
    });
  });

  it('gets smooth ones everywhere else', async () => {
    const [grade] = (await cooked(file('bare.obj', ball(16, { normals: false })))).grades as [Grade];
    for (let c = 0; c < grade.corners; c++) {
      const out: Three = [grade.at[c * 3]!, grade.at[c * 3 + 1]!, grade.at[c * 3 + 2]!];
      expect(dot(normal(grade, c), out)).toBeGreaterThan(Math.cos((4 * Math.PI) / 180));
    }
  });

  it('is smooth or sharp as it is asked to be', async () => {
    const path = file('crease.obj', BOX);
    expect((await cooked(path, { crease: 180 })).grades[0]!.corners).toBe(8);
    expect((await cooked(path, { crease: 0 })).grades[0]!.corners).toBe(24);
  });
});

describe('a glTF', () => {
  it('has each part where it belongs, in its true size, with z up', async () => {
    const nodes = [
      { children: [1, 2], translation: [10, 20, 30], scale: [2, 2, 2] },
      { mesh: 0, translation: [1, 0, 0] },
      // a quarter turn about y, and then one that mirrors it
      { mesh: 0, rotation: [0, Math.SQRT1_2, 0, Math.SQRT1_2], scale: [1, 1, -1] },
    ];
    const path = file('parts.gltf', triangle({ nodes, scenes: [{ nodes: [0] }] }));
    const [grade] = (await cooked(path)).grades as [Grade];
    const places = (from: number) =>
      [0, 1, 2].map((k) => corner(grade, from * 3 + k).map((v) => Math.round(v * 1e4) / 1e4));
    const both = [places(0), places(1)].map((at) =>
      at.sort((a, b) => a[2]! - b[2]! || a[0]! - b[0]! || a[1]! - b[1]!),
    );
    // y and z of the file are z and -y here
    expect(both).toContainEqual([
      [12, -30, 20],
      [14, -30, 20],
      [12, -30, 22],
    ]);
    // x of this one has gone to -z, which is y here
    expect(both).toContainEqual([
      [10, -30, 20],
      [10, -28, 20],
      [10, -30, 22],
    ]);
    // the front of both is still the front: z of the file for the one, and x for the other, because that was mirrored
    const ways = faces(grade).map((face) => square(grade, face).map((v) => Math.round(v / 4)));
    expect(ways).toContainEqual([0, -1, 0]);
    expect(ways.flat().filter(Boolean)).toHaveLength(2);
    for (const face of faces(grade)) {
      expect(dot(normal(grade, grade.index[face * 3]!), square(grade, face))).toBeCloseTo(4, 3);
    }
    const lying = (await cooked(path, { up: 'z', scale: 0.5 })).grades[0]!;
    expect(Math.min(...lying.at.filter((_, i) => i % 3 === 2))).toBeCloseTo(14, 4);
  });

  it('keeps a flat colour as the colour of its corners, in sRGB', async () => {
    const pbrMetallicRoughness = { baseColorFactor: [0.5, 0, 1, 0.25] };
    const nodes = [{ mesh: 0 }];
    const solid = triangle({ nodes, materials: [{ pbrMetallicRoughness }] }, { material: 0 });
    const clear = triangle(
      { nodes, materials: [{ pbrMetallicRoughness, alphaMode: 'BLEND' }] },
      { material: 0 },
    );
    const colourOf = async (path: string) => [...(await cooked(path)).grades[0]!.colour!.subarray(0, 4)];
    expect(await colourOf(file('solid.gltf', solid))).toEqual([188, 0, 255, 255]);
    expect(await colourOf(file('clear.gltf', clear))).toEqual([188, 0, 255, 64]);
    expect((await cooked(file('white.gltf', triangle({ nodes })))).grades[0]!.colour).toBeUndefined();
  });

  it('says what it left out, and what it cannot read', async () => {
    const nodes = [{ mesh: 0 }];
    const lines = triangle({ nodes }, { mode: 1 });
    await expect(cooked(file('lines.gltf', lines))).rejects.toThrow('There are no faces in it.');
    const moving = file('moving.gltf', triangle({ nodes, animations: [{}] }));
    expect((await cooked(moving)).notes[0]).toMatch(/movement was left out/);
    const packed = triangle({ nodes }, { extensions: { KHR_draco_mesh_compression: {} } });
    await expect(cooked(file('packed.gltf', packed))).rejects.toThrow(/Draco/);
    await expect(cooked('model.fbx')).rejects.toThrow(/not a .glb, .gltf or .obj/);
  });

  it('says so if its picture has to repeat', async () => {
    const tiled = (far: number) => `v 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nvt ${far} 0\nvt 0 1\nf 1/1 2/2 3/3`;
    expect((await cooked(file('once.obj', tiled(1)))).notes).toEqual([]);
    expect((await cooked(file('twice.obj', tiled(2)))).notes[0]).toMatch(/has to repeat/);
  });
});

describe('an OBJ', () => {
  it('has faces with many corners, colours, and numbers that count back', async () => {
    file('paint.mtl', 'newmtl red\nKd 0.5 0 0\n\nnewmtl blue\nKd 0 0 1\nd 0.5\n');
    // a flat L with six corners, and beside it a triangle that counts back from the last corner
    const text = [
      'mtllib paint.mtl',
      ...['0 0 0', '2 0 0', '2 1 0', '1 1 0', '1 2 0', '0 2 0'].map((p) => `v ${p}`),
      'usemtl red',
      'f 1 2 3 4 5 6',
      ...['5 0 0', '6 0 0', '5 1 0'].map((p) => `v ${p}`),
      'usemtl blue',
      'f -3 -2 -1',
    ];
    const [grade] = (await cooked(file('paint.obj', text.join('\n')))).grades as [Grade];
    const ways = faces(grade).map((face) => square(grade, face));
    expect(ways).toHaveLength(5);
    for (const way of ways) expect(way[2]).toBeCloseTo(Math.hypot(...way), 9);
    // the L is as large as three squares, and the triangle as half of one
    expect(ways.reduce((sum, [, , z]) => sum + z / 2, 0)).toBeCloseTo(3.5, 6);
    const colours = new Set(
      Array.from({ length: grade.corners }, (_, c) => `${grade.colour!.subarray(c * 4, c * 4 + 4)}`),
    );
    expect(colours).toEqual(new Set(['128,0,0,255', '0,0,255,128']));
  });

  it('may have faces that bend inwards any way round', () => {
    const star: Three[] = Array.from({ length: 10 }, (_, i) => {
      const [far, a] = [i % 2 ? 0.3 : 1, (i * Math.PI) / 5];
      return [0, Math.cos(a) * far, Math.sin(a) * far];
    });
    for (const points of [star, star.toReversed()]) {
      const index = Uint32Array.from(cut(points));
      expect(index).toHaveLength(24);
      const at = Float32Array.from(points.flat());
      const whole = 5 * Math.sin(Math.PI / 5) * 0.3;
      const sizes = faces({ index }).map((face) => square({ at, index }, face)[0] / 2);
      expect(Math.abs(sizes.reduce((a, b) => a + b, 0))).toBeCloseTo(whole, 5);
      expect(new Set(sizes.map(Math.sign)).size).toBe(1);
    }
  });
});

describe('the distance between two surfaces', () => {
  /** A box between two places. */
  const box = (low: Three, high: Three): { at: Float32Array; index: Uint32Array } => {
    const at = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [0, 1, 2].map((k) => ((i >> k) & 1 ? high : low)[k]!));
    const sides = [0, 2, 3, 1, 4, 5, 7, 6, 0, 1, 5, 4, 2, 6, 7, 3, 0, 4, 6, 2, 1, 3, 7, 5];
    const index = [0, 4, 8, 12, 16, 20].flatMap((s) => [0, 1, 2, 0, 2, 3].map((k) => sides[s + k]!));
    return { at: Float32Array.from(at), index: Uint32Array.from(index) };
  };
  const both = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) => ({
    at: Float32Array.of(...a.at, ...b.at),
    index: Uint32Array.of(...a.index, ...b.index.map((i) => i + 8)),
  });

  it('is found from any point', () => {
    const distance = distanceTo(box([0, 0, 0], [1, 1, 1]));
    expect(distance(0.5, 0.5, 3)).toBeCloseTo(2, 9);
    expect(distance(0.5, 0.4, 0.5)).toBeCloseTo(0.4, 9);
    expect(distance(2, 2, 0.5)).toBeCloseTo(Math.SQRT2, 9);
    expect(distance(-1, -1, -1)).toBeCloseTo(Math.sqrt(3), 9);
    // anything that is near enough will do
    expect(distance(0.5, 0.5, 1.5, 2)).toBeLessThanOrEqual(2);
  });

  it('is how far a face has moved', () => {
    const difference = differenceFrom(box([0, 0, 0], [1, 1, 1]));
    expect(difference(box([0, 0, 0], [1, 1, 1]))).toBeLessThan(1e-6);
    expect(difference(box([0, 0, 0], [1, 1, 1.1]))).toBeCloseTo(0.1, 2);
    expect(difference(box([0, 0, 0], [1, 1, 1.1]), 0.5)).toBe(0.5);
  });

  it('counts a thin part that is gone by how thin it was', () => {
    const slab = box([0, 0, 0], [1, 1, 0.1]);
    const rod = both(slab, box([0.5, 0.5, 0.1], [0.51, 0.51, 1.1]));
    const wall = both(slab, box([0, 0.5, 0.1], [1, 0.51, 1.1]));
    // the end of the rod is 1 away from the slab, and the rod is 0.01 thick
    expect(differenceFrom(rod)(slab)).toBeGreaterThan(0.01);
    expect(differenceFrom(rod)(slab)).toBeLessThan(0.04);
    // a wall is as thin, but it can be seen from the front
    expect(differenceFrom(wall)(slab)).toBeGreaterThan(0.4);
  });
});

describe('the command', () => {
  it('writes the file and says what is in it', () => {
    const [from, to] = [file('given.obj', ball(12)), join(folder, 'made.mesh')];
    const command = join(import.meta.dirname, 'mesh.ts');
    const said = execFileSync(process.execPath, [command, from, to, '--scale', '2'], { encoding: 'utf8' });
    const { buffer, byteOffset, byteLength } = readFileSync(to);
    const { grades, radius } = readMesh(buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer);
    expect(radius).toBeGreaterThan(1.99);
    for (const { faces, corners } of grades) expect(said).toMatch(new RegExp(` ${faces} +${corners} `));
    expect(said).toContain('made.mesh');
  });

  it('writes over nothing but its own files', () => {
    const from = file('dear.obj', ball(2));
    const command = join(import.meta.dirname, 'mesh.ts');
    const { status, stderr } = spawnSync(process.execPath, [command, from, from], { encoding: 'utf8' });
    expect([status, stderr.split('<')[0]]).toEqual([1, 'Use it like this: node tools/cook/mesh.ts ']);
    expect(readFileSync(from, 'utf8')).toBe(ball(2));
  });
});
