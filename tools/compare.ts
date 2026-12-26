/**
 * An asset beside the drawing of the older site that it takes the place of. This goes when the last of them has moved.
 *
 *     node tools/compare.ts stone                    the asset and the drawing have the same name
 *     node tools/compare.ts pendulum-clock=pendulum  they do not
 *
 * In the picture the older one is above and the asset is below: small, middling and large, whole and half there, and then
 * on the blackboard.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { library } from '@hkp/assets';
import { BOARD, ease, entry, type Inks, Library, mixInk, PAPER } from '@hkp/engine';
import { difference, shoot } from '@hkp/engine/testing';
import { createCanvas } from '@napi-rs/canvas';

type Old = Record<string, (c: unknown, s: number, t: number, inks: unknown, much: number) => void>;

const text = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const start = text.indexOf('const things = (() => {');
const end = text.indexOf('\n})();', start) + 6;
const old = new Function(`${text.slice(start, end)}\nreturn things;`)() as Old;
const page = readFileSync(new URL('../public/studies.html', import.meta.url), 'utf8');
const { geo, extents } = JSON.parse(/id="s-data">(.*?)<\/script>/s.exec(page)![1]!);

/** The colours as the older drawings ask for them, with the wash only as far on as it would be. */
function coloured(inks: Inks, much: number) {
  const on = ease(much, 0.5, 1);
  const tone = Object.fromEntries(
    Object.entries(inks.tone).map(([name, colour]) => [name, mixInk(inks.paper, colour, on)]),
  );
  return { paper: inks.paper, hi: inks.hi, ...inks.line, ...inks.face, person: inks.line.ink, tone, geo };
}

/** Long enough that nothing lingers on its account. In years. */
const LONG = 1e6;
const MARGIN = 0.15;
const SECONDS = 2;
const views = [
  { px: 40, much: 1, inks: PAPER },
  { px: 110, much: 1, inks: PAPER },
  { px: 300, much: 1, inks: PAPER },
  { px: 200, much: 0.4, inks: PAPER },
  { px: 200, much: 0.75, inks: PAPER },
  { px: 200, much: 1, inks: BOARD },
];
const all = library();
mkdirSync('test-output', { recursive: true });

for (const argument of process.argv.slice(2)) {
  const [id, name = id] = argument.split('=') as [string, string?];
  if (!old[name!])
    throw new Error(`The older site has no drawing called ${name}. It has: ${Object.keys(old)}`);
  const asset = await all.load(id);
  // how much of it there is follows from its life, so for this it is given one that is easy to stop at any point
  const life = { from: LONG, rise: LONG } as const;
  const { stops: _, ...facts } = asset.facts;
  const held = { form: asset.form, facts: { ...facts, place: { ...facts.place, life } } };
  const alone = new Library([
    entry(held),
    ...all.ids.filter((i) => i !== id).map((i) => ({ facts: all.facts(i), load: () => all.load(i) })),
  ]);
  const bounds = asset.facts.bounds ?? [-0.5, 0.5, -0.5, 0.5];
  const said = extents[name!] as readonly number[] | undefined;
  const pictures = [];
  for (const { px, much, inks } of views) {
    let [low, high] = [0, LONG];
    const smooth = (ago: number): number => 1 - ease(ago, 0, LONG);
    for (let i = 0; i < 60; i++) {
      const middle = (low + high) / 2;
      if (smooth(middle) > much) low = middle;
      else high = middle;
    }
    const ago = much >= 1 ? 0 : low;
    const mine = await shoot(held, { px, inks, dpr: 2, margin: MARGIN, seconds: SECONDS, ago }, alone);
    const theirs = createCanvas(mine.width, mine.height);
    const c = theirs.getContext('2d');
    c.fillStyle = inks.paper;
    c.fillRect(0, 0, theirs.width, theirs.height);
    c.setTransform(2, 0, 0, 2, 2 * (MARGIN - bounds[0]) * px, 2 * (MARGIN - bounds[2]) * px);
    old[name!]!(c, px, SECONDS, coloured(inks, much), much);
    pictures.push({ theirs, mine, inks, much: difference(theirs, mine) });
  }
  const width = pictures.reduce((sum, p) => sum + p.mine.width, 0);
  const height = Math.max(...pictures.map((p) => p.mine.height));
  const canvas = createCanvas(width, height * 2);
  const c = canvas.getContext('2d');
  let x = 0;
  for (const { theirs, mine, inks } of pictures) {
    c.fillStyle = inks.paper;
    c.fillRect(x, 0, mine.width, height * 2);
    c.drawImage(theirs, x, (height - theirs.height) / 2);
    c.drawImage(mine, x, height + (height - mine.height) / 2);
    x += mine.width;
  }
  writeFileSync(`test-output/${id}-compared.png`, await canvas.encode('png'));
  const differences = pictures.map((p) => `${(p.much * 100).toFixed(2)}%`).join('  ');
  console.log(`test-output/${id}-compared.png  how different: ${differences}`);
  console.log(`  bounds here ${JSON.stringify(bounds)}, on the older site ${JSON.stringify(said)}`);
}
