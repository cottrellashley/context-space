/** Where everything is that the site is made of, and how it is read. */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const inSite = (path: string): string => fileURLToPath(new URL(`../${path}`, import.meta.url));

export const CONTENT = inSite('../../content');
export const LOOK = inSite('../../packages/look');
export const KATEX = inSite('vendor/katex');
const LEGACY = inSite('src/legacy');

export const text = (path: string): string => readFileSync(path, 'utf8');
export const json = <T>(path: string): T => JSON.parse(text(path));

/** A file of the older site. */
export const older = (path: string): string => text(`${LEGACY}/${path}`);

/** All the files in a folder of the older site, in the order of their names. */
export const allOlder = (folder: string): string[] =>
  readdirSync(`${LEGACY}/${folder}`)
    .sort()
    .map((name) => older(`${folder}/${name}`));

/** Where a line is only a mark, such as the one with `front/things.js` in it, that file goes. */
export const withMarks = (script: string): string =>
  script.replace(/^\/\*@(\S+)\*\/\n/gm, (_, path: string) => older(path));
