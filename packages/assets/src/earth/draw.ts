import { clamp, ease, Globe, mix, type Pen } from '@hkp/engine';
import { crescent, onGlobe } from '../_shared/edge.ts';
import { lumpy, uneven } from '../_shared/lumps.ts';
import { drawAir } from './air.ts';
import { Amounts } from './amounts.ts';
import { drawBorders } from './borders.ts';
import { coloursOf } from './colours.ts';
import { Ground } from './ground.ts';
import { drawCities, drawLights } from './people.ts';
import { pose } from './pose.ts';
import { AT, Strike } from './strike.ts';
import { drawTone } from './tone.ts';
import type { EarthView } from './view.ts';
import { drawDust, drawFlung, drawThrown, grown } from './young.ts';

const globe = new Globe();
const strike = new Strike();
const ground = new Ground(globe, strike);
const amounts = new Amounts();

export function draw(pen: Pen, view: EarthView): void {
  const { ago, now, seconds, hand, presence } = view;
  if (presence <= 0) return;
  // The dust comes first, and it gathers into a ball that is not quite as large yet. At any other time the Earth grows from a
  // point when it comes into the picture.
  const gathering = now.gathered < 1;
  const size = gathering ? grown(now.gathered) : mix(0.95, 1, ease(now.strike, 0.42, 0.7)) * presence ** 0.7;
  pose(globe, hand, seconds, ago);
  amounts.set(view.data.amounts, view.span);
  const full = globe.size;
  const radius = full * size;
  const lump = gathering && globe.round > 0.5 ? uneven(size) : 0;
  globe.set(globe.turn, globe.round, radius * (1 + lump));

  const round = clamp(globe.round * 2 - 1);
  const thrown = now.ring > 0 && now.strike > 0.4 && round > 0;
  if (gathering) drawDust(pen, 'behind', presence * round, now.gathered, seconds, radius);
  if (thrown) drawThrown(pen, 'behind', now.strike, now.ring * round, seconds);

  if (now.steam > 0) drawAir(pen, globe, now.steam, now.air, seconds);

  if (radius * pen.px > 0.3) {
    const outline = lump > 0 ? lumpy(radius, lump, 0.4) : globe.outline;
    pen.clear(outline);
    if (lump > 0) pen.within(outline, () => drawBall(pen, view));
    else drawBall(pen, view);
    // the outline is heavier on the side that is turned from the light, and in chalk on the side that is turned to it
    const heavy = 0.0045 * mix(0.6, 1, clamp(globe.round)) * (pen.inks.board ? -1 : 1);
    if (lump === 0) crescent(pen, globe, -heavy, -heavy * 0.9);
    pen.ink(outline, { weight: 1.15 });
  }

  if (now.strike > 0 && now.strike < 1 && round > 0) {
    drawFlung(pen, AT[0] * radius, -AT[1] * radius, clamp((now.strike - 0.42) / 0.4));
    strike.draw(pen, now.strike, radius);
  }
  if (gathering) drawDust(pen, 'before', presence * round, now.gathered, seconds, radius);
  if (thrown) drawThrown(pen, 'before', now.strike, now.ring * round, seconds);
}

/** The ground, and the tone that is engraved over it. */
function drawBall(pen: Pen, view: EarthView): void {
  const { now, seconds, ago, data } = view;
  ground.draw(pen, view, amounts, coloursOf(pen.inks));
  if (data.borders && data.today) {
    const { borders, today } = data;
    onGlobe(pen, globe, () => drawBorders(pen, globe, borders, today, ago));
  }
  const molten = now.molten * (now.strike < 1 ? ease(now.strike, 0.5, 0.95) : 1);
  drawTone(pen, globe, molten, seconds);
  if (now.strike > 0 && now.strike < 1) strike.drawSplash(pen, globe, now.strike);
  if (data.lights) drawLights(pen, globe, data.lights, ago);
  drawCities(pen, globe, ago, ease(ago, 226, 126));
}
