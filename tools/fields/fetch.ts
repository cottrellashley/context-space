import { createHash } from 'node:crypto';
import {
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
  statSync,
} from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { Net } from './recipe.ts';

async function hashOf(file: string): Promise<string> {
  const h = createHash('sha256');
  for await (const part of createReadStream(file)) h.update(part);
  return h.digest('hex');
}

/**
 * The file with the numbers. One that is not here is fetched. It can be many gigabytes, so it is never held in memory as a
 * whole, and if the line breaks, it goes on from where it was.
 */
export async function fileOf(
  net: Net,
  path: string,
  cache: string,
  { tries = 6, wait = 2000 } = {},
): Promise<{ readonly file: string; readonly sha256: string }> {
  if (net.file) {
    const file = join(path, net.file);
    if (net.made && !existsSync(file))
      throw new Error(`${file} is not there. It is made by ${net.made}, so run that first.`);
    const sha256 = await hashOf(file);
    if (net.sha256 && net.sha256 !== sha256)
      throw new Error(`${net.file} is not the file that the recipe means`);
    return { file, sha256 };
  }
  const [url, sha256] = [net.fetch!, net.sha256!];
  const file = join(cache, sha256);
  if (existsSync(file)) return { file, sha256 };
  mkdirSync(cache, { recursive: true });
  const part = `${file}.part`;
  for (let i = 1; ; i++) {
    try {
      const have = existsSync(part) ? statSync(part).size : 0;
      const got = await fetch(url, have ? { headers: { Range: `bytes=${have}-` } } : {});
      // 416 says that there is nothing after what is here already
      if (got.status !== 416) {
        if (!got.ok || !got.body) throw new Error(`${url}: the server says ${got.status}`);
        const on = got.status === 206 ? 'a' : 'w';
        await pipeline(Readable.fromWeb(got.body as never), createWriteStream(part, { flags: on }));
      }
      break;
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise((ok) => setTimeout(ok, wait * i));
    }
  }
  if ((await hashOf(part)) !== sha256) {
    rmSync(part);
    throw new Error(`${url} is not the file that the recipe means`);
  }
  renameSync(part, file);
  return { file, sha256 };
}
