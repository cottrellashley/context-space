/** Writes a small model the way a 3D program would, so that the path of a contributor can be tried without a big file. */
export interface Box {
  name: string;
  material: string;
  colour: readonly [number, number, number];
  middle: readonly [number, number, number];
  size: readonly [number, number, number];
}

/** A `.glb` file with one box for each part. y is up, as in every such file. */
export function glb(boxes: readonly Box[], more: object = {}): Uint8Array {
  const at: number[] = [];
  const normal: number[] = [];
  const faces: number[] = [];
  for (let axis = 0; axis < 3; axis++)
    for (const s of [-1, 1]) {
      const first = at.length / 3;
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const p = [0, 0, 0];
        const n = [0, 0, 0];
        p[axis] = s / 2;
        p[(axis + 1) % 3] = (u * s) / 2;
        p[(axis + 2) % 3] = v / 2;
        n[axis] = s;
        at.push(...p);
        normal.push(...n);
      }
      faces.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  const raw = new Uint8Array(new Float32Array([...at, ...normal]).buffer);
  const index = new Uint8Array(new Uint16Array(faces).buffer);
  const materials = [...new Set(boxes.map((b) => b.material))];
  const json = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: boxes.map((_, i) => i) }],
    nodes: boxes.map((b) => ({
      name: b.name,
      mesh: materials.indexOf(b.material),
      translation: b.middle,
      scale: b.size,
    })),
    meshes: materials.map((_, material) => ({
      primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material }],
    })),
    materials: materials.map((name) => ({
      name,
      pbrMetallicRoughness: { baseColorFactor: [...boxes.find((b) => b.material === name)!.colour, 1] },
    })),
    accessors: [
      { bufferView: 0, componentType: 5126, count: 24, type: 'VEC3' },
      { bufferView: 0, byteOffset: 288, componentType: 5126, count: 24, type: 'VEC3' },
      { bufferView: 1, componentType: 5123, count: 36, type: 'SCALAR' },
    ],
    bufferViews: [
      { buffer: 0, byteLength: 576 },
      { buffer: 0, byteOffset: 576, byteLength: 72 },
    ],
    buffers: [{ byteLength: 648 }],
    ...more,
  };
  const text = new TextEncoder().encode(JSON.stringify(json));
  const long = Math.ceil(text.length / 4) * 4;
  const out = new Uint8Array(12 + 8 + long + 8 + 648).fill(0x20);
  const head = new DataView(out.buffer);
  head.setUint32(0, 0x46546c67, true);
  head.setUint32(4, 2, true);
  head.setUint32(8, out.length, true);
  head.setUint32(12, long, true);
  head.setUint32(16, 0x4e4f534a, true);
  out.set(text, 20);
  head.setUint32(20 + long, 648, true);
  head.setUint32(24 + long, 0x004e4942, true);
  out.set(raw, 28 + long);
  out.set(index, 28 + long + 576);
  return out;
}

/** Walls of mud brick, a roof of wood, and a door. */
export const HUT: Box[] = [
  {
    name: 'wall front',
    material: 'mudbrick',
    colour: [0.4, 0.25, 0.14],
    middle: [0, 1.25, 1.9],
    size: [5, 2.5, 0.2],
  },
  {
    name: 'wall back',
    material: 'mudbrick',
    colour: [0.4, 0.25, 0.14],
    middle: [0, 1.25, -1.9],
    size: [5, 2.5, 0.2],
  },
  { name: 'roof', material: 'old wood', colour: [0.2, 0.12, 0.06], middle: [0, 2.6, 0], size: [5, 0.2, 4] },
];

export const RECORD = {
  id: 'assets/hut',
  kind: 'house',
  name: 'A hut',
  about: 'A hut for trying things out.',
  regions: [
    {
      role: 'at',
      region: {
        in: 'earth',
        place: { at: [24, 37.6], radius: '3.5 m' },
        scale: ['10 cm', '2 km'],
        time: ['500 BC', '100'],
      },
    },
  ],
  facing: 180,
  files: { model: 'hut.glb', life: 'life.csv' },
  sources: ['wgs84'],
  sure: 'guess',
  body: {
    size: [5, 4, 2.7],
    sides: {
      front: 'guess',
      back: 'guess',
      left: 'guess',
      right: 'guess',
      top: 'worked out',
      inside: 'guess',
    },
    known: ['Nothing. It is made up.'],
    guessed: ['All of it.'],
  },
  sides: { front: 'guess', back: 'guess', left: 'guess', right: 'guess', top: 'worked out', inside: 'guess' },
};

export const LIFE = `part,from,until,again,sure,note
wall*,500 BC,80,,guess,
roof,499 BC,20,30,guess,"It burned, and was put on again"
`;
