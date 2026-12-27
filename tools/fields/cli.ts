import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { metres } from '@hkp/contract';
import { sayFar, sayNumber } from '@hkp/data';
import { buildField, sweep } from './build.ts';
import { Before, readFields } from './disk.ts';
import { look } from './look.ts';
import { readFieldFolders } from './recipe.ts';

const HELP = `
npm run fields -- check                      Look for mistakes in the recipes
npm run fields -- build [field]              Build what is new, and leave alone what is there
npm run fields -- tell <field>               The levels of a field, and how far off they are
npm run fields -- look <field> <lon,lat>     Draw it from its tiles, into a picture
     --across "2000 km"  --grain "10 km"  --to look.png
     --from content/fields  --out .cache/fields/block
`;
const { positionals, values: options } = parseArgs({
  // a place in the west begins with a minus, and is not an option
  args: process.argv.slice(2).map((a) => (/^-[\d.]/.test(a) ? ` ${a}` : a)),
  allowPositionals: true,
  options: {
    from: { type: 'string', default: 'content/fields' },
    out: { type: 'string', default: '.cache/fields/block' },
    across: { type: 'string', default: '2000 km' },
    grain: { type: 'string' },
    to: { type: 'string', default: 'look.png' },
  },
});
const [what, id = '', place = ''] = positionals;
const out = resolve(options.out);
const say = (text: string): void => void process.stdout.write(`${text}\n`);

async function build(only?: string): Promise<void> {
  const all = readFieldFolders(options.from);
  const bases = all.filter((f) => !f.recipe.over && (!only || f.id === only));
  if (!bases.length)
    throw new Error(only ? `There is no field "${only}"` : `There are no fields in ${options.from}`);
  for (const base of bases) {
    // one that lies over another that lies over this one counts as well
    const over = all.filter((f) => {
      let one = f;
      while (one.recipe.over) one = all.find((o) => o.id === one.recipe.over)!;
      return f !== base && one === base;
    });
    const done = await buildField(base, over, { frames: 'content/frames', out, cache: '.cache/fields', say });
    for (const { id: layer, fresh, layer: l } of done) {
      const made = fresh ? `${sayNumber(fresh)} new tiles` : 'nothing is new';
      say(`${layer}: ${made}. It has ${sayNumber(l.tiles)} tiles, ${(l.bytes / 1e6).toFixed(1)} MB.`);
    }
  }
  sweep(out);
}

function tell(): void {
  const about = readFields(out).fields[id];
  if (!about) throw new Error(`There is no field "${id}" in ${options.out}. Build it first.`);
  say(`${about.name}. ${about.about}`);
  for (const l of about.layers)
    say(`  ${l.source.title}, ${l.source.licence}. Off by up to ${l.off} ${about.unit ?? ''}`);
  const [lines, unit] = [Before.lines(out, id), about.unit ? ` ${about.unit}` : ''];
  for (const [level, all] of [...Map.groupBy(lines, (l) => l.cell.level)].sort(([a], [b]) => a - b)) {
    const errors = all.map((l) => l.error).sort((a, b) => a - b);
    const [half, most] = [errors[errors.length >> 1]!, errors.at(-1)!].map((v) => Number(v.toPrecision(3)));
    const bytes = all.reduce((n, l) => n + l.part[2], 0) / all.length / 1e3;
    const grain = sayFar((1.6 * about.radius) / 2 ** level / 256);
    say(
      `  Level ${level}: numbers ${grain} apart, ${sayNumber(all.length)} tiles of ${bytes.toFixed(0)} kB. ` +
        `Half of them are off by no more than ${half}${unit}, and none by more than ${most}${unit}.`,
    );
  }
}

try {
  if (what === 'check') say(`${readFieldFolders(options.from).length} recipes. Nothing is wrong.`);
  else if (what === 'build') await build(id || undefined);
  else if (what === 'tell') tell();
  else if (what === 'look') {
    const about = readFields(out).fields[id];
    const [lon, lat] = place.split(',').map(Number);
    if (!about || lat === undefined) throw new Error('Which field, and where? Write the place as 30.5,-10');
    const sight = { lon: lon!, lat, across: metres(options.across), pixels: 1200 };
    const grain = options.grain ? { grain: metres(options.grain) } : {};
    writeFileSync(options.to, look(out, id, about, { ...sight, ...grain }));
    say(`${options.to} is there`);
  } else say(HELP);
} catch (e) {
  say((e as Error).message);
  process.exitCode = 1;
}
