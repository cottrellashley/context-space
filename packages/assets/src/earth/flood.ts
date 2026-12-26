import { type Globe, Level, meshOf, once, over, ranked, rough, type Trace } from '@hkp/engine';

const MESH = meshOf(40);

/** The ground of the young Earth, high and low. Nobody knows how it lay, so it is hills that look as if they could have been. */
const ground = rough(907, 0.62, 4, 0.52);
const raw = once(() => over(MESH, ground));
const heights = once(() => ranked(raw()));
const order = once(() => Float32Array.from(raw()).sort());

/** How much of the globe the first sea covers when it comes to a place. */
export function drownedAt(x: number, y: number, z: number): number {
  const height = ground(x, y, z);
  const list = order();
  let low = 0;
  let high = list.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (list[middle]! < height) low = middle + 1;
    else high = middle;
  }
  return low / list.length;
}

/** The first sea, which rises through the hollows until only the tops of the highest ground are left. */
export class Flood {
  readonly level = new Level(MESH);
  #share = -1;

  /** Bring the sea to where it covers a share of the globe. What is above it lies inside the rings. */
  to(share: number): this {
    if (share !== this.#share) {
      this.#share = share;
      this.level.trace(heights(), share);
    }
    return this;
  }

  /** The shore as a broken line, drawn through every other triangle of the ground, because nobody knows where it was. */
  readonly broken = (globe: Globe): Trace => {
    const { rings, triangles } = this.level;
    const { up } = MESH;
    return (to) => {
      const { points, starts, count } = rings;
      for (let ring = 0; ring < count; ring++) {
        const first = starts[ring]!;
        const end = starts[ring + 1]!;
        for (let i = first; i < end; i++) {
          if (up[triangles[i]!] === 0) continue;
          if (!globe.see(points, i * 3)) continue;
          const { x, y } = globe;
          if (!globe.see(points, (i + 1 < end ? i + 1 : first) * 3)) continue;
          // on a flat map the other end may have gone round the back
          if (Math.abs(globe.x - x) > 0.2) continue;
          to.moveTo(x, y);
          to.lineTo(globe.x, globe.y);
        }
      }
    };
  };
}
