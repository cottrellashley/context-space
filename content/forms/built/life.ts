import { type MomentText, moment, yearOf } from '@hkp/contract';
import type { Life } from './yard.ts';

/**
 * How one model changes through its life. `life.csv` has a line for each part, or for many parts whose names begin the
 * same way:
 *
 *     part,from,until,again,sure,note
 *     wall*,444 BC,,,measured,
 *     roof*,441 BC,1676,,guess,It was gone when George Wheler came
 *     column 4,444 BC,1825,1958,measured,Put up again
 *
 * `from` is when it came, `until` when it went, and `again` when it was put back. A part with no `until` is there still.
 */
export interface Line {
  part: string;
  from: number;
  until?: number;
  again?: number;
  sure: string;
  note: string;
}

export const COLUMNS = ['part', 'from', 'until', 'again', 'sure', 'note'] as const;

/** One line of a table, in which a cell with a comma in it stands between quotation marks. */
const cells = (line: string): string[] =>
  [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)]
    .map((m) => m[1]!.trim().replace(/^"|"$/g, '').replace(/""/g, '"'))
    .slice(0, line.length === 0 ? 0 : undefined);

const yearIn = (text: string, where: string): number => {
  try {
    const plain: MomentText = /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : text;
    return yearOf(moment(plain));
  } catch {
    throw new Error(`${where}: "${text}" is not a year. Write 1650, 444 BC or 1825-06.`);
  }
};

export function lives(text: string): Line[] {
  const rows = text.split(/\r?\n/).filter((r) => r.trim() !== '');
  const head = cells(rows[0] ?? '').filter((c) => c !== '');
  const missing = ['part', 'from'].filter((c) => !head.includes(c));
  if (missing.length > 0)
    throw new Error(`life.csv needs a first line with the names of its columns: ${COLUMNS.join(',')}.`);
  return rows.slice(1).map((r, i) => {
    const c = cells(r);
    const of = (name: string) => c[head.indexOf(name)] ?? '';
    const where = `life.csv, line ${i + 2}`;
    const line: Line = {
      part: of('part'),
      from: yearIn(of('from'), where),
      sure: of('sure'),
      note: of('note'),
    };
    if (of('until')) line.until = yearIn(of('until'), where);
    if (of('again')) line.again = yearIn(of('again'), where);
    return line;
  });
}

/** The line that speaks for a part. The first that fits counts, so single parts stand above whole groups. */
export const lineFor = (lines: readonly Line[], name: string): Line | undefined =>
  lines.find((l) => (l.part.endsWith('*') ? name.startsWith(l.part.slice(0, -1)) : l.part === name));

export const lifeFrom = (l: Line): Life => ({
  set: l.from,
  ...(l.until !== undefined && { gone: l.until }),
  ...(l.again !== undefined && { back: l.again }),
});
