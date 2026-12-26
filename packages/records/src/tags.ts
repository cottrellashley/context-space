import type { Entry, Look, Tag, Written } from './types.ts';

export type Tags = Readonly<Record<string, Tag>>;
/** The tag that all the others are under which say what a thing is about. */
export const SUBJECT = 'subject';

/** Some tags with every wider one, the nearest first. */
export function upward(tags: Tags, from: readonly string[]): string[] {
  const out = [...new Set(from)];
  for (const id of out) for (const up of tags[id]?.in ?? []) if (!out.includes(up)) out.push(up);
  return out;
}

/** Fills in what follows from the tags. */
export function filled(e: Written, tags: Tags): Entry {
  const first = e.tags[0]!;
  const type = upward(tags, [first]).find((id) => tags[id]?.look) ?? first;
  return { ...e, type, ...(first !== type && { kind: first }) };
}

/** How each sort of thing is marked, by its `type`. */
export const looksOf = (tags: Tags): Readonly<Record<string, Look>> =>
  Object.fromEntries(Object.entries(tags).flatMap(([id, t]) => (t.look ? [[id, t.look]] : [])));
