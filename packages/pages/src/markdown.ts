import type { Block, Page, Part, Source, Stage } from './types.ts';

/** The links and the italics that any text can have. */
export const LINK = /\[([^\]]+)\]\((go|page|lesson|plate):([^@)]+)(?:@(-?[\d.e+]+))?\)|\*([^*]+)\*/g;
const STAGE = /^- \[([^\]]+)\]\(go:([^@)]+)@(-?[\d.e+]+)\)\s+\*([^*]+)\*\.?\s*(.*)$/;
const ALONE = /^\[([^\]]*)\]\((sim|plate|figure):([a-z0-9-]+)(?:\?([^)]*))?\)$/;
const NAMED = /^\[([^\]]+)\]\(([^)]+)\)$/;

/**
 * Reads a page that is written as Markdown.
 *
 *     ---
 *     name: The kite
 *     gloss: Philadelphia, June 1752
 *     ---
 *
 *     The first paragraph says what it is.
 *
 *     - [June 1752](go:kite-experiment@273.55) *The kite*. A list of dated links is the page's own line of dates.
 *
 *     ## A part
 *
 *     Text, with [links](page:electron). A simulation or a map of lessons has a line of its own:
 *
 *     [What to look for](sim:phasor)
 *
 *     ## Sources
 *
 *     - [Title](https://example.org)
 *
 * It throws an error that says what is wrong with the page.
 */
export function read(id: string, text: string): Page {
  const wrong = (why: string): Error => new Error(`The page ${id}: ${why}`);
  const whole = text.replace(/\r\n/g, '\n');
  const [, head, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(whole) ?? [];
  if (head === undefined || body === undefined) throw wrong('it has no head between two lines of ---.');
  if (/<[a-z!/]/i.test(body)) throw wrong('it has HTML in it.');
  const its: Record<string, string> = {};
  for (const line of head.split('\n')) {
    const [, key, value] = /^(name|gloss|figure|note|idea):\s*(.+)$/.exec(line) ?? [];
    if (!key || !value) throw wrong(`its head has a line that means nothing here: ${line}`);
    its[key] = value;
  }
  if (!its.name) throw wrong('it has no name.');

  let say: string | undefined;
  const stages: Stage[] = [];
  const parts: { title?: string; text: Block[] }[] = [{ text: [] }];
  const sources: Source[] = [];
  let among = false;
  for (const block of body.split(/\n\s*\n/).map((b) => b.trim())) {
    if (!block) continue;
    if (block.startsWith('## ')) {
      among = block === '## Sources';
      if (!among) parts.push({ title: block.slice(3), text: [] });
      continue;
    }
    const items = block.startsWith('- ') ? block.split(/\n(?=- )/) : undefined;
    if (among) {
      for (const item of items ?? []) {
        const [, title, url] = NAMED.exec(item.slice(2).trim()) ?? [];
        if (!title || !url?.startsWith('http')) throw wrong(`a source has no title and address: ${item}`);
        sources.push({ title, url });
      }
      continue;
    }
    if (items?.every((i) => STAGE.test(i))) {
      for (const i of items) {
        const [, date, go, at, name, what] = STAGE.exec(i)!;
        const ago = Number(at);
        if (!Number.isFinite(ago)) throw wrong(`a date is not a number: ${i}`);
        stages.push({ date: date!, at: ago, name: name!, say: what!.replace(/\s+/g, ' '), go: go! });
      }
      continue;
    }
    if (items) {
      parts.at(-1)!.text.push({ list: items.map((i) => i.slice(2).replace(/\s+/g, ' ')) });
      continue;
    }
    const [, words, way, what, how] = ALONE.exec(block) ?? [];
    if (way) {
      parts.at(-1)!.text.push({
        way: way as 'sim' | 'plate' | 'figure',
        id: what!,
        words: words!,
        ...(how && { how: Object.fromEntries(new URLSearchParams(how)) }),
      });
      continue;
    }
    const line = block.replace(/\s+/g, ' ');
    if (say === undefined) say = line;
    else parts.at(-1)!.text.push(line);
  }
  if (!say) throw wrong('it has no first paragraph.');
  const [, name, idea] = /^\[([^\]]+)\]\(idea:([^)]+)\)$/.exec(its.idea ?? '') ?? [];
  if (its.idea && !idea) throw wrong('its idea is not a link such as [Name](idea:its-id).');
  return {
    id,
    name: its.name,
    say,
    ...(its.gloss && { gloss: its.gloss }),
    ...(its.figure && { figure: its.figure }),
    ...(its.note && { note: its.note }),
    ...(stages.length && { stages }),
    parts: parts.filter((p) => p.title || p.text.length) as readonly Part[],
    ...(idea && { minds: [{ id: idea, name: name! }] }),
    ...(sources.length && { sources }),
  };
}

/** An address that a page has: `go` and `page` as in its links, and what is set among its words. */
export interface Address {
  readonly way: string;
  readonly id: string;
  readonly ago?: number;
}
/** Every link that a text has, in the order they come. */
export function linksIn(text: string): readonly Address[] {
  return [...text.matchAll(LINK)]
    .filter((m) => m[2])
    .map((m) => ({ way: m[2]!, id: m[3]!, ...(m[4] && { ago: Number(m[4]) }) }));
}
/** Every address on a page, so that a check can see that each one goes somewhere. */
export function addressesIn(page: Page): readonly Address[] {
  const texts = [page.say, page.note, ...(page.stages ?? []).map((s) => s.say)];
  const out: Address[] = (page.stages ?? []).map((s) => ({ way: 'go', id: s.go ?? page.id, ago: s.at }));
  if (page.figure) out.push({ way: 'figure', id: page.figure });
  for (const b of (page.parts ?? []).flatMap((p) => p.text)) {
    if (typeof b === 'string') texts.push(b);
    else if ('list' in b) texts.push(...b.list);
    else {
      out.push({ way: b.way, id: b.id });
      texts.push(b.words);
    }
  }
  return [...out, ...texts.flatMap((t) => (t ? linksIn(t) : []))];
}
