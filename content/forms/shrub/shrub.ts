/**
 * A low evergreen shrub of the dry coasts of the Mediterranean, such as mastic or thorny burnet. It is a dome of small
 * sprays of leaves. The dome is 1 wide each way and about 0.8 high, and stands on the ground.
 */

function chance(seed: number) {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

export interface Shrub {
  /** Place, the way out of the dome, and the corner of the picture of leaves: 8 numbers. */
  corners: Float32Array<ArrayBuffer>;
  threes: Uint32Array<ArrayBuffer>;
}

/** `sprays` is how many there are, and `wide` how wide each is. Fewer and wider ones do for a shrub that is far away. */
export function shrub(sprays: number, wide: number, seed = 7): Shrub {
  const random = chance(seed);
  const corners: number[] = [];
  const threes: number[] = [];
  for (let i = 0; i < sprays; i++) {
    // evenly over the dome, with some deeper inside
    const turn = i * 2.39996 + random() * 0.5;
    const up = 1 - ((i + 0.5) / sprays) * 1.08;
    const level = Math.sqrt(Math.max(0, 1 - up * up));
    const deep = i % 4 === 3 ? 0.45 + 0.3 * random() : 0.78 + 0.22 * random();
    const lump = 1 + 0.16 * Math.sin(turn * 3 + 1.3) + 0.1 * Math.sin(turn * 5 + up * 7);
    const out = [Math.cos(turn) * level, Math.sin(turn) * level, Math.max(up, -0.08)] as const;
    const at = [out[0] * deep * lump, out[1] * deep * lump, 0.06 + out[2] * deep * 0.78 * lump] as const;
    // each spray points outward and up, and is turned a little out of line
    const grow = [
      out[0] * 0.75 + (random() - 0.5) * 0.9,
      out[1] * 0.75 + (random() - 0.5) * 0.9,
      0.55 + random() * 0.6,
    ];
    const g = Math.hypot(...grow);
    for (let k = 0; k < 3; k++) grow[k]! /= g;
    const other = [
      out[1] * grow[2]! - out[2] * grow[1]!,
      out[2] * grow[0]! - out[0] * grow[2]!,
      out[0] * grow[1]! - out[1] * grow[0]!,
    ];
    const o = Math.hypot(...other) || 1;
    const size = wide * (0.75 + 0.5 * random());
    const which = Math.floor(random() * 4);
    const first = corners.length / 8;
    for (const [u, v] of [
      [-1, 0],
      [1, 0],
      [1, 2],
      [-1, 2],
    ] as const) {
      for (let k = 0; k < 3; k++)
        corners.push(at[k]! + ((other[k]! / o) * u + grow[k]! * (v - 0.7)) * size * 0.5);
      corners.push(...out);
      corners.push(((which % 2) + (u + 1) / 2) / 2, (Math.floor(which / 2) + 1 - v / 2) / 2);
    }
    threes.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  return { corners: new Float32Array(corners), threes: new Uint32Array(threes) };
}

/** Four sprays of small leathery leaves. Red is how light a leaf is, green how near its middle, and alpha its shape. */
export function leaves(size = 512): OffscreenCanvas {
  const canvas = new OffscreenCanvas(size, size);
  const c = canvas.getContext('2d')!;
  const random = chance(21);
  const half = size / 2;
  const leaf = (x: number, y: number, turn: number, long: number, light: number) => {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.fillStyle = `rgb(${light} 128 0)`;
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(long * 0.28, -long * 0.3, long * 0.75, -long * 0.26, long, 0);
    c.bezierCurveTo(long * 0.75, long * 0.26, long * 0.28, long * 0.3, 0, 0);
    c.fill();
    c.strokeStyle = `rgb(${Math.min(255, light + 46)} 128 0)`;
    c.lineWidth = Math.max(1, long * 0.05);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(long * 0.92, 0);
    c.stroke();
    c.restore();
  };
  for (let q = 0; q < 4; q++) {
    c.save();
    c.beginPath();
    c.rect((q % 2) * half, Math.floor(q / 2) * half, half, half);
    c.clip();
    const [x0, y0] = [((q % 2) + 0.5) * half, (Math.floor(q / 2) + 0.98) * half];
    for (let t = 0; t < 5; t++) {
      const lean = (t - 2) * 0.36 + (random() - 0.5) * 0.25;
      const long = half * (0.82 - Math.abs(t - 2) * 0.13);
      const bend = (random() - 0.5) * 0.5;
      const point = (s: number): [number, number, number] => {
        const a = lean + bend * s;
        return [x0 + Math.sin(a) * long * s, y0 - Math.cos(a) * long * s, a - Math.PI / 2];
      };
      c.strokeStyle = 'rgb(70 40 255)';
      c.lineWidth = size / 190;
      c.beginPath();
      c.moveTo(x0, y0);
      for (let s = 0.1; s <= 0.95; s += 0.1) c.lineTo(...(point(s).slice(0, 2) as [number, number]));
      c.stroke();
      for (let s = 0.2; s <= 1; s += 0.085) {
        const [x, y, a] = point(s);
        for (const side of [-1, 1])
          leaf(
            x,
            y,
            a + side * (0.95 - 0.45 * s) + (random() - 0.5) * 0.4,
            half * (0.17 - 0.05 * s) * (0.8 + 0.4 * random()),
            90 + random() * 90,
          );
      }
      const [x, y, a] = point(0.98);
      leaf(x, y, a, half * 0.13, 170);
    }
    c.restore();
  }
  return canvas;
}
