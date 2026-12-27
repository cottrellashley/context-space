/**
 * The maps of ideas, the lessons and their simulations that the site already has, set on a page beside the universe. They
 * are taken from the site's own files as they are, with its own styles, and only when somebody opens one.
 */
import { hasRead, type Idea, lessonsOf, type Region, reads, startOf } from './course.ts';
import { el } from './el.ts';
import type { Asks } from './text.ts';
import { link } from './text.ts';

/** Something on the page that has to be told when it goes. */
export interface Shown {
  readonly el: HTMLElement;
  stop?(): void;
}
export interface Plate {
  readonly id: string;
  readonly name: string;
  readonly blurb: string;
  readonly w: number;
  readonly h: number;
  /** None, if the map is not drawn yet. */
  readonly nodes?: Readonly<
    Record<string, { x: number; y: number; lines?: string[]; ax?: string; lx?: number; ly?: number }>
  >;
  readonly parts?: Readonly<Record<string, { x: number; y: number; anchor?: string }>>;
  readonly edges?: readonly { from: string; to: string; d: string; h: string }[];
  readonly streams?: readonly { d: string; h: string | null }[];
}
interface Item {
  readonly key: string;
  readonly short?: string;
  readonly title: string;
  readonly authors?: readonly string[];
  readonly url?: string;
  readonly pdf_url?: string | null;
  /** Some notes are one file for each chapter. */
  readonly parts?: readonly { readonly pdf_url: string; readonly first_page: number }[];
}
export interface Data {
  readonly nodes: readonly Idea[];
  readonly plates: readonly Plate[];
  readonly regions: readonly Region[];
  readonly library?: { readonly items?: readonly Item[] };
}
interface Kit {
  readonly glyphs: Readonly<Record<string, string>>;
  readonly sims: Readonly<Record<string, { readonly title?: string }>>;
  readonly macros: Readonly<Record<string, string>>;
  readonly wobble: string;
  mountSims(within: HTMLElement): () => void;
}
interface Site {
  readonly data: Data;
  readonly kit: Kit;
  readonly math: (within: HTMLElement) => void;
}

export const got = async (path: string): Promise<Response> => {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`${path} did not load.`);
  return r;
};
const put = (tag: 'script' | 'link', its: Record<string, string>): Promise<void> =>
  new Promise((done, failed) => {
    const e = Object.assign(document.createElement(tag), its);
    e.addEventListener('load', () => done());
    e.addEventListener('error', () => failed(new Error('A part of the lesson did not load.')));
    document.head.append(e);
  });
/** Keeps a promise, unless it fails, so that it can be tried again. */
export const once = <T>(make: () => Promise<T>): (() => Promise<T>) => {
  let kept: Promise<T> | undefined;
  return () => {
    kept ??= make().catch((e) => {
      kept = undefined;
      throw e;
    });
    return kept;
  };
};
/** The list of maps and lessons alone, which is enough for the front page. */
export const lists = once(async () => {
  const data = (await (await got('/data.json')).json()) as Data;
  const every = await lessons();
  // an idea can be on a map before anybody has written its lesson
  const nodes = data.nodes.map((n) => ({ ...n, planned: !every.getElementById(`node-${n.id}`) }));
  return { ...data, nodes };
});
/** The maps, the lessons and what is needed to show them. */
export const site = once(async (): Promise<Site> => {
  const [data, styles] = await Promise.all([
    lists(),
    got('/app.css').then((r) => r.text()),
    put('link', { rel: 'stylesheet', href: '/fonts.css' }),
    put('script', { src: '/katex.min.js' }).then(() => put('script', { src: '/auto-render.min.js' })),
    put('script', { src: '/sims.js' }),
  ]);
  // the site's own styles, but only inside what is taken from the site
  const style = document.createElement('style');
  style.textContent = `.side-site {\n${styles}\n}`;
  document.head.prepend(style);
  const { TS, renderMathInElement } = window as unknown as {
    TS: Kit;
    renderMathInElement(within: Element, how: object): void;
  };
  const math = (within: HTMLElement): void =>
    renderMathInElement(within, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
      ],
      throwOnError: false,
      macros: { ...TS.macros },
    });
  return { data, kit: TS, math };
});
const lessons = once(async () =>
  new DOMParser().parseFromString(await (await got('/lessons.html')).text(), 'text/html'),
);

