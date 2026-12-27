/** Makes the page of the look and puts it beside its data in `public/look`: `npm run look:page`. */
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'apps/look/dist');
const to = join(root, 'public/look');
execFileSync('npx', ['vite', 'build', '--config', 'apps/look/vite.config.ts', '--logLevel', 'error'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, CAPE: join(root, 'no-data-to-copy'), OUT: dist },
});
rmSync(join(to, 'assets'), { recursive: true, force: true });
cpSync(dist, to, { recursive: true });
