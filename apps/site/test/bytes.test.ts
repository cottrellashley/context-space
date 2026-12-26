import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inSite } from '../build/source.ts';

/**
 * The site as it was served before there was a build, when these files lay finished in `public/`: the SHA-256 of each. Whoever
 * changes one of them on purpose takes it off the list. When the list is empty this test goes, and `build/as-it-was.*` too.
 */
const SERVED = {
  'index.html': 'de1c17876b17bfc82f084259dbc5875123a94103563aded81f1b45247c4eca5e',
  'app.js': '787553c95cd33aa37bc63d9086c4e790eaad456542a21c315f235ac5b8f7fe22',
  'app.css': 'a03f83b5d9bfe3cf33d0baad4d15967bcfd2683213508d3badf6446b0a6ee364',
  'fonts.css': 'd98660251f9449e8e0be2ff4f7c9678c9e1f59a6d833c71d7563a25d86a68c91',
  'sims.js': '863f13d06a0d67a20758f725c0ebcd995d04c70df8c238421ecf25ff47639e71',
  'lessons.html': 'd8916db3ab34e587f5bf394bf3ccb93d2efe906a8195d270b6493a06ac074120',
  'data.json': '52b9bab1460779bd29e5ebaf602b51476c989f3aa7553a2cdb03535b5294d360',
  'plates.html': 'b476f306e74f14d7e6d5c3906354540e3f2fa245a0e78f713ca2f4906168dfae',
  'studies.html': '5324e3b7203e007566f9b6a49c560cdef5dc4dc96c1b2a3783748e7c6b44ba0c',
  'katex.min.js': 'a29d2961d3146de5949d78ac7c1a9d93ae54955bad22a6db4fbe836e88e8bf48',
  'auto-render.min.js': 'e5372d199bcdae8b4de71d0f7ceba72a4ba12774a27c60a6f1f77d03b3228ee4',
  'licenses.txt': '215c2fd162e837e4583982a4d4d58aeda59be02c1906c16ca72221effedde99c',
};

describe('the build', () => {
  const folder = mkdtempSync(join(tmpdir(), 'site-'));
  beforeAll(() =>
    build({ root: inSite('.'), logLevel: 'error', build: { outDir: folder, emptyOutDir: true } }),
  );
  afterAll(() => rmSync(folder, { recursive: true }));

  it.each(Object.entries(SERVED))('makes %s as it was served, to the byte', (name, hash) => {
    const made = readFileSync(join(folder, name));
    expect(createHash('sha256').update(made).digest('hex')).toBe(hash);
  });
});
