import { fieldOf, type Rule, ruleOf, rules, type Subject, subjects } from '@hkp/border';
import type { Seen } from '@hkp/core';
import { type Idea, ideas, yearWords } from '@hkp/mind';
import type { Page } from '@hkp/pages';
import { NOW } from '../../universe/src/tape.ts';
import { act, el, write } from './el.ts';
import { inward, LIFTED, type Moment, records, type Story, storyOf } from './moments.ts';
import { Strip } from './strip.ts';

export interface PageAsks {
  /** Takes the universe to a thing, and to a year if there is one. */
  goTo(id: string, year?: number): void;
  /** Takes the universe to a moment of a story. */
  moment(m: Moment): void;
  date(ago: number): void;
  /** Another width of the view, in metres. */
  scale(across: number): void;
  /** Takes the universe to a place where an idea was held. */
  goBack(at: readonly [number, number], year: number): void;
  /** Takes the mind to a subject, and opens it if it is shut. */
  think(id: string): void;
  /** Opens a page that somebody wrote, or a lesson. */
  read(id: string): void;
  lesson(id: string): void;
  written(id: string): boolean;
  plain(id: string): Page | undefined;
  /** The subject that studies a thing, and where in the universe a subject is seen. */
  subjectOf(id: string): string | undefined;
  placeOf(subject: string): string | undefined;
}
export interface Event {
  readonly id: string;
  readonly name: string;
  readonly say: string;
  readonly object: string;
  readonly ago: number;
  readonly date: string;
  readonly across: number;
  readonly place: string;
  readonly seen: readonly Seen[];
  readonly going: boolean;
  /** The type of what fills the page, where that is smaller than anything with a record. */
  readonly type: string | undefined;
  /** The idea or the subject that the Earth is coloured for. */
  readonly idea: string | undefined;
}

/** A length as one would say it. */
export function sayWide(metres: number): string {
  const units = [
    [9.4607e24, 'billion light-years'],
    [9.4607e21, 'million light-years'],
    [9.4607e15, 'light-years'],
    [1e9, 'million km'],
    [1e3, 'km'],
    [1, 'm'],
    [1e-2, 'cm'],
    [1e-3, 'mm'],
    [1e-6, 'thousandths of a mm'],
    [1e-9, 'millionths of a mm'],
  ] as const;
  // below that a number says nothing any more, and only its power does
  if (metres < 1e-9) return `10 to the power of ${Math.round(Math.log10(metres))} m`;
  const [unit, word] = units.find(([u]) => metres >= u) ?? units.at(-1)!;
  const n = metres / unit;
  const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return `${(Math.round(n / p) * p).toLocaleString('en-GB')} ${word}`;
}
/** What studies the things that are too small to have a record. */
export const DEEP: Readonly<Record<string, string>> = { cells: 'cells', particles: 'atoms' };
const IN = inward(sayWide);
const rows = (title: string, items: readonly HTMLElement[]): HTMLElement[] =>
  items.length ? [el('h3', '', title), el('ul', 'rows', ...items.map((x) => el('li', '', x)))] : [];
const two = (name: string, gloss: string, run: () => void): HTMLButtonElement => {
  const b = act(name, 'row', run);
  if (gloss) b.append(el('i', '', gloss));
  return b;
};
const sourcesOf = (list: Page['sources']): HTMLElement[] =>
  list?.length
    ? [
        el(
          'details',
          'sources',
          el('summary', '', list.length > 1 ? `${list.length} sources` : 'Source'),
          ...list.map((s) => {
            const a = el('a', '', s.title);
            Object.assign(a, { href: s.url, target: '_blank', rel: 'noopener' });
            return el('p', '', a);
          }),
        ),
      ]
    : [];

/**
 * The page about whatever is in view. Nobody has to have written one: it is put together from what the universe knows of a
 * time and a region, and says so where that is little. A page or a lesson that somebody wrote is one step further in.
 */
export class EventPage {
  readonly #asks: PageAsks;
  readonly #where = el('p', 'page-where');
  readonly #name = el('h1');
  readonly #say = el('p', 'page-say');
  readonly #strip: Strip;
  readonly #ladder: Strip;
  readonly #of = el('h3');
  readonly #rest = el('div', 'page-rest');
  readonly #event = el('div', 'page-event', this.#where, this.#name, this.#say);
  readonly #idea = el('div', 'page-idea');
  #key = '';
  #on = '';
  #story: { key: string; story: Story | undefined } | undefined;
  #shown: string | undefined;

