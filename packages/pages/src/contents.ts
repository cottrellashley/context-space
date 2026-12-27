/**
 * The way about the pages: the front page, a page for each field, every subject there is, what each is made of and what it
 * leans on. It is taken from the site's own list of plates. Nothing here moves the universe.
 */
import { chaptersOf, hasRead, lastRead, lessonsOf } from './course.ts';
import { el } from './el.ts';
import { type Data, got, lists, once, type Plate, plateOf, type Shown, sketch } from './site.ts';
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

/** A step of the way to a page. One that opens nothing is only a name. */
export interface Step {
  readonly name: string;
  readonly open?: string;
}
export interface Way {
  /** From the front page down to this one, without either of them. */
  readonly steps: readonly Step[];
  /** What is around this page, for the side of a wide one. */
  readonly rail?: HTMLElement;
}
const railOf = (words: string, ...inside: Node[]): HTMLElement => {
  const nav = el('nav', 'side-rail', ...inside);
  nav.setAttribute('aria-label', words);
  return nav;
};
const railLink = (name: string, open: string, here: boolean, asks: Asks): HTMLElement => {
  const b = link(name, 'entry', () => asks.open(open));
  if (here) b.setAttribute('aria-current', 'page');
  return el('li', '', b);
};
/** The lessons of a map in their order. */
function lessonsRail(data: Data, plate: Plate, here: string, asks: Asks): HTMLElement {
  const inside = chaptersOf(data, plate.id).flatMap((c) => [
    el('h3', '', c.name),
    el(
      'ul',
      '',
      ...c.ideas.map((i) => {
        if (i.planned) return el('li', 'side-planned', i.title);
        const li = railLink(i.title, `lesson:${i.id}`, `lesson:${i.id}` === here, asks);
        li.classList.toggle('side-was-read', hasRead(i.id));
        return li;
      }),
    ),
  ]);
  return railOf('The lessons of this map', ...inside);
}
/** Every field, with the subjects of the one that the reader is in. */
function fieldsRail(all: Listed, area: Area, here: string, asks: Asks): HTMLElement {
  const fields = all.fields.map((f) => {
    const open = `contents:${slug(f.name)}`;
    const li = railLink(f.name, open, open === here, asks);
    if (f === area)
      li.append(
        el('ul', '', ...f.plates.map((s) => railLink(s.name, subjectAt(s), subjectAt(s) === here, asks))),
      );
    return li;
  });
  return railOf('Every field', el('ul', 'side-fields', ...fields));
}

/** Where a page is among the others. A page that is in no subject is about a thing in the universe. */
export async function way(id: string, asks: Asks): Promise<Way> {
  if (id === 'contents') return { steps: [] };
  const all = await listed();
  const area = all.fields.find((f) => id === `contents:${slug(f.name)}`);
  if (area) return { steps: [], rail: fieldsRail(all, area, id, asks) };
  const up = (s: Subject): Step => {
    const { name } = areaOf(all, s);
    return { name, open: `contents:${slug(name)}` };
  };
  const own = every(all).find((s) => subjectAt(s) === id);
  if (own) return { steps: [up(own)], rail: fieldsRail(all, areaOf(all, own), id, asks) };
  if (!/^(lesson|plate):/.test(id)) return { steps: [{ name: 'In the universe' }] };
  const data = await lists();
  const what = id.slice(id.indexOf(':') + 1);
  const map = id.startsWith('plate:') ? data.plates.find((p) => p.id === what) : plateOf(data, what);
  if (!map) return { steps: [] };
  const on = every(all).find((s) => mapsOf(s).includes(map.id));
  return {
    steps: [
      ...(on ? [up(on), { name: on.name, open: subjectAt(on) }] : []),
      ...(id.startsWith('lesson:') ? [{ name: map.name, open: `plate:${map.id}` }] : []),
    ],
    rail: lessonsRail(data, map, id, asks),
  };
}

