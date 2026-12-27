/** The land of the Earth at a moment, painted from pole to pole from the plates. */
export interface Plates {
  readonly step: number;
  readonly plates: readonly {
    readonly id: number;
    readonly at: readonly number[];
    readonly turn: readonly (readonly number[])[];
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
type V = readonly [number, number, number];

let asked = false;
let ready:
  | { shapes: { plate: Plates['plates'][number]; from: number; to: number; hole: boolean; points: V[] }[] }
  | undefined;
const W = 720;
const H = 360;
let canvas: OffscreenCanvas | undefined;
let painted = Number.NaN;
let version = 0;
let last = 0;

let source: (() => Promise<Plates>) | undefined;
/** Says where the plates are to be had. They are fetched when the land is first wanted. */
export function platesFrom(load: () => Promise<Plates>): void {
  source = load;
}

async function fetchPlates(load: () => Promise<Plates>): Promise<void> {
  const data = await load();
  const plates = new Map(data.plates.map((p) => [p.id, p]));
  ready = {
    shapes: data.shapes
      .filter((s) => s.kind === 'coast' && plates.has(s.plate))
      .map((s) => {
        const points: V[] = [];
        let [x, y] = [0, 0];
        for (let i = 0; i < s.ring.length; i += 2) {
          x += s.ring[i]!;
          y += s.ring[i + 1]!;
          const [l, p] = [(x * data.step * Math.PI) / 180, (y * data.step * Math.PI) / 180];
          points.push([Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)]);
        }
        return { plate: plates.get(s.plate)!, from: s.from, to: s.to, hole: !!s.hole, points };
      }),
  };
}

function turnAt(at: readonly number[], turn: readonly (readonly number[])[], ago: number): readonly number[] {
  const i = at.findIndex((t) => t >= ago);
  if (i < 0) return turn.at(-1)!;
  if (i === 0) return turn[0]!;
  const [a, b] = [turn[i - 1]!, turn[i]!];
  const t = (ago - at[i - 1]!) / (at[i]! - at[i - 1]!);
  const q = a.map((v, k) => v * (1 - t) + b[k]! * t);
  const l = Math.hypot(...q);
  return q.map((v) => v / l);
}

/** Red is land, and green is how much of it is covered with plants. */
export function worldMap(
  ago: number,
  px: number,
): { key: string; version: number; image: OffscreenCanvas } | undefined {
  if (source && !asked && px > 30) {
    asked = true;
    void fetchPlates(source);
  }
  if (!ready) return undefined;
  canvas ??= new OffscreenCanvas(W, H);
  const known = Math.min(ago, 1.8e9);
  const now = performance.now();
  // the plates move a few centimetres in a year, so the land is painted again only when it would look different
  if (Number.isNaN(painted) || (Math.abs(known - painted) > 1.5e6 && now - last > 140)) {
    last = now;
    painted = known;
    version++;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    const green = Math.max(0, Math.min(1, (4.6e8 - known) / 1e8));
    for (const s of ready.shapes) {
      if (s.from < known || s.to > known) continue;
      const [a, b, d, w] = turnAt(s.plate.at, s.plate.turn, known) as [number, number, number, number];
      const path: [number, number][] = [];
      let lon = 0;
      let sum = 0;
      let north = 0;
      s.points.forEach(([x, y, z], i) => {
        const [u, v, k] = [2 * (b * z - d * y), 2 * (d * x - a * z), 2 * (a * y - b * x)];
        const [X, Y, Z] = [x + w * u + b * k - d * v, y + w * v + d * u - a * k, z + w * k + a * v - b * u];
        let l = Math.atan2(Y, X);
        if (i) l += Math.round((lon - l) / (Math.PI * 2)) * Math.PI * 2;
        sum += i ? l - lon : 0;
        lon = l;
        north += Z;
        path.push([
          ((l / Math.PI + 1) * W) / 2,
          (0.5 - Math.asin(Math.max(-1, Math.min(1, Z))) / Math.PI) * H,
        ]);
      });
      if (path.length < 3) continue;
      // a coast that goes right round a pole is closed over it
      if (Math.abs(sum) > 5) {
        const edge = north > 0 ? 0 : H;
        path.push([path.at(-1)![0], edge], [path[0]![0], edge]);
      }
      const mean = north / s.points.length;
      const wet = Math.abs(mean) > 0.32 && Math.abs(mean) < 0.55 ? 0.35 : 1;
      c.fillStyle = s.hole ? '#000' : `rgb(255 ${Math.round(255 * green * wet)} 0)`;
      for (const shift of [-W, 0, W]) {
        c.beginPath();
        path.forEach(([x, y], i) => {
          if (i) c.lineTo(x + shift, y);
          else c.moveTo(x + shift, y);
        });
        c.fill();
      }
    }
  }
  return { key: 'land', version, image: canvas };
}
