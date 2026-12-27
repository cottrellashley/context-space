import type { Ages } from '@hkp/nature';
import { describe, expect, it } from 'vitest';
import type { Chip } from '../src/gl.ts';
import { type Piece, seams } from '../src/seams.ts';
import { landOf, Seas, shoreOf } from '../src/seas.ts';
import { area, Cutter, closed, widened } from '../src/shapes.ts';
import type { Ask } from '../src/worker.ts';

const box = (w: number, s: number, e: number, n: number): number[] => [w, s, e, s, e, n, w, n];
/** The land of a map in cells of 10 degrees, as the middles of its cells. */
const cells = (land: Uint8Array): string[] =>
  [...land].flatMap((v, k) => (v ? [`${(k % 36) * 10 - 175} ${85 - Math.floor(k / 36) * 10}`] : []));

describe('a map of what is land', () => {
  it('has the cells that lie within an outline and not in a hole of it', () => {
    expect(cells(landOf([box(0, 0, 30, 30), box(10, 10, 20, 20)], 10)).sort()).toEqual(
      ['5 5', '15 5', '25 5', '5 15', '25 15', '5 25', '15 25', '25 25'].sort(),
    );
  });
  it('goes on over the edge of the map', () => {
    expect(cells(landOf([box(170, 0, 190, 10)], 10)).sort()).toEqual(['-175 5', '175 5']);
  });
});

/** Two ages in cells of 10 degrees: at first all is sea, and before that the northern half is land. */
const ages: Ages = {
  ...{ cell: 10, band: 90, kinds: ['land', 'shallow', 'deep'], seas: 5e8 },
  ages: [
    { ago: 1e7, rows: Array.from({ length: 18 }, () => [1, 36]) },
    { ago: 3e7, rows: Array.from({ length: 18 }, (_, y) => [y < 9 ? 0 : 4, 36]) },
  ],
};
describe('the shores of the older ages', () => {
  it('are told in kilometres, inland as more than nothing and at sea as less', () => {
    const { far, wide } = shoreOf(2, ages, () => new Uint8Array());
    expect(wide).toBe(36);
    // half a cell from the equator, and as far from it as the pole nearly is
    expect(far[8 * 36]).toBeCloseTo(556, -1);
    expect(far[9 * 36]).toBeCloseTo(-556, -1);
    expect(far[0]).toBeCloseTo(85 * 111.2, -2);
  });

  const asked: Ask[] = [];
  const chip = { map: (wide: number, tall: number) => `${wide} by ${tall}` } as unknown as Chip;
  const seas = new Seas(chip, (q) => asked.push(q), ['ages', 'today']);
  const next = (): number | undefined => {
    const q = asked.shift();
    return q?.want === 'shore' ? q.n : undefined;
  };
  it('are only asked for when somebody goes back as far as that', () => {
    expect(seas.at(1e6)).toBeUndefined();
    expect(asked).toEqual([]);
    expect(seas.at(2e6)).toBeUndefined();
    expect(asked.splice(0)).toEqual([{ want: 'ages', url: 'ages' }]);
    expect(seas.ready(1e6)).toBe(true);
    expect(seas.ready(2.8e7)).toBe(false);
  });
  it('come one by one, the nearest first, and the nearest that is there will do meanwhile', () => {
    expect(seas.at(2.8e7)).toBeUndefined();
    seas.dated([1e7, 3e7]);
    expect(next()).toBe(2);
    expect(asked).toEqual([]);
    seas.got({ n: 2, wide: 36, far: new Float32Array(36 * 18) });
    expect(seas.at(2.8e7)).toMatchObject({ younger: '36 by 18', older: '36 by 18', part: 0, winds: 1 });
    expect(seas.ready(2.8e7)).toBe(false);
    expect(next()).toBe(1);
    seas.got({ n: 1, wide: 36, far: new Float32Array(36 * 18) });
    expect(seas.ready(2.8e7)).toBe(true);
    expect(seas.at(2.8e7)!.part).toBeCloseTo(0.9);
    expect(next()).toBe(0);
    seas.got({ n: 0, wide: 72, far: new Float32Array(72 * 36) });
    expect(asked).toEqual([]);
  });
  it('take the bends of today’s own lines at first, and get those of an old coast bit by bit', () => {
    expect(seas.at(2.58e6)).toMatchObject({ younger: '72 by 36', older: '36 by 18', part: 0, winds: 0 });
    expect(seas.at(4e6)!.winds).toBeCloseTo((3 * (4 - 2.58)) / (10 - 2.58));
    expect(seas.at(9e6)!.winds).toBe(1);
    expect(seas.at(2.5e6)).toBeUndefined();
  });
});

