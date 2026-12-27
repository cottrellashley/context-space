import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** What each part may import. Anything else would tie the content to the engine, and then neither could change. */
const MAY: readonly [folder: string, allowed: readonly RegExp[]][] = [
  ['packages/contract/src', [/^\.\.?\//]],
  ['packages/engine/src', [/^\.\.?\//, /^@hkp\/contract/]],
  ['packages/data/src', [/^\.\.?\//, /^@hkp\/contract/]],
  ['content', [/^\.\.?\//, /^@hkp\/contract/, /^vitest$/]],
];

const root = join(import.meta.dirname, '..');

const filesIn = (dir: string): string[] => {
  let names: string[] = [];
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  return names.flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? filesIn(p) : /\.tsx?$/.test(n) ? [p] : [];
  });
};

const importsOf = (text: string): string[] =>
  [...text.matchAll(/(?<!['"\w])(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]!);

/** A package may reach its own files beside `src`, such as its shaders. */
const homeOf = (folder: string): string => folder.replace(/\/src$/, '');

describe('the line between the engine and the content', () => {
  for (const [folder, allowed] of MAY) {
    it(`${folder} imports only what it may`, () => {
      const wrong = filesIn(join(root, folder)).flatMap((file) =>
        importsOf(readFileSync(file, 'utf8'))
          .filter((name) => !allowed.some((r) => r.test(name)))
          .map((name) => `${relative(root, file)} imports ${name}`),
      );
      expect(wrong).toEqual([]);
    });

    it(`${folder} does not climb out of its own folder`, () => {
      const wrong = filesIn(join(root, folder)).flatMap((file) =>
        importsOf(readFileSync(file, 'utf8'))
          .filter((name) => name.startsWith('.'))
          .filter((name) => relative(join(root, homeOf(folder)), join(file, '..', name)).startsWith('..'))
          .map((name) => `${relative(root, file)} imports ${name}`),
      );
      expect(wrong).toEqual([]);
    });
  }
});
