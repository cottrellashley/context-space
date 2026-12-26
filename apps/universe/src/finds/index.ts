import { type Asset, atlasShelf, type Seen } from '@hkp/core';
import { clamp } from '@hkp/engine';
import { openAtlas } from '@hkp/finder';
import { type LonLat, looks } from '@hkp/records';
import { EDGE_ON, type Guest, type Shown, type Stroke, type View } from '../guest.ts';
import { leave, met, spot } from '../lives/index.ts';
import type { Name } from '../names.ts';
import { universe } from '../universe.ts';

/**
 * Everything that can be seen on the ground of what is held. The universe says what that is, and this draws it. It knows
 * how to draw a sort of thing, and none of the things.
 */
const ATLASES = ['battles', 'cities'];

/** How wide a city was, in metres, from how many lived in it. People lived far closer together before there were trains. */
function wideOf(people: number, year: number): number {
  const crowd = 25_000 * (5_000 / 25_000) ** clamp((year - 1800) / 180);
  return 2000 * Math.sqrt(people / crowd / Math.PI);
}
const round = (n: number): string => {
  const to = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return (Math.round(n / to) * to).toLocaleString('en-GB');
};
const say = ({ asset, size }: Seen): string =>
  [asset.say, size && `About ${round(size)} people live here.`].filter(Boolean).join(' ');

/** A short line on the ground, in pixels from a point. */
function line(
  at: LonLat,
  view: View,
  a: readonly [number, number],
  b: readonly [number, number],
  wide: number,
  dark: number,
): Stroke {
  const up = ((view.across / view.width / view.radius) * 180) / Math.PI;
  const over = up / Math.max(0.05, Math.cos((at[1] * Math.PI) / 180));
  return {
    from: [at[0] + a[0] * over, at[1] + a[1] * up],
    to: [at[0] + b[0] * over, at[1] + b[1] * up],
    wide,
    dark,
  };
}
/** What stands on the ground itself: a cross for a battle, a dot for a city that is as large as it is, and a dot. */
function mark(asset: Asset, at: LonLat, view: View, dark: number, size = 0): Stroke[] {
  if (asset.kind === 'battle') {
    return [
      line(at, view, [-3.5, -3.5], [3.5, 3.5], 1.5, dark),
      line(at, view, [-3.5, 3.5], [3.5, -3.5], 1.5, dark),
    ];
  }
  const real = size ? wideOf(size, view.year) / (view.across / view.width) : 0;
  const wide = asset.type !== 'place' ? 5 : size ? Math.max(3 + 2.2 * Math.sqrt(size / 2e5), real) : 3.5;
  return [line(at, view, [0, 0], [0.01, 0], Math.min(wide, 40), dark)];
}

function show(view: View): Shown {
  const { object, picked, track } = universe.state;
  const names: Name[] = [];
  const strokes: Stroke[] = [];
  const taken = new Map<string, number>();
  const { phone } = view;

  const put = (asset: Asset, at: LonLat, s: Pick<Seen, 'strength' | 'size' | 'touch'>, first: boolean) => {
    const p = view.put(at[0], at[1]);
    if (!p) return;
    const { id } = asset;
    const look = looks[asset.type] ?? {};
    const mine = id === track;
    if (id === picked && !mine) strokes.push(spot(at, 17, 'hi'));
    if (!mine) strokes.push(...mark(asset, at, view, s.strength, s.size));
    if (s.strength < 0.35 || (p.face < EDGE_ON && !mine && id !== picked)) return;
    // those at the same place stand under each other, and a crowd is not a list
    const key = `${Math.round(p.x / 24)} ${Math.round(p.y / 24)}`;
    const n = asset.imported ? 0 : (taken.get(key) ?? 0);
    if (n > (first ? 6 : 3)) return;
    if (!asset.imported) taken.set(key, n + 1);
    const face = look.face ?? 'italic';
    let size = face === 'italic' ? (phone ? 14.5 : 16) : asset.type === 'place' ? 13 : phone ? 15 : 17;
    if (asset.imported) size -= asset.type === 'place' ? 0.5 : 1.5;
    // of what came in with many others the most important comes first
    const known = asset.imported
      ? (look.rank ?? 9) / 4 + clamp(Math.log2(asset.across / view.across) / 4, -1, 1)
      : (look.rank ?? 9) - n;
    names.push({
      key: `r ${id}`,
      text: asset.name,
      x: p.x + (asset.imported ? 9 : 12),
      y: p.y + (n ? 4 + n * (phone ? 23 : 20) : 0) - (n ? 0 : 1),
      size: mine ? size + 2 : size,
      rank: mine ? 1000 : id === picked ? 600 : first ? 500 - n : known,
      face,
      align: 'left',
      ...(s.touch && { to: () => touch(id, !!look.touch) }),
    });
  };
  for (const [id, at] of met) {
    const asset = universe.asset(id);
    if (asset) put(asset, at, { strength: 1, touch: true }, true);
  }
  let here: Seen | undefined;
  for (const s of universe.seen) {
    if (s.id === picked) here = s;
    // what lives on the Earth is not drawn on the Moon, though the Moon is part of the Earth's surroundings
    const ours = s.asset.on === undefined || s.asset.on === object;
    if (s.at && ours && !met.has(s.id) && !looks[s.asset.type]?.drawn) put(s.asset, s.at, s, false);
  }
  return { names, strokes, ...(here && { heading: { name: here.asset.name, say: say(here) } }) };
}
/** Goes to what a touch leads to. A place is only told about, and a second touch lets go. */
function touch(id: string, goes: boolean): void {
  const { picked, track } = universe.state;
  if (id === track) leave();
  else if (goes) universe.visit(id);
  else universe.pick(id === picked ? null : id);
}

export const finds: Guest = {
  wake() {
    for (const name of ATLASES) {
      openAtlas(`/atlas/${name}`).then(
        (a) => universe.add(atlasShelf('earth', a, universe.finder('earth'))),
        (e) => console.warn(e),
      );
    }
  },
  show,
};
