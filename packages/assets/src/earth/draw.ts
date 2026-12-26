import {
  Cut,
  clamp,
  ease,
  Globe,
  mix,
  mixInk,
  type Pen,
  partLog,
  Ruling,
  type Values,
  type View,
} from '@hkp/engine';
import { chalkAt, shadeAt } from '../_shared/light.ts';
import { Amounts } from './amounts.ts';
import { Cap } from './caps.ts';
import type { amounts, deserts, land, sheets, shelves, today } from './data.ts';
import { crescent, onGlobe, shifted } from './edge.ts';
import { drawEdge, iceIn, PolarIce } from './ice.ts';
import { Coasts, closing, coastline, drawCoasts } from './land.ts';
import { type Held, pose } from './pose.ts';
import { Sheets } from './sheets.ts';
import { Shore } from './shore.ts';
import { drawWaterlines, Lakes } from './water.ts';

type EarthView = View<
  Values,
  Held,
  {
    land: typeof land;
    today: typeof today;
    amounts: typeof amounts;
    deserts: typeof deserts;
    sheets: typeof sheets;
    shelves: typeof shelves;
  }
>;

const globe = new Globe();
const ruling = new Ruling();
const coasts = new Coasts(globe);
const lakes = new Lakes(globe);
const shore = new Shore();
const shoreCut = new Cut(globe);
const north = new Sheets();
const northCut = new Cut(globe);
const permanent = new Cut(globe);
const seaIce = new PolarIce(globe);
const landIce = new PolarIce(globe);
const onSea = [new Cap(1), new Cap(-1)] as const;
const onLand = [new Cap(1), new Cap(-1)] as const;
const now = new Amounts();
const dry = new Cut(globe);

/** From one engraved line to the next, in pixels. */
const gapOf = (px: number): number => mix(2.8, 5.4, partLog(px, 60, 1600));

export function draw(pen: Pen, view: EarthView): void {
  const { ago, px, seconds, hand, data } = view;
  pose(globe, hand, seconds, ago);
  now.set(data.amounts, view.span);
  const { board, tone, paper } = pen.inks;
  const round = clamp(globe.round);
  const ice = iceIn(pen.inks);

  // where the ice has come to, on the land and on the sea
  const edgeNorth = now.of('iceEdgeNorth', 67);
  const edgeSouth = now.of('iceEdgeSouth', 66.5);
  const { sea } = now;
  const recent = 1 - ease(ago, 6e6, 3e7);
  const cold = clamp(-sea / 134);
  onLand[0].to(ago < 1e8 ? 90 : edgeNorth);
  onLand[1].to(edgeSouth - 5.5 * recent, mix(7, 2, recent));
  const beyond = (edge: number): number => Math.min(90, edge + 10 * clamp(edge / 40));
  onSea[0].to(
    ago < 1e8 ? mix(79, 60, cold) + 11 * ease(ago, 2.7e6, 5e6) : beyond(edgeNorth),
    ago < 1e8 ? 4 : 7,
  );
  onSea[1].to(
    ago < 1e8 ? mix(71, 62, cold) + 19 * ease(ago, 2.7e6, 1.2e7) : beyond(edgeSouth),
    ago < 1e8 ? 4 : 7,
  );

  pen.clear(globe.outline);
  // the sea is washed a little out of register, and leaves a crescent of paper towards the light
  shifted(pen, globe, 0.022, 0.019, tone.sea);
  onGlobe(pen, globe, () => {
    seaIce.draw(pen, onSea);
    if (data.land) {
      const pixel = 1 / (px * globe.size);
      const ground = mixInk(tone.life, paper, 0.1);
      coasts.lay(data.land, data.today, ago, 0.6 * pixel, onLand);
      shoreCut.clear();
      const bare = data.shelves ? shore.at(data.shelves, sea) : undefined;
      if (bare) shoreCut.add(bare);
      if (px > 430) {
        const plain = coasts.layPlain(data.land, data.today, ago, 2.5 * pixel);
        drawWaterlines(pen, [plain, shoreCut], tone.sea);
      }
      const close = closing(globe, px, ago);
      const line = coastline(px);
      if (bare) shoreCut.whole((all) => pen.fill(all), line, 0.7 * line);
      drawCoasts(pen, coasts, close, line);
      if (bare) shoreCut.whole((all) => pen.fill(all, mixInk(ground, paper, 0.35)));
      coasts.bare.each((part) => pen.fill(part, ground), close);
      coasts.iced.each((part) => pen.fill(part, ice), close);
      if (!coasts.half.empty) {
        coasts.half.each((part) => pen.fill(part, ground), close);
        pen.within(coasts.half.path, () => landIce.draw(pen, onLand));
      }
      if (data.deserts) {
        dry.clear().add(data.deserts, globe.eye, 0, data.deserts.count, 1 - ease(ago, 3e6, 1e7));
        pen.fill(dry.path, board ? mixInk(tone.ochre, tone.warm, 0.55) : mixInk(paper, tone.ochre, 0.6));
      }
      if (data.today) lakes.draw(pen, data.today.lake, ago, tone.sea);
      if (data.today && ago < 4.5e6) {
        const rings = data.sheets ? north.at(data.sheets, now, ago) : undefined;
        const much = 1 - ease(ago, 2.6e6, 4.3e6);
        permanent.clear().add(data.today.ice, globe.eye, 0, data.today.ice.count, much);
        permanent.add(data.today.shelf, globe.eye, 0, data.today.shelf.count, much);
        if (rings) {
          drawEdge(pen, globe, rings, 0.0095 / pixel, globe.eye, (corner) => north.level.sides[corner]!);
          northCut.clear().add(rings);
          if (north.level.all) northCut.fill();
        }
        if (much > 0) {
          const { feet } = data.today;
          drawEdge(pen, globe, feet, 0.012 / pixel);
        }
        if (rings) pen.fill(northCut.path, ice);
        permanent.each((part) => pen.fill(part, ice));
      }
    }
    const gap = gapOf(px) / px;
    const ink = (x: number, y: number, z: number): number => mix(0.08, shadeAt(x, y, z), round);
    const chalk = (x: number, y: number, z: number): number => mix(0.1, chalkAt(x, y, z), round);
    ruling.draw(globe, { gap, px, tone: board ? chalk : ink }, (part) => pen.fill(part));
  });
  // the outline is heavier on the side that is turned from the light, and in chalk on the side that is turned to it
  const heavy = 0.0045 * mix(0.6, 1, round) * (board ? -1 : 1);
  crescent(pen, globe, -heavy, -heavy * 0.9);
  pen.ink(globe.outline, { weight: 1.15 });
}
