import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Vec3 } from '@hkp/contract';
import { buildField } from './build.ts';
import { Before } from './disk.ts';
import { madeUp, madeUpFolder } from './made-up.ts';
import { readFieldFolders } from './recipe.ts';

/**
 * How long it takes to build a large map, how much memory it needs, and how large it gets. The map is made up, with a ground
 * as rough as the Moon's: `node tools/fields/measure.ts 16384`.
 */
const width = Number(process.argv[2] ?? 8192);
const root = mkdtempSync(join(tmpdir(), 'measure-'));
const say = (text: string): void => void process.stdout.write(`${text}\n`);
let at = performance.now();
const lap = (): string => {
  const s = (performance.now() - at) / 1000;
  at = performance.now();
  return `${s.toFixed(0)} s`;
};
// small bumps that never repeat, so that nothing packs better than real ground would
const rough = ([x, y, z]: Vec3): number => {
  const v = Math.sin(x * 12_989.8 + y * 78_233.1 + z * 37_719.3) * 43_758.5;
  return (v - Math.floor(v)) * 12;
};
madeUpFolder(root, 'globe', { width, height: width / 2, of: (up) => madeUp(up) + rough(up) });
const size = statSync(join(root, 'globe/numbers.raw')).size;
say(`A made-up map of ${width} by ${width / 2} numbers, ${(size / 1e6).toFixed(0)} MB  (${lap()})`);
let most = 0;
const watch = setInterval(() => {
  most = Math.max(most, process.memoryUsage.rss());
}, 200);
const out = join(root, 'out');
const [folder] = readFieldFolders(root);
const [done] = await buildField(folder!, [], { frames: 'content/frames', out, cache: join(root, 'cache') });
const { layer } = done!;
clearInterval(watch);
const time = lap();
say(`${layer.tiles} tiles down to level ${layer.finest}, ${(layer.bytes / 1e6).toFixed(0)} MB  (${time})`);
say(`At most ${(most / 1e9).toFixed(2)} GB of memory, with all workers`);
const files = Before.files(out, 'globe');
say(`${files.size} files. A tile has ${(layer.bytes / layer.tiles / 1e3).toFixed(0)} kB.`);
rmSync(root, { recursive: true });
