import { Cut, ease, Globe, mix, type Pen, partLog, Rings } from '@hkp/engine';
import { around } from '../_shared/around.ts';
import { crescent, shifted } from '../_shared/edge.ts';
import { type Colours, coloursOf } from './colours.ts';
import type { Basin, Craters } from './data.ts';
import { Marks, OPENS } from './marks.ts';
import { Plains } from './plains.ts';
import { pose } from './pose.ts';
import { drawRays, drawThrown } from './rays.ts';
import { drawNight } from './shade.ts';
import type { MoonView } from './view.ts';
import { drawVisits } from './visits.ts';
import { drawCrust, drawCurrents, drawRubble, grown } from './young.ts';

const globe = new Globe();
const plains = new Plains(globe);
const patch = new Cut(globe);
const pool = new Rings();

/** When the crust had closed, as the story has it. */
const CLOSED = 4.43e9;

export function draw(pen: Pen, view: MoonView): void {
  const { now, seconds, hand, presence, px } = view;
  if (presence <= 0) return;
  const colours = coloursOf(pen.inks);
  const size = 0.5 * presence ** 0.7 * grown(now.gathered);
  pose(globe, hand, view, size);
  const gathering = now.gathered < 1;
  if (gathering) drawRubble(pen, 'behind', presence, now.gathered, seconds, size, colours);
  if (size * px >= 0.3) drawBall(pen, view, size, colours);
  if (gathering) drawRubble(pen, 'before', presence, now.gathered, seconds, size, colours);
}

/** The Moon itself, however large it is by now. */
function drawBall(pen: Pen, view: MoonView, size: number, colours: Colours): void {
  const { now, seconds, px } = view;
  pen.clear(globe.outline);
  // the wash is laid a little out of register, and leaves a crescent of paper towards the light
  shifted(pen, globe, 0.04 * size, 0.036 * size, now.crust < 1 ? colours.hot : colours.high);
  if (now.crust < 1) {
    const gap = mix(2.8, 5.4, partLog(px, 60, 1600)) / px;
    drawCurrents(pen, globe, now.molten, gap, seconds);
  }
  drawCrust(pen, globe, patch, now.crust, ease(CLOSED - view.ago, 0, 2.2e8), colours);
  drawGround(pen, view, colours);
  drawNight(pen, size, 1 - ease(now.molten, 0.1, 0.7));
  drawVisits(pen, globe, view.ago);
  // the outline is heavier on the side that is turned from the light, and in chalk on the side that is turned to it
  const heavy = 0.0045 * (pen.inks.board ? -1 : 1);
  crescent(pen, globe, -heavy, -heavy * 0.9);
  pen.ink(globe.outline, { weight: 1.05 });
}

/** All that has happened to the crust: basins, lava, craters and their rays. */
function drawGround(pen: Pen, { now, ago, px, data }: MoonView, colours: Colours): void {
  const { craters, basins, seas, amounts } = data;
  if (now.crust <= 0 || ago > 4.44e9) return;
  const marks = craters && basins ? marksOf(craters, basins) : undefined;
  if (marks) {
    drawPools(pen, marks.basins, ago, colours.hot);
    marks.rims.draw(pen, globe, globe.eye, marks.wideRim(ago), marks.freshRim(ago));
    if (ago > 1e9) marks.lost.draw(pen, globe, globe.eye, marks.wideLost(ago, px));
  }
  if (seas) plains.draw(pen, seas, filledAt(amounts, ago), colours);
  if (!marks) return;
  drawRays(pen, globe, marks.stars, ago, colours.ray);
  marks.craters.draw(pen, globe, globe.eye, marks.wide(ago, px), marks.fresh(ago));
  drawThrown(pen, globe, marks.basins, ago);
}

/** The floor of a new basin is molten for a while, and freezes from its edge. */
function drawPools(pen: Pen, basins: readonly Basin[], ago: number, colour: string): void {
  pool.clear();
  for (const { at, middle, reach } of basins) {
    const u = (at - ago) / OPENS;
    const wide = 0.72 * reach * ease(u, 0.08, 0.6) * (1 - ease(u, 0.9, 4));
    if (wide > 0.01) around(pool, middle, wide, 0.1, 72);
  }
  if (pool.count === 0) return;
  const cut = patch.clear().add(pool);
  cut.each((part) => pen.fill(part, pen.inks.line.ochre), 0.8 / pen.px);
  cut.each((part) => pen.fill(part, colour));
}

/** How much of the lava has come, from the share of the Moon that the plains cover. */
function filledAt(amounts: MoonView['data']['amounts'], ago: number): number {
  const line = amounts?.maria?.line;
  if (!line) return 1 - ease(ago, 1.2e9, 3.9e9);
  return Math.min(1, line.at(ago) / line.at(0));
}

let last: { craters: Craters; basins: readonly Basin[]; marks: Marks } | undefined;
function marksOf(craters: Craters, basins: readonly Basin[]): Marks {
  if (last?.craters !== craters || last.basins !== basins) {
    last = { craters, basins, marks: new Marks(craters, basins) };
  }
  return last.marks;
}
