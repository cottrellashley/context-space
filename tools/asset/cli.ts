/** Checks assets against docs/standard.md: `npm run asset` for all of them, `npm run asset <id>` for one. */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { check } from './check.ts';

const root = join(import.meta.dirname, '../../content/assets');
const asked = process.argv.slice(2);
const all = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory());
let wrong = 0;
for (const id of asked.length ? asked : all.map((d) => d.name)) {
  const found = await check(join(root, id));
  wrong += found.length;
  console.log(found.length ? `${id} is not there yet.` : `${id} meets the standard.`);
  for (const w of found) console.log(`  ${w.says} (Rule ${w.rule})`);
}
process.exitCode = wrong ? 1 : 0;
