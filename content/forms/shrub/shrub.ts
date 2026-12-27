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

/**
 * `sprays` is how many there are, and `wide` how wide each is. Fewer and wider
 * ones do for a shrub that is far away.
 */
export function shrub(sprays: number, wide: number, near: boolean, seed = 7): Shrub {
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
      corners.push(((which % 2) + (near ? 0 : 2) + (u + 1) / 2) / 4, (Math.floor(which / 2) + 1 - v / 2) / 2);
    }
    threes.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  return { corners: new Float32Array(corners), threes: new Uint32Array(threes) };
}

/**
 * Sprays of small leathery leaves. The left half holds four single sprays, for shrubs that are near. The right half holds
 * four clusters of many sprays, for far ones. Red is how light a leaf is, green which way it leans, blue is wood, and
 * alpha is the shape.
 */
export function leaves(size = 512): OffscreenCanvas {
  const canvas = new OffscreenCanvas(size * 2, size);
  const c = canvas.getContext('2d')!;
  const random = chance(21);
  const half = size / 2;
  const leaf = (x: number, y: number, turn: number, long: number, light: number) => {
    const lean = Math.round(255 * random());
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.fillStyle = `rgb(${light} ${lean} 0)`;
    c.beginPath();
    c.ellipse(long * 0.5, 0, long * 0.5, long * 0.19, 0, 0, 7);
    c.fill();
    c.fillStyle = `rgb(${Math.min(255, light + 40)} ${lean} 0)`;
    c.beginPath();
    c.ellipse(long * 0.5, -long * 0.08, long * 0.42, long * 0.09, 0, 0, 7);
    c.fill();
    c.restore();
  };
  /** One spray that grows from a point. The leaves drawn last lie on top, and are the lightest. */
  const spray = (x0: number, y0: number, turn: number, tall: number, stems: number, dark: number) => {
    for (let t = 0; t < stems; t++) {
      const order = [...Array(stems).keys()].sort(
        (a, b) => Math.abs(b - (stems - 1) / 2) - Math.abs(a - (stems - 1) / 2),
      );
      const from = (order[t]! / Math.max(stems - 1, 1) - 0.5) * 2;
      const lean = turn + from * 0.72 + (random() - 0.5) * 0.2;
      const long = tall * (0.9 - Math.abs(from) * 0.3) * (0.85 + 0.3 * random());
      const bend = (random() - 0.5) * 0.7;
      const point = (s: number): [number, number, number] => {
        const a = lean + bend * s;
        return [x0 + Math.sin(a) * long * s, y0 - Math.cos(a) * long * s, a - Math.PI / 2];
      };
      c.strokeStyle = 'rgb(60 128 255)';
      c.lineWidth = Math.max(0.7, tall / 90);
      c.beginPath();
      c.moveTo(x0, y0);
      for (let s = 0.1; s <= 0.95; s += 0.1) c.lineTo(...(point(s).slice(0, 2) as [number, number]));
      c.stroke();
      for (let s = 0.16; s <= 1; s += 0.052) {
        const [x, y, a] = point(s);
        const light = dark + (30 + 95 * s) * (0.55 + 0.45 * (t / stems)) + 60 * random();
        for (const side of [-1, 1])
          leaf(
            x,
            y,
            a + side * (1.0 - 0.45 * s) + (random() - 0.5) * 0.5,
            tall * (0.125 - 0.04 * s) * (0.75 + 0.5 * random()),
            light,
          );
      }
      const [x, y, a] = point(0.98);
      leaf(x, y, a, tall * 0.1, dark + 170);
    }
  };
  for (let q = 0; q < 8; q++) {
    const [x, y] = [(q % 4) * half, Math.floor(q / 4) * half];
    c.save();
    c.beginPath();
    c.rect(x + 1, y + 1, half - 2, half - 2);
    c.clip();
    if (q % 4 < 2) spray(x + half / 2, y + half * 0.98, 0, half * 0.9, 9, 0);
    else
      for (let i = 0; i < 46; i++) {
        // a mound of sprays. The ones at the back and the edge come first
        const a = (random() - 0.5) * 2.3;
        const r = (1 - i / 46) * 0.62 + 0.04;
        spray(
          x + half * (0.5 + Math.sin(a) * r * 0.62),
          y + half * (0.99 - Math.cos(a) * r * 0.95),
          a * 0.8,
          half * 0.3,
          4,
          -10 + i * 0.7,
        );
      }
    c.restore();
  }
  return canvas;
}
