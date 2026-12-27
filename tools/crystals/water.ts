/**
 * Writes packages/depths/src/data/water.json: fresh water, that of the sea, that of a salt lake and brine as a reader finds
 * them, after they have been left to themselves for a while. The molecules are first set out in rows, and then `Pool` lets them go.
 *
 *     node tools/crystals/water.ts packages/depths/src/data/water.json [picoseconds]
 */
import { writeFileSync } from 'node:fs';
import { Pool, type Start } from '../../packages/depths/src/forms/pool.ts';
import { roll } from '../../packages/depths/src/levels/chance.ts';

const BOX = [24.8, 24.8, 15.5] as const;
/**
 * How many molecules there are, and how many of each ion. In water that is as dense as it should be, 317 molecules fit into the
 * box. In brine one sodium and one chlorine together take the room of little more than one of them.
 */
const POOLS = {
  fresh: { waters: 317, salt: 0, rows: [8, 8, 5] },
  sea: { waters: 311, salt: 3, rows: [8, 8, 5] },
  // the Caspian Sea has one sodium for about 400 molecules
  lake: { waters: 315, salt: 1, rows: [8, 8, 5] },
  // Lake Urmia has one of each for about 11
  brine: { waters: 287, salt: 26, rows: [8, 8, 6] },
} as const;
const [out, time] = [process.argv[2]!, Number(process.argv[3] ?? 60)];

function begun({ waters, salt, rows: ROWS }: (typeof POOLS)[keyof typeof POOLS]): Start {
  const places: [number, number, number][] = [];
  for (let i = 0; i < ROWS[0]; i++)
    for (let j = 0; j < ROWS[1]; j++)
      for (let k = 0; k < ROWS[2]; k++)
        places.push([
          ((i + 0.5) / ROWS[0]) * BOX[0],
          ((j + 0.5) / ROWS[1]) * BOX[1],
          ((k + 0.5) / ROWS[2]) * BOX[2],
        ]);
  // the ions are taken from places far from one another
  const step = Math.floor(places.length / Math.max(1, salt * 2));
  const ions = Array.from({ length: salt * 2 }, (_, n) => (n * step + 17 * (n % 3)) % places.length);
  const free = places.filter((_, i) => !ions.includes(i)).slice(0, waters);
  const tell = (n: readonly number[]): number[] => n.map((x) => Math.round(x * 100));
  const at = (parity: number): number[] => ions.flatMap((i, n) => (n % 2 === parity ? tell(places[i]!) : []));
  return {
    box: BOX,
    water: free.flatMap((p, i) => [
      ...tell(p),
      ...[1, 2, 3, 4].map((k) => Math.round((roll(i, k, 9) - 0.5) * 200)),
    ]),
    sodium: at(0),
    chlorine: at(1),
  };
}
const round = (x: number): number => Math.round(x * 100);
/** Everything where it is now, in the form that a pool begins from. */
function now(pool: Pool): Start {
  const inside = (x: number, k: number): number => round(x - BOX[k]! * Math.floor(x / BOX[k]!));
  const water: number[] = [];
  for (let i = 0; i < pool.waters; i++)
    water.push(
      ...[0, 1, 2].map((k) => inside(pool.at[i * 3 + k]!, k)),
      ...[0, 1, 2, 3].map((k) => round(pool.spin[i * 4 + k]!)),
    );
  const ions = (kind: 'Na' | 'Cl'): number[] =>
    Array.from({ length: pool.bodies - pool.waters }, (_, n) => n)
      .filter((n) => pool.ion(n) === kind)
      .flatMap((n) => [0, 1, 2].map((k) => inside(pool.at[(pool.waters + n) * 3 + k]!, k)));
  return { box: BOX, water, sodium: ions('Na'), chlorine: ions('Cl') };
}
/** Where many stand in rows, some are too close and fling each other away. They are stopped until none does that any more. */
function calm(pool: Pool): Pool {
  let own = pool;
  for (let i = 2; own.waters < 300 && i < 2000; i++) {
    own.step();
    if (own.warmth() > 330) own = new Pool(now(own), i);
  }
  return own;
}
/** How often one oxygen is so far from another, against a gas. The first number is for 0 to 0.2 ångströms. */
function apart(pool: Pool, sum: number[]): void {
  const [A, B, C] = pool.box;
  const p = pool.points;
  for (let i = 0; i < pool.waters; i++)
    for (let j = 0; j < i; j++) {
      const d = [0, 1, 2].map((k) => p[i * 9 + k]! - p[j * 9 + k]!) as [number, number, number];
      const r = Math.hypot(
        d[0] - A * Math.round(d[0] / A),
        d[1] - B * Math.round(d[1] / B),
        d[2] - C * Math.round(d[2] / C),
      );
      const k = Math.floor(r / 0.2);
      sum[k] = (sum[k] ?? 0) + 2;
    }
}

const written: Record<string, Start> = {};
for (const [name, how] of Object.entries(POOLS)) {
  const pool = calm(new Pool(begun(how), 1));
  const began = performance.now();
  const steps = Math.round(time / 0.004);
  const sum: number[] = [];
  let [heat, looks] = [0, 0];
  for (let i = 0; i < steps; i++) {
    pool.step();
    if (i > steps / 2 && i % 50 === 0) {
      apart(pool, sum);
      heat += pool.warmth();
      looks++;
    }
  }
  const thick = pool.waters / (BOX[0] * BOX[1] * BOX[2]);
  const g = Array.from({ length: 35 }, (_, k) => {
    const shell = (4 / 3) * Math.PI * ((k + 1) ** 3 - k ** 3) * 0.008;
    return (sum[k] ?? 0) / looks / pool.waters / shell / thick;
  });
  let near = 0;
  for (let k = 0; k < 17; k++) near += (sum[k] ?? 0) / looks / pool.waters;
  console.log(
    name,
    `${((performance.now() - began) / steps).toFixed(3)} ms a step, ${(heat / looks).toFixed(0)} K,`,
    `${near.toFixed(1)} neighbours within 3.4,`,
    g
      .slice(11)
      .map((x) => x.toFixed(2))
      .join(' '),
  );
  written[name] = now(pool);
}
writeFileSync(out, `${JSON.stringify(written).replace(/\},("\w+")/g, '},\n$1')}\n`);
