import { type Field, fieldOf, fields, subjects } from '@hkp/border';
import type { Page } from '@hkp/pages';

/** A plain page for a field or a subject of the mind, made from the list of subjects. Nothing is added to it. */
export function mindPage(id: string): Page | undefined {
  if (!id.startsWith('mind:')) return undefined;
  const own = id.slice(5);
  const s = subjects.get(own);
  if (s) {
    const on = [...subjects.values()].filter((x) => x.needs.some(([n]) => n === own));
    return {
      id,
      name: s.name,
      gloss: fieldOf(own)!.name.toLowerCase(),
      parts: [
        { title: 'What is in it', text: [{ list: s.parts.map(([name, gloss]) => `*${name}*: ${gloss}`) }] },
        ...(s.needs.length
          ? [
              {
                title: 'What it leans on',
                text: [
                  { list: s.needs.map(([n, why]) => `[${subjects.get(n)!.name}](go:mind:${n}): ${why}`) },
                ],
              },
            ]
          : []),
        ...(s.maps.length
          ? [{ title: 'Lessons', text: s.maps.map((m) => `[Open the map of its lessons](plate:${m})`) }]
          : []),
        ...(s.books ? [{ title: 'Books', text: [s.books] }] : []),
      ],
      ties: on.map((x) => ({ say: `${x.name} leans on it`, to: `mind:${x.id}` })),
    };
  }
  const f: Field | undefined = fields.find((x) => x.id === own);
  return f && { id, name: f.name, ties: f.subjects.map((x) => ({ say: x.name, to: `mind:${x.id}` })) };
}
