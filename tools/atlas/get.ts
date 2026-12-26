import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const kept = fileURLToPath(new URL('../../node_modules/.cache/atlas/', import.meta.url));

/** A file of somebody else's data. It is fetched once, and refused if it is not the one that was read when it was chosen. */
export function get(url: string, md5: string): string {
  const path = `${kept}${md5}`;
  let file: Buffer;
  try {
    file = readFileSync(path);
  } catch {
    // curl, because it goes through whatever a network asks for without being told
    file = execFileSync('curl', ['-sSfL', url], { maxBuffer: 2 ** 30 });
  }
  const is = createHash('md5').update(file).digest('hex');
  if (is !== md5) throw new Error(`${url} is not the file it was: ${is}`);
  mkdirSync(kept, { recursive: true });
  writeFileSync(path, file);
  return file.toString('utf8');
}
