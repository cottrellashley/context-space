import { clamp, type Pen } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { built } from '../_shared/coming.ts';
import { disc } from '../_shared/marks.ts';

/**
 * What the phone shows: a chart much like the one that the phone itself is drawn on. Seven sheets lie behind the front
 * one, each showing its upper edge. On the front sheet things come one after another, matter at the foot and what
 * minds make at the head.
 */
const SHEET = { left: -0.1591, right: 0.1679, top: -0.063, foot: 0.379 };
/** The sheets behind: how many there are, how much higher each lies than the one before it, and how much further in. */
const BEHIND = { many: 7, up: 0.0221, along: 0.0177 };
/** Where ideas are kept: a patch of wash behind them. */
const IDEAS = { x: -0.137, y: -0.0409, width: 0.1238, height: 0.1326 };

/** Everything on the chart, in the order it comes. Matter and mind are dots of ink, and what is between them is washed. */
const THINGS: readonly (readonly [x: number, y: number, colour: 'ink' | 'life' | 'sea' | 'mind'])[] = [
  [-0.1061, 0.326, 'ink'],
  [-0.0177, 0.326, 'ink'],
  [0.1238, 0.326, 'ink'],
  [-0.0442, 0.2287, 'life'],
  [0.0354, 0.2287, 'life'],
  [0.1238, 0.2199, 'sea'],
  [0.0442, 0.1271, 'mind'],
  [0.1238, 0.1271, 'mind'],
  [0.0442, 0.0342, 'mind'],
  [0.1238, 0.0431, 'mind'],
];
const RADIUS = 0.0239;

/** How many of them have come. All have at first. Then they go, the last one first, and come again more slowly. */
function many(seconds: number): number {
  const [HOLD, GO, REST, COME] = [3.4, 0.9, 0.3, 3.9];
  const t = seconds % (HOLD + GO + REST + COME);
  const gone = clamp((t - HOLD) / GO) - clamp((t - HOLD - GO - REST) / COME);
  return THINGS.length * (1 - gone);
}

/** The highest that the chart reaches, which is the edge of the last sheet, and how wide and how tall it is. */
const HIGHEST = SHEET.top - BEHIND.many * BEHIND.up;
const [WIDE, TALL] = [SHEET.right - SHEET.left, SHEET.foot - HIGHEST];
/** It is drawn to stand on a screen as tall as this, a little below the middle of it. */
const SCREEN = 0.952;

/** Draw as much of the screen as is lit, from its foot up. On a small screen the chart is small. */
export function drawScreen(
  pen: Pen,
  glass: { readonly x: number; readonly y: number; readonly width: number; readonly height: number },
  seconds: number,
  lit: number,
): void {
  const size = Math.min(1, glass.width / (1.24 * WIDE), glass.height / (1.1 * TALL));
  // where there is less room above and below it, it stands less far from the middle
  const low = ((SHEET.foot + HIGHEST) / 2) * ((glass.height - size * TALL) / (SCREEN - TALL));
  const place = {
    x: glass.x + glass.width / 2,
    y: glass.y + glass.height / 2 + low - (size * (SHEET.foot + HIGHEST)) / 2,
    size,
  };
  pen.at(place, () => built(pen, lit, () => chart(pen, many(seconds)), HIGHEST - 0.01, SHEET.foot + 0.01));
}

function chart(pen: Pen, come: number): void {
  pen.ink(
    (to) => {
      for (let i = 1; i <= BEHIND.many; i++) {
        const y = SHEET.top - i * BEHIND.up;
        to.moveTo(SHEET.left + i * BEHIND.along, y);
        to.lineTo(SHEET.right, y);
      }
    },
    { weight: 0.5, ink: 'mind' },
  );
  const sheet = box(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.foot - SHEET.top);
  pen.ink(sheet, { weight: 0.9, ink: 'mind' });

  const ideas = clamp(come - 8);
  if (ideas > 0) pen.wash(box(IDEAS.x, IDEAS.y, IDEAS.width * ideas, IDEAS.height), 'mind', { shift: 0 });
  THINGS.forEach(([x, y, colour], i) => {
    const size = clamp(come - i);
    if (size <= 0) return;
    const dot = disc(x, y, RADIUS * size);
    if (colour === 'ink' || colour === 'mind') pen.fill(dot, colour);
    else {
      pen.wash(dot, colour, { shift: 0 });
      pen.ink(dot, { weight: 0.5 });
    }
  });
}
