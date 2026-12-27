import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Globe } from '@hkp/contract';

/** The Earth as maps measure it (WGS 84), for as long as nobody has given it a file of its own. */
const EARTH: Globe = { radii: [6378137, 6356752.314245] };

/** The frames that places can be told in, by name. */
export function readFrames(folder: string): ReadonlyMap<string, Globe> {
  const out = new Map<string, Globe>([['earth', EARTH]]);
  if (!existsSync(folder)) return out;
  for (const file of readdirSync(folder)) {
    if (!file.endsWith('.json')) continue;
    const frame = JSON.parse(readFileSync(join(folder, file), 'utf8')) as Globe & { id?: string };
    out.set(frame.id ?? file.slice(0, -5), frame);
  }
  return out;
}
