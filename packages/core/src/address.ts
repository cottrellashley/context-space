import type { LonLat } from '@hkp/finder';
import type { Goal, ViewGoal } from './state.ts';

/**
 * A place in the universe as a link, so that a page can lead there with an ordinary link and a reader can send one. It is
 * the name of an object or an asset, and then whatever else should be set:
 *
 * `#benjamin-franklin` goes to where he is seen best, `#benjamin-franklin?page` opens the page about him as well, and
 * `#earth?year=1066.8&across=3000000&at=0.5,50.9&lens=people` is exactly that view.
 *
 * `shown=both` puts the mind beside the universe, and `shown=mind` shows only that. `mind=physics,0.25,-0.4,0.1,1905` is the
 * view of the mind: what it is held on, how wide, where across and down, and when.
 */
export interface Address extends Goal {
  readonly id: string;
}

const short = (n: number, places: number): string => String(Number(n.toFixed(places)));
const years = (n: number): string => short(n, Math.abs(n) < 1e4 ? 4 : 0);
const wide = (n: number): string => String(Number(n.toPrecision(3)));

function writeMind({ object, across, at, year }: ViewGoal): string {
  const numbers = [across && wide(across), ...(at ? at.map((n) => short(n, 3)) : ['', '']), year ?? ''];
  return [object ?? '', ...numbers.map((n) => (typeof n === 'number' ? years(n) : (n ?? '')))].join();
}

export function write(a: Address): string {
  const { id, year, across, at, lens, page, track, mind, shown, object } = a;
  const q: string[] = [];
  const add = (key: string, value: string | null | undefined): void => {
    if (value) q.push(`${key}=${encodeURIComponent(value).replaceAll('%2C', ',').replaceAll('%3A', ':')}`);
  };
  // as exact as one can see from that far off
  const fine = Math.min(7, Math.max(2, Math.ceil(-Math.log10((across || 1e6) / 4e7))));
  if (object !== id) add('on', object);
  if (year !== undefined && year !== null) add('year', years(year));
  if (across) add('across', wide(across));
  if (at) add('at', at.map((n) => short(n, fine)).join());
  add('lens', lens);
  if (page === id) q.push('page');
  else add('page', page);
  add('with', track);
  add('shown', shown);
  if (mind) add('mind', writeMind(mind));
  return `#${encodeURIComponent(id)}${q.length ? `?${q.join('&')}` : ''}`;
}

const numberIn = (text: string | null | undefined): number | undefined =>
  text && Number.isFinite(Number(text)) ? Number(text) : undefined;
const pair = (a: number | undefined, b: number | undefined): LonLat | undefined =>
  a === undefined || b === undefined ? undefined : [a, b];

/** What is left out, or makes no sense, is not wished for. */
function view(object: string | null | undefined, across?: number, at?: LonLat, year?: number): ViewGoal {
  return {
    ...(object && { object }),
    ...(across !== undefined && across > 0 && { across }),
    ...(at && { at }),
    ...(year !== undefined && { year }),
  };
}

/** Reads a link, or gives nothing if it does not lead into the universe. What makes no sense in it is left out. */
export function read(link: string): Address | undefined {
  const text = link.slice(link.indexOf('#') + 1);
  if (!link.includes('#') || !text) return undefined;
  const [name, query] = text.split('?', 2) as [string, string?];
  const q = new URLSearchParams(query);
  let id: string;
  try {
    id = decodeURIComponent(name);
  } catch {
    return undefined;
  }
  const at = q.get('at')?.split(',').map(numberIn) ?? [];
  const own = view(
    q.get('on'),
    numberIn(q.get('across')),
    at.length === 2 ? pair(at[0], at[1]) : undefined,
    numberIn(q.get('year')),
  );
  const [object, across, right, down, year] = q.get('mind')?.split(',') ?? [];
  const mind = view(object, numberIn(across), pair(numberIn(right), numberIn(down)), numberIn(year));
  const shown = q.get('shown');
  // `page` without a name is the page about the thing itself
  const page = q.has('page') && (q.get('page') || id);
  const words = { lens: q.get('lens'), page, track: q.get('with') };
  return {
    id,
    ...own,
    ...(Object.fromEntries(Object.entries(words).filter(([, v]) => v)) as Goal),
    ...((shown === 'universe' || shown === 'mind' || shown === 'both') && { shown }),
    ...(Object.keys(mind).length && { mind }),
  };
}
