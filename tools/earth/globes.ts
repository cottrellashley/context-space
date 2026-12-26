/**
 * Draws the Earth from the data alone, one globe for each moment, to see whether the data is right. It is plain, and
 * not how the Earth looks on the site.
 *
 *   node tools/earth/globes.ts out.png [longitude [latitude [millions of years ago...]]]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createCanvas, type SKRSContext2D } from '@napi-rs/canvas';
import { points } from '../rings.ts';

type V3 = readonly [number, number, number];
type Turn = readonly [number, number, number, number];
interface Plates {
  readonly step: number;
  readonly plates: readonly {
    readonly id: number;
    readonly at: readonly number[];
    readonly turn: readonly Turn[];
  }[];
  readonly shapes: readonly {
    readonly plate: number;
    readonly kind: string;
    readonly from: number;
    readonly to: number;
    readonly ring: readonly number[];
    readonly hole?: true;
  }[];
}

const file = new URL('../../packages/assets/src/earth/data/plates.json', import.meta.url);
const data: Plates = JSON.parse(readFileSync(file, 'utf8'));
const onGlobe = (lon: number, lat: number): V3 => {
  const [l, p] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180];
  return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
};
const shapes = data.shapes.map((s) => ({
  ...s,
  points: points(s.ring).map(([u, v]) => onGlobe(u * data.step, v * data.step)),
}));
const plates = new Map(data.plates.map((p) => [p.id, p]));

export function turnAt(at: readonly number[], turn: readonly Turn[], ago: number): Turn {
  const i = at.findIndex((t) => t >= ago);
  if (i < 0) return turn.at(-1)!;
  if (i === 0) return turn[0]!;
  const [a, b] = [turn[i - 1]!, turn[i]!];
  const t = (ago - at[i - 1]!) / (at[i]! - at[i - 1]!);
  const w = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]));
  if (w < 1e-6) return a;
  const [p, q] = [Math.sin((1 - t) * w) / Math.sin(w), Math.sin(t * w) / Math.sin(w)];
  return a.map((v, k) => p * v + q * b[k]!) as unknown as Turn;
}

export function turned([x, y, z]: V3, [a, b, c, w]: Turn): V3 {
  const [u, v, s] = [2 * (b * z - c * y), 2 * (c * x - a * z), 2 * (a * y - b * x)];
  return [x + w * u + b * s - c * v, y + w * v + c * u - a * s, z + w * s + a * v - b * u];
}

function globe(pen: SKRSContext2D, r: number, ago: number, lon: number, lat: number): void {
  const [l, p] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180];
  const seen = ([x, y, z]: V3): V3 => {
    const [a, b] = [x * Math.cos(l) + y * Math.sin(l), -x * Math.sin(l) + y * Math.cos(l)];
    return [b, z * Math.cos(p) - a * Math.sin(p), z * Math.sin(p) + a * Math.cos(p)];
  };
  pen.save();
  pen.beginPath();
  pen.arc(0, 0, r, 0, 7);
  pen.fillStyle = '#dfe8ea';
  pen.fill();
  pen.clip();
  for (const [kind, land] of [
    ['continent', '#eee9dc'],
    ['coast', '#d8c9a3'],
  ] as const) {
    const paths = shapes
      .filter((s) => s.kind === kind && s.from >= ago && s.to <= ago && !s.hole)
      .flatMap((s) => {
        const plate = plates.get(s.plate)!;
        const turn = turnAt(plate.at, plate.turn, ago);
        const at = s.points.map((q) => seen(turned(q, turn)));
        if (!at.some((q) => q[2] > 0)) return [];
        // What is behind is brought to the edge, which is good enough for a look.
        return [at.map(([x, y, z]) => (z >= 0 ? [x, y] : [x / Math.hypot(x, y), y / Math.hypot(x, y)]))];
      });
    const trace = (path: number[][]): void => {
      pen.beginPath();
      path.forEach(([x, y], i) => {
        if (i) pen.lineTo(x! * r, -y! * r);
        else pen.moveTo(x! * r, -y! * r);
      });
      pen.closePath();
    };
    // The edges first and the land on top, so that only what faces the sea is left of them.
    pen.lineJoin = 'round';
    pen.strokeStyle = kind === 'coast' ? '#222' : '#999';
    pen.lineWidth = kind === 'coast' ? 2.2 : 1.4;
    for (const path of paths) {
      trace(path);
      pen.stroke();
    }
    pen.fillStyle = land;
    pen.strokeStyle = land;
    pen.lineWidth = 0.6;
    for (const path of paths) {
      trace(path);
      pen.fill();
      pen.stroke();
    }
  }
  pen.restore();
  pen.beginPath();
  pen.arc(0, 0, r, 0, 7);
  pen.strokeStyle = '#222';
  pen.lineWidth = 1.5;
  pen.stroke();
}

if (import.meta.main ?? process.argv[1] === new URL(import.meta.url).pathname) {
  const [out, lon = '20', lat = '10', ...when] = process.argv.slice(2);
  if (!out) throw new Error('Say where to put the picture.');
  const moments = (
    when.length
      ? when
      : [
          0, 20, 50, 80, 120, 160, 200, 250, 300, 360, 420, 480, 540, 600, 720, 850, 1000, 1200, 1400, 1600,
          1800, 2500, 3000, 3500,
        ]
  ).map(Number);
  const [r, gap, across] = [150, 30, Math.min(6, moments.length)];
  const cell = 2 * r + gap;
  const canvas = createCanvas(across * cell + gap, Math.ceil(moments.length / across) * (cell + 24) + gap);
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#fbfaf6';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  moments.forEach((ma, i) => {
    pen.save();
    pen.translate(gap + r + (i % across) * cell, gap + r + Math.floor(i / across) * (cell + 24));
    globe(pen, r, ma * 1e6, Number(lon), Number(lat));
    pen.fillStyle = '#222';
    pen.font = '16px serif';
    pen.textAlign = 'center';
    pen.fillText(`${ma} million`, 0, r + 20);
    pen.restore();
  });
  writeFileSync(out, canvas.toBuffer('image/png'));
}