  constructor(root: HTMLElement, asks: PageAsks) {
    this.#asks = asks;
    this.#strip = new Strip(asks.date, asks.moment);
    const wide = (lifted: number): void => asks.scale(10 ** (lifted - LIFTED));
    this.#ladder = new Strip(wide, (m) => wide(m.ago), ['Further out', 'Further in', 0.12]);
    this.#event.append(this.#of, this.#strip.root, this.#ladder.root, this.#rest);
    this.#idea.hidden = true;
    root.append(this.#event, this.#idea);
  }

  event(e: Event): void {
    this.#idea.hidden = true;
    this.#event.hidden = false;
    this.#shown = undefined;
    write(this.#where, `${e.date}. ${e.place}, in a view ${sayWide(e.across)} wide.`);
    write(this.#name, e.name);
    write(this.#say, e.say);
    // inside a leaf the way in says it already
    this.#say.hidden = !e.say || e.type === 'cells' || e.type === 'particles';
    const near = e.object === 'earth' ? `${e.ago < 700} ${e.across < 4e7}` : '';
    if (e.id !== this.#on) this.#event.parentElement!.scrollTop = 0;
    this.#on = e.id;
    const key = `${e.id} ${e.object} ${near} ${e.idea ?? ''}`;
    if (this.#story?.key !== key) this.#story = { key, story: storyOf(e.id, e.object, e.ago, e.across) };
    // inside a leaf it is the size that changes what one sees, and not the date
    const small = e.type === 'cells' || e.type === 'particles';
    this.#ladder.show(small ? IN : undefined, Math.log10(e.across) + LIFTED);
    const story = small ? undefined : around(this.#story.story, e.ago);
    this.#of.hidden = !story && !small;
    if (small) write(this.#of, 'The way in');
    else if (story)
      write(this.#of, story.of === 'What people wrote down' ? story.of : `The story of ${of(story.of)}`);
    this.#strip.show(story, e.ago);
    // on the way somewhere what is seen changes all the time
    if (e.going) return;
    const seen = e.seen
      .filter(
        (s) =>
          s.touch &&
          s.id !== e.id &&
          s.asset.type !== 'idea' &&
          s.asset.type !== 'place' &&
          (s.at || (e.across > 3e7 && s.asset.on === e.object)),
      )
      .slice(0, 6);
    const all = `${key} ${e.type} ${seen.map((s) => s.id).join()}`;
    if (all === this.#key) return;
    this.#key = all;
    this.#rest.replaceChildren(...this.#tied(e, seen));
  }
  #tied(e: Event, seen: readonly Seen[]): HTMLElement[] {
    const { goTo, think, read, lesson } = this.#asks;
    const plain = this.#asks.plain(e.id);
    const rule = rules.find((r) => r.seen === e.id) ?? rules.find((r) => r.about?.includes(e.id));
    const hill = ideas.find((i) => i.id === e.idea);
    const subject = hill ? undefined : (DEEP[e.type ?? ''] ?? this.#asks.subjectOf(e.id));
    const its = subject === undefined ? undefined : subjects.get(subject);
    const about = records.all.filter((x) => x.tags?.includes('idea') && tied(x.id, e.id));
    const further = [
      ...(this.#asks.written(e.id)
        ? [two(`Read about ${of(plain?.name ?? e.name)}`, 'a page written for it', () => read(e.id))]
        : []),
      ...(its?.maps ?? []).map((m) => two(`Lessons on ${its!.name}`, 'from the library', () => lesson(m))),
    ];
    return [
      ...rows(
        'Also here now',
        seen.map((s) => two(s.asset.name, kindOf(s), () => goTo(s.id))),
      ),
      ...rows('In the mind', [
        ...(hill ? [two(hill.name, 'in the land of ideas', () => think(hill.id))] : []),
        ...about.map((x) => two(x.name, 'an idea about this', () => think(x.id))),
        ...(rule ? [two(rule.name, 'the rule that it follows', () => think(rule.id))] : []),
        ...(its ? [two(its.name, 'who studies this', () => think(its.id))] : []),
      ]),
      ...rows('Read further', further),
      ...(further.length
        ? []
        : [
            el(
              'p',
              'page-none',
              'Nobody has written a lesson about this yet. What is above comes from its sources.',
            ),
          ]),
      ...sourcesOf(plain?.sources),
    ];
  }

  /** The page about a thought: a field, a subject, a rule, or one idea that somebody had. */
  idea(id: string, year: number): void {
    this.#event.hidden = true;
    this.#idea.hidden = false;
    const own = ideas.find((i) => i.id === id);
    const early = own?.since !== undefined && !own.rule && year < own.since - 0.5;
    if (this.#shown === `${id} ${early}`) return;
    const turned = !this.#shown?.startsWith(`${id} `);
    this.#shown = `${id} ${early}`;
    this.#key = '';
    const rule = ruleOf(id);
    const subject = subjects.get(id);
    const parts = own
      ? this.#hill(own, early)
      : rule
        ? this.#rule(rule)
        : subject
          ? this.#subject(subject)
          : this.#thought(id);
    this.#idea.replaceChildren(...parts);
    if (turned) this.#idea.parentElement!.scrollTop = 0;
  }
  /** The mind as a whole, when nothing in it is chosen. */
  shore(): void {
    this.#event.hidden = true;
    this.#idea.hidden = false;
    if (this.#shown === '') return;
    this.#shown = '';
    this.#key = '';
    this.#idea.replaceChildren(
      ...this.#head(
        'The mind, at the date below.',
        'The land of ideas',
        'Every hill is an idea. It is as high as it was widely held at the date below. The sea is what nobody had thought of yet, or what left no record.',
      ),
      ...rows(
        'Where to begin',
        ideas.filter((i) => !i.in).map((i) => two(i.name, i.say ?? '', () => this.#asks.think(i.id))),
      ),
    );
  }
  #hill(i: Idea, early: boolean): HTMLElement[] {
    const { think, goBack, lesson, read, written } = this.#asks;
    const link = (x: Idea): HTMLElement =>
      two(x.name, x.since === undefined ? '' : `since ${yearWords(x.since)}`, () => think(x.id));
    const find = (id: string | undefined): Idea[] => ideas.filter((x) => x.id === id);
    const wider = find(i.in)[0];
    const s = i.beside === undefined ? undefined : subjects.get(i.beside);
    const page = i.beside === 'quantum' ? 'quantum-mechanics' : (i.beside ?? '');
    const further = [
      ...(written(page) ? [two(`Read about ${s!.name}`, 'with a simulation', () => read(page))] : []),
      ...(s?.maps ?? []).map((m) => two(`Lessons on ${s!.name}`, 'from the library', () => lesson(m))),
    ];
    const since = i.rule || i.since === undefined ? '' : ` First recorded ${yearWords(i.since)}.`;
    return [
      ...this.#head(`${wider ? `${wider.name}, in the mind.` : 'In the mind.'}${since}`, i.name, i.say),
      ...(early
        ? [
            el('p', 'page-none', 'At this date there is no record of it yet.'),
            act(`Go to ${yearWords(i.since!)}`, 'row', () => this.#asks.date(NOW - i.since!)),
          ]
        : []),
      ...rows(
        'Where it was held',
        (i.holds ?? [])
          .slice(0, 8)
          .map((h) =>
            two(
              h.place,
              h.note ??
                `${yearWords(h.from)}${h.to === undefined ? ' until today' : ` to ${yearWords(h.to)}`}`,
              () => goBack(h.at, h.from),
            ),
          ),
      ),
      ...rows('It grew out of', (i.from ?? []).flatMap(find).map(link)),
      ...rows('Led to', ideas.filter((x) => x.from?.includes(i.id)).map(link)),
      ...rows('Kinds of it', ideas.filter((x) => x.in === i.id).map(link)),
      ...(s
        ? [
            el('h3', '', `Study it in ${s.name}`),
            el(
              'dl',
              'parts',
              ...s.parts.flatMap(([name, gloss]) => [el('dt', '', name), el('dd', '', gloss)]),
            ),
          ]
        : []),
      ...rows('Read further', further),
      ...(further.length ? [] : [el('p', 'page-none', 'Nobody has written a lesson about this yet.')]),
      ...sourcesOf(
        i.source
          ? [
              {
                title: `${new URL(i.source).hostname.replace('en.wikipedia.org', 'Wikipedia')}, ${i.name}`,
                url: i.source,
              },
            ]
          : [],
      ),
    ];
  }
  #head(where: string, name: string, say = ''): HTMLElement[] {
    return [el('p', 'page-where', where), el('h1', '', name), ...(say ? [el('p', 'page-say', say)] : [])];
  }
  #seenIn(id: string): HTMLElement[] {
    const place = this.#asks.placeOf(id);
    const name = place && (this.#asks.plain(place)?.name ?? records.get(place)?.name);
    return place && name
      ? rows('In the universe', [two(name, 'where it can be seen', () => this.#asks.goTo(place))])
      : [];
  }
  #rule(r: Rule): HTMLElement[] {
    const wider = r.of ? ruleOf(r.of) : undefined;
    const cases = rules.filter((x) => x.of === r.id);
    const think = (x: Rule): HTMLElement =>
      two(x.name, x === wider ? 'the wider rule' : 'one case of it', () => this.#asks.think(x.id));
    return [
      ...this.#head('Mathematics. It has no date, because it holds at all of them.', r.name, r.say),
      ...(r.formula ? [el('p', 'page-formula', r.formula)] : []),
      ...rows('Around it', [...(wider ? [think(wider)] : []), ...cases.map(think)]),
      ...this.#seenIn(r.id),
      ...(r.found
        ? rows('Who found it', [
            two(records.get(r.found)?.name ?? r.found, 'an idea', () => this.#asks.think(r.found!)),
          ])
        : []),
      ...sourcesOf([r.source]),
    ];
  }
  #subject(s: Subject): HTMLElement[] {
    const { think, lesson, read, written } = this.#asks;
    const field = fieldOf(s.id)?.name ?? '';
    const leads = [...subjects.values()].filter((x) => x.needs.some(([n]) => n === s.id)).slice(0, 5);
    const page = s.id === 'quantum' ? 'quantum-mechanics' : s.id;
    const further = [
      ...(written(page) ? [two(`Read about ${s.name}`, 'with a simulation', () => read(page))] : []),
      ...s.maps.map((m) => two(`Lessons on ${s.name}`, 'from the library', () => lesson(m))),
    ];
    return [
      ...this.#head(`${field}, in the mind.`, s.name),
      el('h3', '', 'What is in it'),
      el('dl', 'parts', ...s.parts.flatMap(([name, gloss]) => [el('dt', '', name), el('dd', '', gloss)])),
      ...rows(
        'Builds on',
        s.needs.flatMap(([id, why]) => {
          const x = subjects.get(id);
          return x ? [two(x.name, why, () => think(id))] : [];
        }),
      ),
      ...rows(
        'Leads to',
        leads.map((x) => two(x.name, x.needs.find(([n]) => n === s.id)![1], () => think(x.id))),
      ),
      ...this.#seenIn(s.id),
      ...rows('Read further', further),
      ...(further.length ? [] : [el('p', 'page-none', 'Nobody has written a lesson about this yet.')]),
      ...(s.books ? [el('h3', '', 'Books'), el('p', 'page-books', s.books)] : []),
    ];
  }
  #thought(id: string): HTMLElement[] {
    const e = records.get(id);
    if (!e) {
      const f = fieldOf(id);
      return [
        ...this.#head('A field of the mind.', f?.name ?? id),
        ...rows(
          'What is in it',
          (f?.subjects ?? []).map((s) => two(s.name, '', () => this.#asks.think(s.id))),
        ),
      ];
    }
    const held = (e.links ?? []).flatMap((l) => {
      const by = l.as === 'held by' ? records.get(l.to) : undefined;
      const year = l.when ? Number.parseInt(l.when, 10) : undefined;
      return by ? [two(by.name, year ? `since ${year}` : '', () => this.#asks.goTo(by.id, year))] : [];
    });
    const about = (e.links ?? []).flatMap((l) => {
      const x = l.as === 'about' || l.as === 'found in' ? records.get(l.to) : undefined;
      return x ? [two(x.name, 'what it is about', () => this.#asks.goTo(x.id))] : [];
    });
    const rule = rules.find((r) => r.found === id);
    const source = records.sources[e.source];
    return [
      ...this.#head(`An idea, first written down in ${Number.parseInt(e.when ?? '', 10)}.`, e.name, e.say),
      ...rows('In whose mind', held),
      ...rows('In the universe', about),
      ...(rule
        ? rows('In mathematics', [two(rule.name, 'the rule itself', () => this.#asks.think(rule.id))])
        : []),
      ...sourcesOf(source && [{ title: source.title, url: source.url }]),
    ];
  }
}
/** The part of a long story that is round a date. It turns over like the pages of a book, and not with every moment. */
function around(story: Story | undefined, ago: number): Story | undefined {
  const most = 15;
  if (!story || story.list.length <= most + 3) return story;
  const at = Math.max(
    0,
    story.list.findLastIndex((m) => m.ago >= ago),
  );
  const step = most - 3;
  const from = Math.min(Math.floor(at / step) * step, story.list.length - most);
  return { of: story.of, list: story.list.slice(Math.max(0, from - 1), from + most) };
}
const of = (name: string): string => name.replace(/^(The|A) /, (w) => w.toLowerCase());
const tied = (idea: string, id: string): boolean =>
  !!records.get(idea)?.links?.some((l) => l.to === id) ||
  !!records.get(id)?.links?.some((l) => l.to === idea);
function kindOf(s: Seen): string {
  const { asset } = s;
  const say = records.tags[asset.kind]?.name ?? records.tags[asset.type]?.name ?? asset.kind;
  return say.toLowerCase();
}
