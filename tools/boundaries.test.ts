import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** What each part may import. An arrow that is not here is one that points the wrong way. */
const MAY: Record<string, readonly string[]> = {
  'packages/records/src': [],
  'packages/chosen/src': [],
  'packages/finder/src': [],
  'packages/grow/src': [],
  'packages/nature/src': [],
  // an agent acts on whatever offers it a stage, and knows neither the engine nor the records
  'packages/guide/src': [],
  'packages/core/src': ['@hkp/finder', '@hkp/records', '@hkp/chosen'],
  'packages/engine/src': [],
  'packages/eye/src': [],
  'packages/assets/src': ['@hkp/engine', '@hkp/solid'],
  'packages/solid/src': [],
  'packages/depths/src': ['@hkp/engine', '@hkp/solid'],
  'packages/pages/src': ['@hkp/engine', '@hkp/solid', '@hkp/minimap', '@hkp/view', '@hkp/view/style.css'],
  'packages/minimap/src': ['@hkp/engine', '@hkp/solid', '@hkp/assets/solid', '@hkp/look/tokens.json'],
  'packages/view/src': [
    '@hkp/solid',
    '@hkp/minimap',
    '@hkp/chosen',
    '@hkp/assets/solid',
    '@hkp/assets/plates',
    '@hkp/look/faces.css',
  ],
  'packages/field/src': ['@hkp/engine'],
  'packages/knowledge/src': [],
  'packages/border/src': ['@hkp/engine', '@hkp/eye', '@hkp/look/tokens.json'],
};
/** The half of the engine that has to run where there is no page. */
const PAGELESS = ['math', 'time', 'space', 'asset', 'world', 'geo'];
const PAGE = /\b(document|window|navigator|localStorage|location|requestAnimationFrame|matchMedia)\b\s*[.(]/;

function files(folder: string): string[] {
  let names: string[];
  try {
    names = readdirSync(folder);
  } catch {
    return [];
  }
  return names.flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) return files(path);
    return path.endsWith('.ts') ? [path] : [];
  });
}

const imports = (path: string): string[] =>
  [
    ...readFileSync(path, 'utf8').matchAll(
      /(?<!['"\w])(?:from|import)\s*\(?\s*(?:\/\*.*?\*\/\s*)?['"]([^'"]+)['"]/g,
    ),
  ].map((m) => m[1]!);
const code = (path: string): string => readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');

describe('the parts of the repository', () => {
  it.each(Object.entries(MAY))('%s imports only what it may know of', (part, may) => {
    const wrong = files(join(root, part)).flatMap((path) =>
      imports(path)
        .filter((from) => {
          if (from.startsWith('.')) return !resolve(dirname(path), from).startsWith(join(root, part) + sep);
          // what the tests of the engine draw with stays in its testing folder
          if (path.includes(`${sep}testing${sep}`) || path.endsWith('.test.ts')) return false;
          return !may.includes(from) && !from.startsWith('node:');
        })
        .map((from) => `${relative(root, path)} imports ${from}`),
    );
    expect(wrong).toEqual([]);
  });

  it('keeps one asset out of the folder of another', () => {
    const shelf = join(root, 'packages/assets/src');
    const wrong = files(shelf).flatMap((path) => {
      const [own, inside] = relative(shelf, path).split(sep);
      if (!inside || !own) return [];
      return imports(path)
        .filter((from) => from.startsWith('.'))
        .filter((from) => {
          const [other] = relative(shelf, resolve(dirname(path), from)).split(sep);
          return other !== own && other !== '_shared';
        })
        .map((from) => `${relative(root, path)} imports ${from}`);
    });
    expect(wrong).toEqual([]);
  });

  it('lets no asset know which page it is on', () => {
    const wrong = files(join(root, 'packages/assets/src')).filter((path) => PAGE.test(code(path)));
    expect(wrong.map((path) => relative(root, path))).toEqual([]);
  });

  it('keeps the page out of the half of the engine that runs without one', () => {
    const wrong = PAGELESS.flatMap((name) => files(join(root, 'packages/engine/src', name))).filter((path) =>
      PAGE.test(code(path)),
    );
    expect(wrong.map((path) => relative(root, path))).toEqual([]);
  });
});