const row = (s: Subject, asks: Asks, why = ''): HTMLElement => {
  const b = link(s.name, 'entry', () => asks.open(subjectAt(s)));
  b.classList.toggle('side-have', mapsOf(s).length > 0);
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

/** What a reader types in the head of the page finds. */
export async function find(
  text: string,
  asks: Asks,
  world?: (words: string) => readonly Found[],
): Promise<HTMLElement> {
  const [all, data, wrote] = await Promise.all([
    listed(),
    lists(),
    Promise.all([...pages.values()].map((p) => p().catch(() => undefined))),
  ]);
  const others = wrote.flatMap((p) => (p ? [{ name: p.name, gloss: p.gloss ?? 'a page', open: p.id }] : []));
  const nodes = data.nodes.filter((n) => !n.planned);
  const list = search(text, all, { nodes }, others, world?.(text)).slice(0, 30);
  const found = list.map((f) => {
    const b = link(f.name, 'entry', () => asks.open(f.open));
    b.append(el('i', '', f.gloss));
    return el('li', '', b);
  });
  return list.length
    ? el('ul', 'side-rows', ...found)
    : el('p', 'side-none', 'Nothing here has that name. Try a shorter word.');
}

/** The maps that have lessons to read, each with its drawing. */
function maps(data: Data, which: readonly Plate[], asks: Asks, brief = false): HTMLElement {
  const out = el('ul', brief ? 'side-maps side-brief' : 'side-maps');
  for (const map of which) {
    const all = lessonsOf(data, map.id);
    const read = all.filter((i) => hasRead(i.id)).length;
    const b = link('', 'map', () => asks.open(`plate:${map.id}`));
    b.append(
      sketch(map),
      el(
        'span',
        '',
        el('span', 'side-map-name', map.name),
        el('i', '', `${all.length} lessons${read ? `, ${read} read` : ''}`),
        ...(brief ? [] : [el('span', 'side-map-say', map.blurb)]),
      ),
    );
    out.append(el('li', '', b));
  }
  return out;
}
const drawn = (data: Data): Plate[] => data.plates.filter((p) => p.nodes && lessonsOf(data, p.id).length);

/** The front page: what the reader is with now, where they stopped, the lessons, and every subject at a glance. */
export async function front(asks: Asks, here?: Found): Promise<Shown & { readonly name: string }> {
  const [all, data] = await Promise.all([listed(), lists()]);
  const root = el('div', 'side-front', el('h1', '', 'The library'));
  root.append(el('p', 'side-gloss', 'What people have worked out, to read at your own pace.'));
  const last = data.nodes.find((n) => n.id === lastRead() && !n.planned);
  const on = last && plateOf(data, last.id);
  const now = el('ul', 'side-now');
  const line = (words: string, name: string, open: string): void => {
    now.append(
      el(
        'li',
        '',
        el('i', '', words),
        link(name, 'page', () => asks.open(open)),
      ),
    );
  };
  if (here) line('You are looking at', here.name, here.open);
  if (last && on) line(`You were reading, in ${on.name}`, last.title, `lesson:${last.id}`);
  if (now.childNodes.length) root.append(now);
  root.append(el('h2', '', 'Lessons'), maps(data, drawn(data), asks, true));
  root.append(
    el('h2', '', 'Every subject'),
    el(
      'p',
      'side-caption',
      'The underlined ones have lessons. The others say what the subject is made of, what it needs first and where to study it.',
    ),
  );
  const fields = el('div', 'side-every');
  for (const f of all.fields) {
    const head = link(f.name, 'field', () => asks.open(`contents:${slug(f.name)}`));
    const names = f.plates.flatMap((s, i) => {
      const b = link(s.name, 'name', () => asks.open(subjectAt(s)));
      b.classList.toggle('side-have', mapsOf(s).length > 0);
      // the comma stays with its name
      return [el('span', 'side-kept', b, i < f.plates.length - 1 ? ',' : ''), ' '];
    });
    const part = el('section', '', el('h3', '', head), el('p', '', ...names));
    part.dataset.w = f.world;
    fields.append(part);
  }
  root.append(fields);
  return { name: 'The library', el: root };
}
/** One field: its subjects, those that need no other of them first. */
export async function field(
  id: string,
  asks: Asks,
): Promise<(Shown & { readonly name: string }) | undefined> {
  const [all, data] = await Promise.all([listed(), lists()]);
  const area = all.fields.find((f) => slug(f.name) === id);
  if (!area) return undefined;
  const mine = new Set(area.plates.map((s) => s.id));
  const later = area.plates.filter((s) => Object.keys(s.needs).some((n) => mine.has(n)));
  const first = area.plates.filter((s) => !later.includes(s));
  const list = (which: readonly Subject[]): HTMLElement =>
    el('ul', 'side-rows', ...which.map((s) => row(s, asks, s.mods.map(([name]) => name).join(', '))));
  const root = el(
    'div',
    'side-front',
    el('h1', '', area.name),
    el('p', 'side-gloss', `Divided ${area.cut}.`),
  );
  const own = drawn(data).filter((p) => area.plates.some((s) => mapsOf(s).includes(p.id)));
  if (own.length) root.append(el('h2', '', 'Lessons'), maps(data, own, asks));
  if (later.length && first.length)
    root.append(
      el('h2', '', 'Begin with one of these'),
      list(first),
      el('h2', '', 'Then these'),
      list(later),
    );
  else root.append(el('h2', '', 'Subjects'), list(area.plates));
  return { name: area.name, el: root };
}

/** What is known of a subject: its parts, its lessons, what it leans on, and what to study it from. */
async function about(s: Subject, asks: Asks, sources: boolean): Promise<Node[]> {
  const [all, data] = await Promise.all([listed(), lists()]);
  const out: Node[] = [];
  const its = mapsOf(s).flatMap((id) => data.plates.find((p) => p.id === id) ?? []);
  if (its.length) {
    const ready = drawn(data).filter((p) => its.includes(p));
    const later = its.filter((p) => !ready.includes(p)).map((p) => p.name);
    out.push(el('h2', '', 'Lessons'), maps(data, ready, asks));
    if (later.length) out.push(el('p', 'side-caption', `Not drawn yet: ${later.join(', ')}.`));
  }
  out.push(
    el('h2', '', 'What is in it'),
    el('ul', 'side-list', ...s.mods.map(([name, what]) => el('li', '', el('em', '', name), `: ${what}.`))),
  );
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
