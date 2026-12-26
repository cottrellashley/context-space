/**
 * The way about the pages: every subject there is, what each is made of and what it leans on. It is taken from the site's
 * own list of plates. Nothing here moves the universe.
 */
import { el } from './el.ts';
import { got, once, plateOf, type Shown, site } from './site.ts';
import { type Asks, link } from './text.ts';
import { pages } from './written.ts';

type Pair = readonly [string, string];
export interface Subject {
  readonly id: string;
  readonly name: string;
  readonly mods: readonly Pair[];
  readonly needs: Readonly<Record<string, string>>;
  readonly deeper: Readonly<Record<string, string>>;
  readonly world: 'matter' | 'maths' | 'mind';
  readonly maps: readonly string[];
  readonly books?: string;
}
export interface Area {
  readonly name: string;
  readonly cut: string;
  readonly world: string;
  readonly plates: readonly Subject[];
}
interface Listed {
  readonly fields: readonly Area[];
  readonly shelf: Readonly<Record<string, readonly Pair[]>>;
  /** Its title, who wrote it, where, what it is and its address. */
  readonly src: Readonly<Record<string, readonly string[]>>;
}
/** Something that a search has found. */
export interface Found {
  readonly name: string;
  /** What it is, in a word or two. */
  readonly gloss: string;
  readonly open: string;
}

export const listed = once(async (): Promise<Listed> => {
  const all = new DOMParser().parseFromString(await (await got('/plates.html')).text(), 'text/html');
  return JSON.parse(all.getElementById('p-data')!.textContent!) as Listed;
});
export const slug = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
/** A subject with a written page is that page. The rest are made from the list. */
export const subjectAt = (s: Subject): string => (pages.has(slug(s.name)) ? slug(s.name) : `subject:${s.id}`);
const mapsOf = (s: Subject): string[] => [...new Set(s.maps.map((m) => m.split('--')[0]!))];
const every = (all: Listed): Subject[] => all.fields.flatMap((f) => f.plates);
const areaOf = (all: Listed, s: Subject): Area => all.fields.find((f) => f.plates.includes(s))!;

/** Where the reader is among the pages, each step a way back up. */
export async function trail(id: string, asks: Asks): Promise<Shown | undefined> {
  const steps: { name: string; open: string }[] = [];
  const all = await listed();
  const up = (s: Subject, itself: boolean): void => {
    const area = areaOf(all, s);
    steps.push({ name: area.name, open: `contents:${slug(area.name)}` });
    if (!itself) steps.push({ name: s.name, open: subjectAt(s) });
  };
  const own = every(all).find((s) => subjectAt(s) === id);
  if (own) up(own, true);
  else if (/^(lesson|plate):/.test(id)) {
    const { data } = await site();
    const what = id.slice(id.indexOf(':') + 1);
    const map = id.startsWith('plate:') ? data.plates.find((p) => p.id === what) : plateOf(data, what);
    const on = every(all).find((s) => map && mapsOf(s).includes(map.id));
    if (on) up(on, false);
    if (map && id.startsWith('lesson:')) steps.push({ name: map.name, open: `plate:${map.id}` });
  }
  if (!steps.length) return undefined;
  const nav = el('nav', 'side-trail');
  nav.setAttribute('aria-label', 'Where this page is');
  steps.forEach((s, i) => {
    if (i) nav.append(el('span', '', ' / '));
    nav.append(link(s.name, 'plain', () => asks.open(s.open)));
  });
  return { el: nav };
}

const row = (s: Subject, asks: Asks, why = ''): HTMLElement => {
  const b = link(s.name, 'entry', () => asks.open(subjectAt(s)));
  b.dataset.w = s.world;
  if (mapsOf(s).length || pages.has(slug(s.name))) {
    b.classList.add('side-have');
    b.setAttribute('aria-label', `${s.name}. It can be read here.`);
  }
  if (why) b.append(el('i', '', why));
  return el('li', '', b);
};

/** What a reader types is looked for in names first, and then in what a subject is made of. */
export function search(
  text: string,
  all: Listed,
  data: { nodes: readonly { id: string; title: string }[] },
  others: readonly Found[] = [],
  /** What the world has found, by names or by what a thing is. */
  things: readonly Found[] = [],
): Found[] {
  const want = text.trim().toLowerCase();
  if (want.length < 2) return [];
  const NOT = 9;
  /** The name itself, or a word of it, or the start of a word, or some letters inside one. */
  const at = (name: string): number => {
    const words = name.toLowerCase().replace(/^the /, '');
    if (words === want) return 0;
    const ranks = words.split(/[^\p{L}\p{N}]+/u).map((_, k, a) => a.slice(k).join(' '));
    if (ranks.some((w) => `${w} `.startsWith(`${want} `))) return 1;
    if (ranks.some((w) => w.startsWith(want))) return 2;
    return words.includes(want) ? 3 : NOT;
  };
  const out = new Map<string, { found: Found; rank: number }>();
  const put = (rank: number, found: Found): void => {
    const now = out.get(found.open);
    if (rank < NOT && (!now || rank < now.rank)) out.set(found.open, { rank, found });
  };
  for (const s of every(all)) {
    const open = subjectAt(s);
    const gloss = areaOf(all, s).name;
    put(at(s.name), { name: s.name, gloss, open });
    for (const [name, what] of s.mods)
      if (Math.min(at(name), at(what)) < 3) put(4, { name: s.name, gloss: `${name}: ${what}`, open });
  }
  for (const n of data.nodes) put(at(n.title), { name: n.title, gloss: 'a lesson', open: `lesson:${n.id}` });
  for (const o of others) put(at(o.name), o);
  for (const t of things) put(Math.min(at(t.name), 5), t);
  return [...out.values()].sort((a, b) => a.rank - b.rank).map((o) => o.found);
}