const NS = 'http://www.w3.org/2000/svg';
const s = (tag: string, its: Readonly<Record<string, string | number>>, words = ''): SVGElement => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(its)) e.setAttribute(k, String(v));
  e.textContent = words;
  return e;
};
export const plateOf = (data: Data, id: string): Plate | undefined =>
  data.plates.find((p) => p.nodes && id in p.nodes);

/** The map itself: each idea a point, with an arrow to each idea that leans on it. */
function map({ data, kit }: Site, plate: Plate, asks: Asks, here?: string): HTMLElement {
  const root = s('svg', {
    viewBox: `0 0 ${plate.w} ${plate.h}`,
    role: 'group',
    'aria-label': `${plate.name}. Each point is a lesson. An arrow runs from an idea to one that leans on it.`,
    style: `min-width: ${Math.round(plate.w * 0.86)}px; max-width: ${Math.round(plate.w * 1.06)}px`,
  });
  for (const line of plate.streams ?? []) {
    root.append(s('path', { class: 'stream', d: line.d }));
    if (line.h) root.append(s('path', { class: 'stream-head', d: line.h }));
  }
  for (const [id, at] of Object.entries(plate.parts ?? {})) {
    const part = data.regions.find((r) => r.id === id);
    if (!part) continue;
    const its = { x: at.x, 'text-anchor': at.anchor ?? 'start' };
    root.append(s('text', { ...its, class: 'part-name halo', y: at.y }, part.name));
    if (part.blurb) root.append(s('text', { ...its, class: 'part-blurb halo', y: at.y + 19 }, part.blurb));
  }
  const edges = (plate.edges ?? []).map((e) => {
    const els = [s('path', { class: 'edge', d: e.d }), s('path', { class: 'edge-head', d: e.h })];
    root.append(...els);
    return { ...e, els };
  });
  for (const idea of data.nodes) {
    const at = plate.nodes?.[idea.id];
    if (!at) continue;
    const g = s('g', {
      class: idea.id === here ? 'node here' : 'node',
      tabindex: 0,
      role: 'link',
      'aria-label': `${idea.title}. ${idea.short}`,
      transform: `translate(${at.x} ${at.y})`,
    });
    if (idea.id === here) g.append(s('circle', { class: 'here-halo', r: 28 }));
    const picture = s('g', {
      class: 'gl',
      transform: 'translate(-10 -10) scale(0.8333)',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.5,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    picture.innerHTML = kit.glyphs[idea.id] ?? '';
    const name = s('text', { class: 'lab halo', 'text-anchor': at.ax ?? 'middle' });
    (at.lines ?? [idea.title]).forEach((line, i) => {
      name.append(s('tspan', { x: at.lx ?? 0, y: (at.ly ?? 33.5) + i * 16 }, line));
    });
    g.append(s('circle', { class: 'disc', r: 15.5 }), picture, name);
    const open = (): void => asks.open(`lesson:${idea.id}`);
    g.addEventListener('click', open);
    g.addEventListener('keydown', (e) => {
      if ((e as KeyboardEvent).key !== 'Enter' && (e as KeyboardEvent).key !== ' ') return;
      e.preventDefault();
      open();
    });
    const near = (on: boolean) => (): void => {
      for (const e of edges)
        for (const line of e.els) {
          line.classList.toggle('hot', on && (e.from === idea.id || e.to === idea.id));
          line.classList.toggle('dim', on && e.from !== idea.id && e.to !== idea.id);
        }
    };
    g.addEventListener('pointerenter', near(true));
    g.addEventListener('focus', near(true));
    g.addEventListener('pointerleave', near(false));
    g.addEventListener('blur', near(false));
    root.append(g);
  }
  const out = el('div', 'plate');
  out.append(root);
  const at = here && plate.nodes?.[here];
  if (at) {
    requestAnimationFrame(() => {
      out.scrollLeft = (at.x / plate.w) * out.scrollWidth - out.clientWidth / 2;
    });
  }
  return out;
}

/** A map drawn small, to know it by. The lessons that the reader has read are marked. */
export function sketch(plate: Plate): SVGElement {
  const root = s('svg', {
    viewBox: `-10 -10 ${plate.w + 20} ${plate.h + 20}`,
    class: 'side-sketch',
    'aria-hidden': 'true',
  });
  for (const e of plate.edges ?? []) root.append(s('path', { d: e.d }));
  for (const [id, at] of Object.entries(plate.nodes ?? {}))
    root.append(
      s('circle', {
        cx: at.x,
        cy: at.y,
        r: Math.max(plate.w / 104, plate.h / 84) * 2.7,
        ...(hasRead(id) && { class: 'side-read' }),
      }),
    );
  return root;
}

/** A map to be set among the words of a page. */
export async function plateIn(id: string, words: string, asks: Asks): Promise<Shown | undefined> {
  const all = await site();
  const plate = all.data.plates.find((p) => p.id === id);
  if (!plate?.nodes) return undefined;
  return { el: el('div', 'side-site side-wide', map(all, plate, asks), el('p', 'side-caption', words)) };
}
/** A simulation to be set among the words of a page. */
export async function simIn(
  id: string,
  words: string,
  how: Readonly<Record<string, string>> = {},
): Promise<Shown | undefined> {
  const all = await site();
  if (!all.kit.sims[id]) return undefined;
  const its = Object.fromEntries(
    Object.entries(how).map(([k, v]) => [k, v !== '' && Number.isFinite(Number(v)) ? Number(v) : v]),
  );
  const figure = el('figure', 'sim', el('figcaption', '', words));
  figure.dataset.sim = id;
  figure.dataset.opts = JSON.stringify(its);
  return alive(all, el('div', 'side-site side-wide', el('div', 'prose', figure)));
}
/** A simulation measures its place on the page, so it is started when it has one. */
function alive(all: Site, root: HTMLElement): Shown {
  let stop: (() => void) | undefined;
  let gone = false;
  all.math(root);
  requestAnimationFrame(() => {
    if (!gone && root.isConnected) stop = all.kit.mountSims(root);
  });
  return {
    el: root,
    stop: () => {
      gone = true;
      stop?.();
    },
  };
}

/** What `lesson:paths` and `plate:integral` open. */
export interface Whole extends Shown {
  readonly name: string;
}
export async function plate(id: string, asks: Asks, here?: string): Promise<Whole | undefined> {
  const all = await site();
  const its = all.data.plates.find((p) => p.id === id);
  if (!its?.nodes) return undefined;
  const first = startOf(all.data, id);
  const begun = lessonsOf(all.data, id).some((i) => hasRead(i.id));
  const root = el(
    'div',
    'side-site',
    el('h1', '', its.name),
    el('p', 'side-gloss', its.blurb),
    ...(first
      ? [
          el(
            'p',
            'side-near',
            begun ? 'Go on with ' : 'Begin with ',
            link(first.title, 'page', () => asks.open(`lesson:${first.id}`)),
            '.',
          ),
        ]
      : []),
    map(all, its, asks, here),
    el(
      'p',
      'side-caption',
      'Touch an idea to read its lesson. An arrow runs from an idea to one that leans on it.',
    ),
  );
  return { name: its.name, el: root };
}

const KINDS = { def: 'Definition', res: 'Result', ex: 'Example' };
/** Where a page of a source can be read. */
function placeIn(item: Item, page: number | undefined): string | undefined {
  const part = page && item.parts?.findLast((p) => page >= p.first_page);
  if (part) return `${part.pdf_url}#page=${page - part.first_page + 1}`;
  if (item.pdf_url && page && !item.pdf_url.includes('drive.google.com'))
    return `${item.pdf_url}#page=${page}`;
  return item.pdf_url ?? item.url;
}
/** Names the places in the sources, and numbers the statements, as the site does. */
function weave(prose: HTMLElement, items: readonly Item[]): void {
  for (const cite of prose.querySelectorAll<HTMLElement>('cite[data-k]')) {
    const item = items.find((i) => i.key === cite.dataset.k);
    if (!item) continue;
    const from = placeIn(item, Number(cite.dataset.p) || undefined);
    const words = `${item.short ?? item.title} ${cite.textContent?.trim()}`;
    if (!from?.startsWith('https://')) {
      cite.textContent = words;
      continue;
    }
    const a = el('a', 'cite', words);
    a.href = from;
    a.target = '_blank';
    a.rel = 'noopener';
    a.title = item.title;
    cite.replaceWith(a);
  }
  const numbers = new Map<string, string>();
  prose.querySelectorAll<HTMLElement>('.stmt').forEach((said, i) => {
    const kind = Object.entries(KINDS).find(([c]) => said.classList.contains(c))?.[1] ?? 'Result';
    const label = `${kind} ${i + 1}`;
    if (said.dataset.id) numbers.set(said.dataset.id, label);
    let first = said.querySelector(':scope > p');
    if (!first) {
      first = el('p');
      said.prepend(first);
    }
    const head = el('span', 'stmt-h', label);
    if (said.dataset.name) head.append(' ', el('span', 'stmt-n', `(${said.dataset.name})`));
    head.append('.');
    first.prepend(head, ' ');
  });
  for (const to of prose.querySelectorAll<HTMLElement>('.sref[data-to]'))
    to.textContent = numbers.get(to.dataset.to!) ?? 'the result above';
  for (const more of prose.querySelectorAll('details.derivation')) {
    const inside = el('div', 'd-body');
    inside.append(...[...more.childNodes].filter((c) => (c as Element).tagName !== 'SUMMARY'));
    more.append(inside);
  }
  for (const table of prose.querySelectorAll('table')) {
    const box = el('div', 'tablebox');
    table.replaceWith(box);
    box.append(table);
  }
}

export async function lesson(id: string, asks: Asks): Promise<Whole | undefined> {
  const [all, every] = await Promise.all([site(), lessons()]);
  const { nodes, library } = all.data;
  const idea = nodes.find((n) => n.id === id);
  const from = every.getElementById(`node-${id}`) as HTMLTemplateElement | null;
  if (!idea || !from) return undefined;
  const prose = el('div', 'prose');
  prose.append(document.importNode(from.content, true));
  weave(prose, library?.items ?? []);
  const exercises = prose.querySelector('.quiz');
  if (exercises) {
    const a = el('a', '', 'Do the exercises on the site');
    a.href = `/#${id}`;
    exercises.replaceWith(el('p', '', a));
  }
  for (const a of prose.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
    const [to] = a.hash.slice(1).split('--');
    const way = nodes.some((n) => n.id === to) ? `lesson:${to}` : to!.replace(/^plate-/, 'plate:');
    a.href = `/${a.getAttribute('href')}`;
    if (!way.includes(':')) continue;
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      asks.open(way);
    });
  }
  const list = (words: string, ideas: readonly Idea[]): HTMLElement[] => {
    if (!ideas.length) return [];
    const links = ideas.flatMap((n, i) => [
      i ? ', ' : ' ',
      n.planned ? el('span', '', n.title) : link(n.title, 'page', () => asks.open(`lesson:${n.id}`)),
    ]);
    return [el('p', 'side-near', `${words}:`, ...links)];
  };
  const on = plateOf(all.data, id);
  const order = on ? lessonsOf(all.data, on.id) : [];
  const at = order.findIndex((n) => n.id === id);
  const next = order[at + 1];
  reads(id);
  const foot = el('nav', 'side-next');
  foot.setAttribute('aria-label', 'The next lesson');
  if (next) {
    const b = link(next.title, 'onward', () => asks.open(`lesson:${next.id}`));
    foot.append(el('p', 'side-count-of', 'The next lesson'), b, el('p', 'side-gloss', next.short));
  } else if (on) {
    foot.append(
      el('p', 'side-count-of', `That is the last lesson of ${on.name}`),
      link('Back to its map', 'onward', () => asks.open(`plate:${on.id}`)),
    );
  }
  const root = el(
    'div',
    'side-site',
    el('h1', '', idea.title),
    ...(on && at >= 0 ? [el('p', 'side-count-of', `Lesson ${at + 1} of ${order.length} in ${on.name}`)] : []),
    el('p', 'side-gloss', idea.short),
    ...list(
      'It leans on',
      nodes.filter((n) => idea.needs.includes(n.id)),
    ),
    prose,
    ...list(
      'It leads to',
      nodes.filter((n) => n.needs.includes(id)),
    ),
    foot,
  );
  return { name: idea.title, ...alive(all, root) };
}
