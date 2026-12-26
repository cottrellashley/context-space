import type { LonLat } from '@hkp/finder';
import type { Goal } from './state.ts';

/**
 * A place in the universe as a link, so that a page can lead there with an ordinary link and a reader can send one. It is
 * the name of an object or an asset, and then whatever else should be set:
 *
 * `#benjamin-franklin` goes to where he is seen best, `#benjamin-franklin?page` opens the page about him as well, and
 * `#earth?year=1066.8&across=3000000&at=0.5,50.9&lens=people` is exactly that view.
 */
export interface Address extends Goal {
  readonly id: string;
}

const short = (n: number, places: number): string => String(Number(n.toFixed(places)));

export function write({ id, year, across, at, lens, page, track, mind, object }: Address): string {
  const q: string[] = [];
  const add = (key: string, value: string | null | undefined): void => {
    if (value) q.push(`${key}=${encodeURIComponent(value).replaceAll('%2C', ',').replaceAll('%3A', ':')}`);
  };
  // as exact as one can see from that far off
  const fine = Math.min(7, Math.max(2, Math.ceil(-Math.log10((across || 1e6) / 4e7))));
  if (object !== id) add('on', object);
  if (year !== undefined && year !== null) add('year', short(year, Math.abs(year) < 1e4 ? 4 : 0));
  if (across) add('across', String(Number(across.toPrecision(3))));
  if (at) add('at', at.map((n) => short(n, fine)).join());
  add('lens', lens);
  if (page === id) q.push('page');
  else add('page', page);
  add('with', track);
  if (mind) add('mind', `${mind.idea},${mind.by}`);
  return `#${encodeURIComponent(id)}${q.length ? `?${q.join('&')}` : ''}`;
}

/** Reads a link, or gives nothing if it does not lead into the universe. What makes no sense in it is left out. */
export function read(link: string): Address | undefined {
  const text = link.slice(link.indexOf('#') + 1);
  if (!link.includes('#') || !text) return undefined;
  const [name, query] = text.split('?', 2) as [string, string?];
  const q = new URLSearchParams(query);
  const number = (key: string): number | undefined => {
    const n = q.has(key) ? Number(q.get(key)) : Number.NaN;
    return Number.isFinite(n) ? n : undefined;
  };
  const at = q.get('at')?.split(',').map(Number);
  const [year, across] = [number('year'), number('across')];
  const [idea, by] = q.get('mind')?.split(',') ?? [];
  let id: string;
  try {
    id = decodeURIComponent(name);
  } catch {
    return undefined;
  }
  // `page` without a name is the page about the thing itself
  const page = q.has('page') && (q.get('page') || id);
  const words = { object: q.get('on'), lens: q.get('lens'), page, track: q.get('with') };
  return {
    id,
    ...(year !== undefined && { year }),
    ...(across !== undefined && across > 0 && { across }),
    ...(at?.length === 2 && at.every(Number.isFinite) && { at: at as unknown as LonLat }),
    ...(Object.fromEntries(Object.entries(words).filter(([, v]) => v)) as Goal),
    ...(idea && by && { mind: { idea, by } }),
  };
}
