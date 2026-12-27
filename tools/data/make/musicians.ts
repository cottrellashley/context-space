import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bytesOf, csv, hashOf } from '../rows.ts';
import { HERE } from '../write.ts';

/**
 * Takes the people who were born before 1910 out of the table of all musicians. The whole table names many who are
 * alive. Our copy of it is there for anyone to take, so it has only those that the set shows.
 *
 *     node tools/data/make/musicians.ts
 *
 * The rows are left as they are. The new file is put where fetched files are kept, and its hash goes in the recipe.
 */
const WHOLE = {
  fetch: 'https://zenodo.org/api/records/24136658/files/music-birthplaces_data_and_code.zip/content',
  sha256: 'e41e022ed7779322cad672955909ba2734c3cc20fcbfb845e510a7a4e36bc361',
  inside: 'music-birthplaces/data/musicians.csv.gz',
};
const cache = join(HERE.cache, 'files');
const { bytes } = await bytesOf(WHOLE, '', { cache });
const text = new TextDecoder().decode(bytes);
const lines = text.split(/\r?\n/);

let born = -1;
const kept: string[] = [];
for (const { line, cells } of csv(text)) {
  if (born < 0) born = cells.indexOf('birth_year');
  else if (!(Number(cells[born]) > 0 && Number(cells[born]) < 1910)) continue;
  kept.push(lines[line - 1]!);
}
const out = new TextEncoder().encode(`${kept.join('\n')}\n`);
mkdirSync(cache, { recursive: true });
writeFileSync(join(cache, hashOf(out)), out);
process.stdout.write(`${kept.length - 1} people, ${out.length} bytes, ${hashOf(out)}\n`);
