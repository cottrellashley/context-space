import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { hashOf, tableOf } from './rows.ts';
import type { Row } from './sums.ts';
import { HERE } from './write.ts';

/** What a column is probably for, by what people tend to call it. The first name that fits is taken. */
const LIKELY: Readonly<Record<string, readonly RegExp[]>> = {
  id: [/^(q?id|code|key|gid|uuid|fips|geoid|wikidata)$/i, /(_id|id)$/i],
  name: [/^(name|label|title|place|town|city)$/i, /name|label|title/i],
  lon: [/^(lon|lng|long|longitude|x)$/i, /lon/i],
  lat: [/^(lat|latitude|y)$/i, /lat/i],
  when: [/^(date|year|when|time)$/i, /year|date/i],
  from: [/^(start|from|begin|birth)/i],
  to: [/^(end|to|until|death)/i],
  value: [/^(value|count|total|number|n|population|pop)$/i],
};
/** A file up to this size is kept with its recipe. A larger one is fetched. */
const MOST = 1_000_000;

/** A recipe to begin with, made by looking at the names of the columns, and a list of what a person has to add. */
export function drafted(
  set: string,
  file: string,
): { readonly recipe: object; readonly open: readonly string[] } {
  const bytes = readFileSync(file);
  const { columns, rows } = tableOf(bytes, basename(file));
  const find = (what: string): string | undefined => {
    for (const like of LIKELY[what]!) {
      const at = columns.find((c) => like.test(c));
      if (at) return at;
    }
    return undefined;
  };
  const put = (c: string | undefined): string => (c ? `{${c}}` : '');
  const [first] = rows as Iterable<{ row: Row; shape?: unknown }>;
  const [lon, lat, when, from, to, value] = ['lon', 'lat', 'when', 'from', 'to', 'value'].map(find);
  const open = [
    'name, about: say what it is in plain words.',
    'source: where it is from, by whom, and under which licence.',
    'subjects, thing.kind: words from content/data/words.json. Add one there if there is none that fits.',
  ];
  const small = statSync(file).size <= MOST;
  if (small) {
    const folder = join(HERE.sets, set);
    mkdirSync(folder, { recursive: true });
    copyFileSync(file, join(folder, basename(file)));
  } else open.push('rows.fetch: the address of the file. It is too large to keep here.');
  if (!lon || !lat)
    open.push(
      'thing.where: no column looks like a longitude and a latitude. Name a place, such as "us-borders/{fips}".',
    );
  if (!when && !from) open.push('thing.when: no column looks like a date.');
  return {
    open,
    recipe: {
      format: 'set@1',
      ...{ name: '', about: '', subjects: [] },
      source: {
        title: '',
        by: '',
        url: 'https://',
        licence: '',
        read: new Date().toISOString().slice(0, 10),
      },
      rows: small ? { file: basename(file) } : { fetch: 'https://', sha256: hashOf(bytes) },
      thing: {
        ...{ id: put(find('id') ?? find('name')), kind: '', name: put(find('name') ?? find('id')) },
        where: lon && lat ? { lon: put(lon), lat: put(lat) } : first?.shape ? { outline: true } : '',
        when: from && to ? { from: put(from), to: put(to) } : put(when ?? from),
        ...(value && { counts: { of: '', is: put(value) } }),
      },
    },
  };
}
