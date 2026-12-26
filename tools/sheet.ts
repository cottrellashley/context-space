/**
 * A picture of an asset at every state of its life, for a pull request or for a look at it.
 *
 *     npm run sheet earth                  every state, on paper
 *     npm run sheet earth -- --board       on the blackboard
 *     npm run sheet earth -- --px 400 --every 3
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { library } from '@hkp/assets';
import { BOARD, PAPER, type State } from '@hkp/engine';
import { gather, middleOf, momentsOf, type Shot, sheet } from '@hkp/engine/testing';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    board: { type: 'boolean', default: false },
    px: { type: 'string', default: '180' },
    every: { type: 'string', default: '2' },
    columns: { type: 'string', default: '6' },
    out: { type: 'string', default: 'test-output' },
  },
});
const all = library();
const ids = positionals.length > 0 ? positionals : all.ids;
const px = Number(values.px);
const inks = values.board ? BOARD : PAPER;
mkdirSync(values.out, { recursive: true });

for (const id of ids) {
  const asset = await all.load(id);
  const moments = momentsOf(asset, Number(values.every));
  await gather(
    asset,
    moments.map((ago) => ({ ago, px })),
  );
  const common = { px, inks, dpr: 2, seconds: 2 };
  const { complexity } = (asset.facts.changes ?? {}) as { complexity?: readonly State[] };
  const shots: (Shot & { label?: string })[] = [
    ...moments.map((ago) => ({ ...common, ago })),
    ...(complexity
      ? [0, 0.25, 0.5, 0.75, 1].map((c) => ({
          ...common,
          ago: middleOf(asset),
          complexity: c,
          label: `complexity ${c}`,
        }))
      : []),
    ...[16, 32, 64, 128, 256].map((size) => ({
      ...common,
      ago: middleOf(asset),
      px: size,
      label: `${size} px`,
    })),
  ];
  const picture = await sheet(asset, shots, { columns: Number(values.columns), library: all });
  const path = `${values.out}/${id}${values.board ? '-board' : ''}.png`;
  writeFileSync(path, await picture.encode('png'));
  console.log(`${path}  ${shots.length} pictures`);
}
