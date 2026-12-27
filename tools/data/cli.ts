import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { metres, moment, years } from '@hkp/contract';
import { Block, lookAt, near, sayNear, sayNumber, saySpan, valueAt } from '@hkp/data';
import type { Made } from './compile.ts';
import { readFrames } from './frames.ts';
import { drafted } from './new.ts';
import { compileAll, HERE, lockOf, readLock, Writer, writeLock } from './write.ts';

const HELP = `
npm run data -- check [set]            Look for mistakes in the sets, and say what they are
npm run data -- build [--out folder]   Compile all sets, and write the lock file
npm run data -- new <set> <file>       Begin a set from a table: it reads the columns and writes a recipe
npm run data -- near <lon,lat> <date>  What lies near a place and a date
     --across "60 km"  --stretch "5 years"  --each 3
`;
const { positionals, values: options } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: '.cache/data/block' },
    across: { type: 'string', default: '60 km' },
    stretch: { type: 'string', default: '5 years' },
    each: { type: 'string', default: '3' },
  },
});
const [what, ...rest] = positionals;
const say = (text: string): void => void process.stdout.write(`${text}\n`);
const count = (n: number, one: string, many = `${one}s`): string =>
  `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;

/** What went wrong with a set, and what a person should know of it even if nothing did. */
function look(made: Made, leaves: Readonly<Record<string, string>> = {}): readonly string[] {
  const { rows, left, proofs } = made.report;
  say(
    `${made.id}: ${count(rows, 'row')}, ${count(made.about.records, 'record')}, ${count(made.about.pieces, 'piece')}`,
  );
  const wrong: string[] = [];
  for (const [why, { count: n, first }] of Object.entries(left)) {
    const known = leaves[why];
    const text = `${count(n, 'row')} left out, ${why}. The first is ${first}.`;
    if (known) say(`  ${text} ${known}`);
    else wrong.push(`${text} Put it right, or say under "leaves" why that is as it should be.`);
  }
  for (const p of proofs) {
    const text = `${p.say}: ${sayNumber(p.found)}, and it should be ${sayNumber(p.is)}`;
    if (p.ok) say(`  ${text}. Good.`);
    else wrong.push(`${text}.`);
  }
  return wrong;
}

async function run(write: boolean, only?: string): Promise<number> {
  const writer = write ? new Writer(resolve(options.out)) : undefined;
  const [had, now] = [readLock(HERE), {} as Record<string, ReturnType<typeof lockOf>>];
  let bad = 0;
  await compileAll(
    HERE,
    async (folder, made) => {
      const wrong =
        made instanceof Error ? [`${folder.id}: ${made.message}`] : look(made, folder.recipe.leaves);
      for (const w of wrong) say(`  WRONG  ${w.replaceAll('\n', '\n         ')}`);
      bad += wrong.length;
      if (made instanceof Error) return;
      now[made.id] = lockOf(made);
      if (!write && JSON.stringify(had[made.id]) !== JSON.stringify(now[made.id])) {
        say('  It is not what lock.json says. "npm run data -- build" brings that up to date.');
        if (had[made.id]) bad++;
      }
      await writer?.add(made);
    },
    only,
  );
  if (writer && !bad) {
    const { lock, bytes, files, tiles } = await writer.finish();
    writeLock(HERE, lock);
    say(
      `\n${count(files, 'file')} with ${count(tiles, 'tile')}, ${(bytes / 1e6).toFixed(1)} MB, in ${options.out}`,
    );
  }
  say(bad ? `\n${count(bad, 'thing is', 'things are')} wrong.` : '\nNothing is wrong.');
  return bad ? 1 : 0;
}

async function around(place = '', date = ''): Promise<void> {
  const [lon, lat] = place.split(',').map(Number);
  if (lat === undefined || Number.isNaN(lon! + lat)) throw new Error('Where? Write it as -74.0,40.7');
  if (!existsSync(join(options.out, 'block.json'))) throw new Error('Run "npm run data -- build" first.');
  const block = new Block(
    JSON.parse(readFileSync(join(options.out, 'block.json'), 'utf8')),
    async (file, spot) => {
      const bytes = readFileSync(join(options.out, file));
      return spot ? bytes.subarray(spot[0], spot[0] + spot[1]) : bytes;
    },
  );
  const earth = readFrames(HERE.frames).get('earth')!;
  const event = {
    in: 'earth',
    at: [lon!, lat, 0],
    across: metres(options.across),
    when: moment(date),
  } as const;
  const view = lookAt(event, earth, { stretch: years(options.stretch) });
  for (const { about, kind, best, count: n } of await near(block, earth, view, {
    each: Number(options.each),
  })) {
    say(`\n${about.name} (${count(n, kind)})`);
    for (const b of best) {
      const r = await block.record(b.pack, b.key);
      const v = valueAt(r, view.year);
      const value = v && b.sort.of ? `, ${sayNumber(v[2])}${b.sort.of.unit ?? ''} ${b.sort.of.name}` : '';
      say(`  ${r.name}${value}, ${saySpan(b.from, b.to)}. ${sayNear(b, view)}`);
    }
  }
  say(`\n${count(block.spent.requests, 'request')}, ${(block.spent.bytes / 1e3).toFixed(0)} kB`);
}

function begin(set = '', file = ''): void {
  if (!/^[a-z][a-z0-9-]*$/.test(set) || !file) throw new Error('Which set, and from which file?');
  const folder = join(HERE.sets, set);
  if (existsSync(folder)) throw new Error(`There is a set "${set}" already.`);
  const { recipe, open } = drafted(set, file);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'set.json'), `${JSON.stringify(recipe, null, 2)}\n`);
  say(`${folder}/set.json is there. Still to do:\n${open.map((o) => `  ${o}`).join('\n')}`);
}

try {
  if (what === 'check') process.exitCode = await run(false, rest[0]);
  else if (what === 'build') process.exitCode = await run(true);
  else if (what === 'near') await around(rest[0], rest[1]);
  else if (what === 'new') begin(rest[0], rest[1]);
  else say(HELP);
} catch (e) {
  say((e as Error).message);
  process.exitCode = 1;
}
