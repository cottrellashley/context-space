import type { Folder } from './recipe.ts';
import { copyOf } from './rows.ts';

const CC = 'https://creativecommons.org';
/** Where a licence can be read. Those of Creative Commons ask that whoever passes something on says it. */
function termsOf(licence: string): string {
  const cc = /^CC-(BY|BY-SA)-(\d\.0)$/.exec(licence);
  if (cc) return `${licence}, ${CC}/licenses/${cc[1]!.toLowerCase()}/${cc[2]}/`;
  if (licence === 'CC0-1.0') return `${licence}, ${CC}/publicdomain/zero/1.0/`;
  if (licence === 'PDM-1.0') return `${licence}, in the public domain, ${CC}/publicdomain/mark/1.0/`;
  return licence;
}

/** Says what each of our copies is, whose it is, and under which licence we pass it on. It goes beside the files. */
export function listOfCopies(folders: readonly Folder[]): string {
  const parts = folders.flatMap(({ id, recipe: { source: s, rows } }) => {
    if (!('fetch' in rows)) return [];
    const of = [
      ...(s.by ? [`By: ${s.by}`] : []),
      ...[`Licence: ${termsOf(s.licence)}`, `Source: ${s.url}`],
      ...(s.version ? [`Version: ${s.version}`] : []),
      `Changed by us: ${rows.made ? `yes, \`${rows.made}\` made it from the source` : 'no'}`,
      `File: \`${copyOf(rows)}\``,
    ];
    return [`## ${id}\n\n${s.title}\n\n${of.map((o) => `- ${o}`).join('\n')}\n`];
  });
  return `These are copies of the files that some sets of data are made from. We keep them so that the sets can still be made when a source cannot be reached. They belong to the people named here, and each keeps its own licence. The name of a file is its SHA-256 hash, and a build takes no file with another hash.\n\n${parts.join('\n')}`;
}