describe('pieces of crust', () => {
  it('get an outline further out on every side, whichever way round they are told', () => {
    const ring = box(-10, -10, 10, 10);
    const back = [-10, 10, 10, 10, 10, -10, -10, -10];
    for (const r of [ring, back]) {
      const [own, wider] = widened(r, 1);
      expect(own.map((v) => Math.round(v * 1e6) / 1e6)).toEqual(r);
      for (const [i, v] of wider.entries()) expect(Math.abs(v) - Math.abs(r[i]!)).toBeCloseTo(1, 1);
    }
    // round a pole further out is further from it
    const round = Array.from({ length: 12 }, (_, i) => [i * 30 - 180, -70]).flat();
    const [, wider] = widened(round, 1);
    expect(Math.abs(area(closed(wider)))).toBeGreaterThan(Math.abs(area(closed(round))));
    expect(wider[1]).toBeGreaterThan(-69.2);
  });

  const piece = (plate: number, from: number, ring: number[]): Piece => {
    const [own, wider] = widened(ring, 0.35);
    return { plate, from, to: 0, own, wider };
  };
  const laid = (pieces: Piece[], coasts: Parameters<typeof seams>[1] = []) => {
    const [into, edges] = [new Cutter(), [] as number[]];
    seams(pieces, coasts, into, edges);
    const { points, order } = into.mesh();
    const tags = [...new Set(Array.from({ length: points.length / 6 }, (_, i) => points[i * 6 + 3]!))];
    const lines = Array.from({ length: edges.length / 9 }, (_, i) => edges.slice(i * 9, i * 9 + 9));
    return { tags: tags.sort((a, b) => a - b), corners: order.length, points, lines };
  };
  it('have ground between them along the side where they touch today', () => {
    const { tags, points, lines } = laid([
      piece(3, 9e7, box(0, 0, 10, 10)),
      piece(5, 4e7, box(10, 0, 20, 10)),
    ]);
    // each tells its own plate, and the other one in thousands after that
    expect(tags).toEqual([5.25, 5.75, 3.25, 3.75].map((v) => v + 1024 * (v < 5 ? 6 : 4)));
    for (let i = 0; i < points.length; i += 6) {
      // on the side they share, and only for as long as both are there
      expect(Math.atan2(-points[i + 2]!, points[i]!) * 57.29578).toBeCloseTo(10, 3);
      expect(points[i + 4]).toBe(40);
    }
    // the line along that side tells the neighbour, and those of the other three sides do not
    const seam = lines.filter((l) => l[6]! > 1024);
    expect(new Set(seam.map((l) => l[6]))).toEqual(new Set([3 + 6 * 1024, 5 + 4 * 1024]));
    expect(lines.length).toBeGreaterThan(seam.length * 3);
  });
  it('have none if one plate carries both, or if they were never there together', () => {
    const one = laid([piece(3, 9e7, box(0, 0, 10, 10)), piece(3, 4e7, box(10, 0, 20, 10))]);
    expect(one.corners).toBe(0);
    expect(one.lines.some(([x, , z]) => Math.abs(Math.atan2(-z!, x!) * 57.29578 - 10) < 0.3)).toBe(false);
    const gone = { ...piece(5, 9e7, box(10, 0, 20, 10)), to: 5e7 };
    expect(laid([piece(3, 4e7, box(0, 0, 10, 10)), gone]).corners).toBe(0);
  });
  it('leave the coast of an island that lies on none of them to itself', () => {
    const island = { plate: 7, from: 2e7, to: 0, own: box(40, 0, 41, 1) };
    const within = { plate: 9, from: 9e7, to: 0, own: box(4, 4, 5, 5) };
    const { lines } = laid([piece(3, 9e7, box(0, 0, 10, 10))], [island, within]);
    expect(lines.filter((l) => l[6] === 7)).toHaveLength(4);
    expect(lines.filter((l) => l[6] === 9)).toHaveLength(0);
  });
});
