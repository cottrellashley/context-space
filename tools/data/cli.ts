import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { metres, moment, years } from '@hkp/contract';
import { Block, getWith, lookAt, near, sayLeft, sayNear, sayNumber, saySpan, sayValue } from '@hkp/data';
import { listOfCopies } from './copies.ts';
import { readFrames } from './frames.ts';
import { drafted } from './new.ts';
import { readFolders } from './recipe.ts';
import { finishAll, finishRecords, type Outcome } from './shop.ts';
import { HERE, readLock, writeBlock, writeLock } from './write.ts';

const HELP = `
npm run data -- check [set]            Look for mistakes in the sets, and say what they are
npm run data -- build [--out folder]   Compile all sets, and write the lock file
npm run data -- new <set> <file>       Begin a set from a table: it reads the columns and writes a recipe
npm run data -- copies                 List the files that are fetched, for the place where we keep copies
npm run data -- near <lon,lat> <date>  What lies near a place and a date
     --across "60 km"  --stretch "5 years"  --each 3
`;
const { positionals, values: options } = parseArgs({
  // a place in the west begins with a minus, and is not an option
  args: process.argv.slice(2).map((a) => (/^-[\d.]/.test(a) ? ` ${a}` : a)),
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

/** Tells of one set, and gives back what is wrong with it. */
function look({ folder, done, wrong }: Outcome): readonly string[] {
  if (!done) return [`${folder.id}: ${wrong}`];
  const { rows, records, pieces, left } = done.locked;
  say(`${folder.id}: ${count(rows, 'row')}, ${count(records, 'record')}, ${count(pieces, 'piece')}`);
  const bad: string[] = [];
  for (const [why, { count: n, first }] of Object.entries(left)) {
    const known = folder.recipe.leaves?.[why];
    const text = `${count(n, 'row')} left out, ${why}. The first is ${first}.`;
    if (known) say(`  ${text} ${known}`);
    else bad.push(`${text} Put it right, or say under "leaves" why that is as it should be.`);
  }
  for (const p of done.proofs) {
    const text = `${p.say}: ${sayNumber(p.found)}, and elsewhere it is ${sayNumber(p.is)}`;
    if (p.ok) say(`  ${text}. That is close enough.`);
    else bad.push(`${text}.`);
  }
  return bad;
}

async function run(write: boolean, only?: string): Promise<number> {
  const [had, all] = [readLock(HERE), await finishAll(HERE, only)];
  let bad = 0;
  for (const one of all) {
    const wrong = look(one);
    for (const w of wrong) say(`  WRONG  ${w.replaceAll('\n', '\n         ')}`);
    bad += wrong.length;
    if (write || !one.done) continue;
    if (JSON.stringify(had[one.folder.id]) !== JSON.stringify(one.done.locked)) {
      say('  WRONG  It is not what lock.json says. "npm run data -- build" brings that up to date.');
      bad++;
    }
  }
  const things = only ? [] : await finishRecords(HERE);
  for (const t of things) say(`${t.id}: ${count(t.locked.records, 'thing')} written by hand`);
  if (write && !bad) {
    const done = all.map((o) => o.done!);
    const { bytes, files, tiles } = await writeBlock(resolve(options.out), [...done, ...things]);
    writeLock(HERE, Object.fromEntries(done.map((d) => [d.id, d.locked])));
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
    getWith((file) => readFileSync(join(options.out, file))),
  );
  const earth = readFrames(HERE.frames).get('earth')!;
  const event = {
    in: 'earth',
    at: [lon!, lat, 0],
    across: metres(options.across),
    when: moment(date),
  } as const;
  const view = lookAt(event, earth, { stretch: years(options.stretch) });
  const more = new Map<string, number>();
  for (const { about, kind, best, count: n } of await near(block, earth, view, {
    each: Number(options.each),
  })) {
    say(`\n${about.name} (${n.toLocaleString('en-GB')} of the kind ${kind})`);
    for (const b of best) {
      const r = await block.record(b.pack, b.key);
      const value = sayValue(b);
      say(`  ${r.name}${value && `, ${value}`}, ${saySpan(b.from, b.to)}. ${sayNear(b, view)}`);
    }
    const left = sayLeft(about);
    if (left) say(`  ${left}`);
  }
  for (const g of block.gathered(view)) more.set(g.why, (more.get(g.why) ?? 0) + g.count);
  for (const [why, n] of more)
    say(`\nUp to ${count(n, 'more is', 'more are')} ${why} to be shown in this view`);
  say(`\n${count(block.spent.parts, 'part')} of files, ${(block.spent.bytes / 1e3).toFixed(0)} kB`);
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
  else if (what === 'copies') say(listOfCopies(readFolders(HERE.sets)));
  else if (what === 'new') begin(rest[0], rest[1]);
  else say(HELP);
} catch (e) {
  say((e as Error).message);
  process.exitCode = 1;
}
