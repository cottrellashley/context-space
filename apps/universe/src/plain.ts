import type { Page } from '@hkp/pages';
import { records } from './lives/index.ts';

const AS: Readonly<Record<string, string>> = {
  there: 'Was there',
  about: 'Is about it',
  'held by': 'Held by',
  'found in': 'Found in',
  'out of': 'Came out of',
  'rests on': 'Rests on',
};
/** A plain page for anything in the records, made from what is written there. Nothing is added to it. */
export function plainPage(id: string): Page | undefined {
  const p = records.plain(id);
  if (!p?.say) return undefined;
  return {
    id,
    name: p.name,
    say: p.say,
    ties: p.ties.slice(0, 24).map((t) => ({ say: `${AS[t.as] ?? 'Tied to it'}: ${t.name}`, to: t.id })),
    ...(p.note && { note: p.note }),
    sources: p.sources.map(({ title, url }) => ({ title, url })),
  };
}