/** What was typed and unfolded, so that it is still so when the reader comes back. */
const kept = { text: '', open: new Set<string>() };

export async function contents(
  at: string | undefined,
  asks: Asks,
  find?: (words: string) => readonly Found[],
): Promise<Shown & { readonly name: string }> {
  const [all, { data }, wrote] = await Promise.all([
    listed(),
    site(),
    Promise.all([...pages.values()].map((p) => p().catch(() => undefined))),
  ]);
  const others = wrote.flatMap((p) => (p ? [{ name: p.name, gloss: p.gloss ?? 'a page', open: p.id }] : []));
  if (at) kept.open = new Set([at]);
  const box = el('input', 'side-find');
  box.type = 'search';
  box.placeholder = 'Find by name';
  box.setAttribute('aria-label', box.placeholder);
  box.value = kept.text;
  const found = el('ul', 'side-rows');
  found.setAttribute('aria-live', 'polite');
  const areas = el(
    'div',
    'side-areas',
    el('p', 'side-key-line', el('span', 'side-dot'), 'can be read here already'),
  );
  for (const area of all.fields) {
    const id = slug(area.name);
    const fold = el(
      'details',
      '',
      el('summary', '', area.name, el('i', '', `, ${area.cut}`)),
      el('ul', 'side-rows', ...area.plates.map((s) => row(s, asks))),
    );
    fold.dataset.w = area.world;
    fold.dataset.id = id;
    fold.open = kept.open.has(id);
    fold.addEventListener('toggle', () => (fold.open ? kept.open.add(id) : kept.open.delete(id)));
    areas.append(fold);
  }
  const look = (): void => {
    kept.text = box.value;
    const asked = kept.text.trim().length > 1;
    areas.hidden = asked;
    const list = asked ? search(kept.text, all, data, others, find?.(kept.text)).slice(0, 30) : [];
    found.replaceChildren(
      ...list.map((f) => {
        const b = link(f.name, 'entry', () => asks.open(f.open));
        b.append(el('i', '', f.gloss));
        return el('li', '', b);
      }),
    );
    if (asked && !list.length) found.append(el('li', 'side-none', 'Nothing here has that name.'));
  };
  box.addEventListener('input', look);
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') found.querySelector('button')?.click();
  });
  look();
  const root = el('div', 'side-contents', el('h1', '', 'Contents'), box, found, areas);
  if (at)
    requestAnimationFrame(() =>
      areas.querySelector(`[data-id="${CSS.escape(at)}"]`)?.scrollIntoView({ block: 'start' }),
    );
  return { name: 'Contents', el: root };
}

/** What is known of a subject: its parts, its lessons, what it leans on, and what to study it from. */
async function about(s: Subject, asks: Asks, sources: boolean): Promise<Node[]> {
  const [all, { data }] = await Promise.all([listed(), site()]);
  const out: Node[] = [el('h2', '', 'What is in it')];
  out.push(
    el('ul', 'side-list', ...s.mods.map(([name, what]) => el('li', '', el('em', '', name), `: ${what}.`))),
  );
  const maps = mapsOf(s).flatMap((id) => data.plates.find((p) => p.id === id) ?? []);
  if (maps.length) {
    out.push(el('h2', '', 'Lessons'));
    for (const map of maps)
      out.push(
        el(
          'p',
          '',
          map.nodes ? link(map.name, 'page', () => asks.open(`plate:${map.id}`)) : el('em', '', map.name),
          map.nodes ? `. ${map.blurb}` : '. This map is not drawn yet.',
        ),
      );
  }
  const near = (title: string, to: readonly (readonly [string, string])[]): void => {
    const rows = to.flatMap(([id, why]) => {
      const other = every(all).find((o) => o.id === id);
      return other ? [row(other, asks, why)] : [];
    });
    if (rows.length) out.push(el('h2', '', title), el('ul', 'side-rows', ...rows));
  };
  near('What you need first', Object.entries(s.needs));
  near('What takes you deeper', Object.entries(s.deeper));
  near(
    'What needs this first',
    every(all).flatMap((o) => (s.id in o.needs ? [[o.id, o.needs[s.id]!] as const] : [])),
  );
  const shelf = sources ? (all.shelf[s.id] ?? []) : [];
  if (shelf.length) {
    const list = el('ul', '');
    for (const [key, where] of shelf) {
      const [title, who, place, kind, url] = all.src[key] ?? [];
      if (!title || !url) continue;
      const a = el('a', '', title);
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener';
      list.append(el('li', '', a, `, ${[who, where, place, kind].filter(Boolean).join(', ')}`));
    }
    out.push(el('footer', 'side-foot', el('h2', '', 'Where to study it'), list));
  }
  return out;
}
export async function subject(id: string, asks: Asks): Promise<(Shown & { name: string }) | undefined> {
  const all = await listed();
  const s = every(all).find((o) => o.id === id);
  if (!s) return undefined;
  const root = el('div', '', el('h1', '', s.name), ...(await about(s, asks, true)));
  return { name: s.name, el: root };
}
/** The same, for the foot of a page that somebody has written about a subject. */
export async function more(page: string, asks: Asks): Promise<Shown | undefined> {
  const s = every(await listed()).find((o) => slug(o.name) === page);
  return s && { el: el('div', '', ...(await about(s, asks, false))) };
}
