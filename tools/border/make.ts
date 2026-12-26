/** Takes the subjects of the mind from the site's own list, so that they are written in one place. */
import { readFileSync, writeFileSync } from 'node:fs';

interface Plate {
  readonly id: string;
  readonly name: string;
  readonly mods: readonly [name: string, gloss: string][];
  readonly needs: Readonly<Record<string, string>>;
  readonly books?: string;
  readonly world: string;
  readonly maps: readonly string[];
}
interface Field {
  readonly name: string;
  readonly world: string;
  readonly plates: readonly Plate[];
}
const html = readFileSync('public/plates.html', 'utf8');
const from = html.indexOf('>', html.indexOf('id="p-data"')) + 1;
const { fields } = JSON.parse(html.slice(from, html.indexOf('</script>', from))) as { fields: Field[] };

const slug = (s: string): string => s.toLowerCase().replace(/^the /, '').replace(/ .*/, '');
/** The study of matter belongs to the other world, where the matter is. */
const kept = fields.filter((f) => f.world !== 'matter');
const known = new Set(kept.flatMap((f) => f.plates.map((p) => p.id)));
const out = kept.map((f) => ({
  id: slug(f.name),
  name: f.name,
  subjects: f.plates.map((p) => ({
    id: p.id,
    name: p.name,
    maths: p.world === 'maths',
    parts: p.mods,
    needs: Object.entries(p.needs).filter(([id]) => known.has(id)),
    ...(p.books && { books: p.books }),
    maps: [...new Set(p.maps.map((m) => m.split('--')[0]))],
  })),
}));
writeFileSync('packages/border/src/data/mind.json', `${JSON.stringify(out, null, 1)}\n`);
console.log(out.map((f) => `${f.id} ${f.subjects.length}`).join('\n'));
