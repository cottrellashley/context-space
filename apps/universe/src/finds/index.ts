import { clamp } from '@hkp/engine';
import { type Change, EARTH, Finder, type Found, openAtlas } from '@hkp/finder';
import { sayYear } from '@hkp/records';
import type { Guest, Shown, Stroke, View } from '../guest.ts';
import type { Name } from '../names.ts';

/**
 * Everything on the Earth that nobody wrote down here by hand: thousands of battles, cities and whatever is added next.
 * The finder says which of them matter in the view, and this draws them. It knows how to draw a type, and no record.
 */
const ATLASES = ['battles', 'cities'];
const NOW = 2026;
const finder = new Finder();

/** What the finder has to know of a view. The shorter side of the page counts, so a phone and a desk agree. */
function look(view: View) {
  const metres = view.across / view.width;
  const horizon = EARTH * Math.acos(EARTH / (EARTH + view.high));
  return {
    at: [view.lon, view.lat] as const,
    across: metres * Math.min(view.width, view.height),
    reach: Math.min(horizon * 0.92, (metres * Math.hypot(view.width, view.height)) / 2),
  };
}

let change: Change | undefined;
let felt = '';
/** How much changes in the view, worked out again when the view or what is known of it is another. */
function changes(view: View): Change {
  const v = look(view);
  const near = Math.log2(v.across);
  const step = 360 / 2 ** Math.round(24 - near + 3);
  const key = `${finder.version} ${Math.round(near * 6)} ${Math.round(v.at[0] / step)} ${Math.round(v.at[1] / step)}`;
  if (!change || key !== felt) [felt, change] = [key, finder.change(v)];
  return change;
}
/** For how many years on either side of a date there is as much to see as a person can take in at a time. */
export const stretch = (view: View, ago: number): number => changes(view).stretch(NOW - ago);

let chosen: Found | undefined;

/** How wide a city was, in metres, from how many lived in it. People lived far closer together before there were trains. */
function wideOf(people: number, year: number): number {
  const crowd = 25_000 * (5_000 / 25_000) ** clamp((year - 1800) / 180);
  return 2000 * Math.sqrt(people / crowd / Math.PI);
}
const round = (n: number): string => {
  const to = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return (Math.round(n / to) * to).toLocaleString('en-GB');
};

function say(f: Found, year: number): string {
  if (f.sort.type === 'event')
    return `${sayYear(f.from + 0.5, 'year')}. ${f.more ? `Part of: ${f.more}.` : ''}`;
  return f.size && year >= f.from ? `About ${round(f.size)} people live here.` : '';
}

/** A short line on the ground, in pixels from a point. */
function line(
  f: Found,
  view: View,
  a: readonly [number, number],
  b: readonly [number, number],
  wide: number,
): Stroke {
  const up = view.across / view.width / 111_195;
  const over = up / Math.max(0.05, Math.cos((f.at[1] * Math.PI) / 180));
  return {
    from: [f.at[0] + a[0] * over, f.at[1] + a[1] * up],
    to: [f.at[0] + b[0] * over, f.at[1] + b[1] * up],
    wide,
    dark: f.strength,
  };
}

function show(view: View): Shown {
  if (view.lens === 'land' || view.year < -4000) return {};
  const slow = stretch(view, view.ago);
  const found = finder.look({
    ...look(view),
    year: view.year,
    before: slow * 0.15,
    after: slow * 1.5,
    ...(view.running && { soon: view.year + slow * 2.5 }),
    room: view.phone ? 26 : 60,
  });
  const names: Name[] = [];
  const strokes: Stroke[] = [];
  for (const f of found) {
    const p = view.put(...f.at);
    if (!p) continue;
    const event = f.sort.type === 'event';
    if (event) {
      strokes.push(
        line(f, view, [-3.5, -3.5], [3.5, 3.5], 1.5),
        line(f, view, [-3.5, 3.5], [3.5, -3.5], 1.5),
      );
    } else {
      const real = wideOf(f.size, view.year) / (view.across / view.width);
      const wide = Math.max(3 + 2.2 * Math.sqrt(f.size / 2e5), real);
      strokes.push(line(f, view, [0, 0], [0.01, 0], Math.min(wide, 40)));
    }
    if (f.strength < 0.3) continue;
    names.push({
      key: `f ${f.id}`,
      text: f.name,
      x: p.x + 9,
      y: p.y,
      size: event ? (view.phone ? 13.5 : 14.5) : 12.5,
      rank: (event ? 4 : 3) + clamp(Math.log2(f.across / view.across) / 4, -1, 1),
      face: event ? 'italic' : 'caps',
      align: 'left',
      to: () => {
        chosen = chosen === f ? undefined : f;
      },
    });
  }
  if (chosen && !found.includes(chosen)) chosen = undefined;
  return {
    names,
    strokes,
    ...(chosen && { heading: { name: chosen.name, say: say(chosen, view.year) } }),
  };
}

export const finds: Guest = {
  wake() {
    for (const name of ATLASES) {
      openAtlas(`/atlas/${name}`).then(
        (a) => finder.add(a),
        (e) => console.warn(e),
      );
    }
  },
  show,
};
