/**
 * Checks assets before they are added: `npm run assets:check -- new.json`. The file holds `{ "entries": [], "sources": {} }`.
 * Without a file, it checks all that is here.
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import type { Batch } from '../../packages/records/src/index.ts';

const file = process.argv[2];
const vite = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true } });
const { check, shelf } = (await vite.ssrLoadModule(
  '/packages/records/src/index.ts',
)) as typeof import('../../packages/records/src/index.ts');
const all = shelf();
const batch = file ? (JSON.parse(readFileSync(file, 'utf8')) as Batch) : { entries: all.entries };
// what is checked is not to be found to be its own double
const own = new Set(!file || file.includes('data/added/') ? batch.entries.map((e) => e.id) : []);
const found = check(batch, { ...all, entries: all.entries.filter((e) => !own.has(e.id)) });
for (const f of found) console.log(`${f.is === 'no' ? 'No ' : 'Ask'}  ${f.id}  ${f.say}`);
const no = found.filter((f) => f.is === 'no').length;
console.log(
  no ? `${no} to put right.` : 'Nothing is wrong with the form. Whether it is true is for a reader to check.',
);
await vite.close();
process.exitCode = no ? 1 : 0;
