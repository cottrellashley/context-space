import { fields, subjects } from '@hkp/border';

const slug = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** The page about a subject of the mind, which somebody may have written, or the part of the contents that is a field. */
export function pageOf(id: string, written: (page: string) => boolean): string | undefined {
  const s = subjects.get(id);
  if (s) return written(slug(s.name)) ? slug(s.name) : `subject:${id}`;
  const f = fields.find((x) => x.id === id);
  return f && `contents:${slug(f.name)}`;
}
/** What in the mind a page is about, if it is about anything there. */
export function mindOf(page: string): string | undefined {
  const own = page.startsWith('subject:') ? page.slice(8) : undefined;
  if (own !== undefined) return subjects.has(own) ? own : undefined;
  return [...subjects.values()].find((s) => slug(s.name) === page)?.id;
}

/** The address among the pages of the site that such a page has: a plate, a lesson, or one of the lists of them. */
export function pageAt(page: string): string | undefined {
  const [kind, what] = page.split(':') as [string, string?];
  if (kind === 'lesson' && what) return what;
  if (kind === 'plate' && what) return `plate-${what}`;
  if (kind === 'subject' && what) return `plates--${what}`;
  return kind === 'contents' ? 'plates' : undefined;
}
