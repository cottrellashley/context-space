import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { contentsOf, cut, type Mark, sheetOf, tableOf } from '../../packages/finder/src/index.ts';
import * as battles from './battles.ts';
import * as cities from './cities.ts';
import { writeTowns } from './towns.ts';

/** Turns data from outside into atlases. To add some, write a file that gives its marks and says where they come from. */
const recipes: Record<string, { about: Parameters<typeof contentsOf>[2]; marks(): Mark[] }> = {
  battles,
  cities,
};
const out = fileURLToPath(new URL('../../public/atlas/', import.meta.url));

for (const [id, { about, marks }] of Object.entries(recipes)) {
  const table = tableOf(marks());
  const sheets = cut(table);
  const folder = `${out}${id}/`;
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  let [plain, packed] = [0, 0];
  const write = (name: string, what: object): number => {
    const text = JSON.stringify(what);
    writeFileSync(`${folder}${name}.json`, text);
    const small = gzipSync(text).length;
    plain += text.length;
    packed += small;
    return small;
  };
  const first = write('contents', contentsOf(table, sheets, about));
  sheets.forEach((s, i) => {
    write(String(i), sheetOf(table, s.own));
  });
  const kb = (n: number): string => `${Math.round(n / 1024)} KB`;
  console.log(
    `${id}: ${table.count} marks on ${sheets.length} sheets, ${kb(plain)}, ${kb(packed)} packed, contents ${kb(first)}`,
  );
}
console.log(writeTowns());
