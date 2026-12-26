import { Cut, clamp, ease, type Globe, mix, mixInk, type Pen } from '@hkp/engine';
import { crescent, onGlobe, shifted } from '../_shared/edge.ts';
import { layRafts } from '../_shared/rafts.ts';
import type { Amounts } from './amounts.ts';
import { Cap } from './caps.ts';
import type { Colours } from './colours.ts';
import { Flood } from './flood.ts';
import { drawEdge, PolarIce } from './ice.ts';
import { breakCoasts, Coasts, closing, coastline, drawCoasts, unsure } from './land.ts';
import { drawNet } from './net.ts';
import { drawFirstScars, drawLaterScars } from './scars.ts';
import { Sheets } from './sheets.ts';
import { Shore } from './shore.ts';
import { Stain } from './stain.ts';
import type { Strike } from './strike.ts';
import type { EarthView } from './view.ts';
import { drawWaterlines, Lakes } from './water.ts';

/** When plants began to spread over the land, and when today's deserts came to be drawn as they are. */
const PLANTS = 4.75e8;
const DESERTS = [3e6, 1e7] as const;
/** How far out of register the wash lies that covers the globe, to the right and down. */
const WASH = [0.022, 0.019] as const;

/** Everything that lies on the globe, from the bottom of the sea to the top of the ice, but for the tone that is engraved over it. */
export class Ground {
  readonly #globe: Globe;
  readonly #coasts: Coasts;
  readonly #lakes: Lakes;
  readonly #shore = new Shore();
  readonly #flood = new Flood();
  readonly #sheets = new Sheets();
  readonly #seaIce: PolarIce;
  readonly #landIce: PolarIce;
  readonly #onSea = [new Cap(1), new Cap(-1)] as const;
  readonly #onLand = [new Cap(1), new Cap(-1)] as const;
  readonly #green = new Stain('wet');
  readonly #rust = new Stain('anywhere');
  /** Land that is told by a height and not by a coast: the ground of the first sea, and the shelves of a sea that has fallen. */
  readonly #high: Cut;
  readonly #patch: Cut;
  readonly #ice: Cut;
  readonly #cuts: readonly Cut[];
  readonly #strike: Strike;

  constructor(globe: Globe, strike: Strike) {
    this.#globe = globe;
    this.#strike = strike;
    this.#coasts = new Coasts(globe);
    this.#lakes = new Lakes(globe);
    this.#seaIce = new PolarIce(globe);
    this.#landIce = new PolarIce(globe);
    this.#high = new Cut(globe);
    this.#patch = new Cut(globe);
    this.#ice = new Cut(globe);
    this.#cuts = [
      ...this.#coasts.all,
      this.#coasts.plain,
      ...this.#lakes.cuts,
      this.#high,
      this.#patch,
      this.#ice,
    ];
  }

  draw(pen: Pen, view: EarthView, amounts: Amounts, colours: Colours): void {
    const globe = this.#globe;
    const { now, ago, px } = view;
    this.#freeze(ago, amounts);
    // from close to, the corners of the outlines would be seen
    const soft = px > 640 ? 3 / px : 0;
    for (const cut of this.#cuts) cut.soft = soft;
    // the sea is washed a little out of register, and leaves a crescent of paper towards the light
    shifted(pen, globe, ...WASH, now.flood > 0 ? colours.sea : colours.rock);
    onGlobe(pen, globe, () => {
      if (now.flood > 0) drawNet(pen, globe);
      this.#seaIce.draw(pen, this.#onSea, colours.ice);
      if (now.flood < 1) this.#first(pen, view, colours);
      this.#land(pen, view, amounts, colours);
      if (now.strike < 1) drawFirstScars(pen, globe, now.gathered, now.strike);
      if (now.crust < 1 || now.molten > 0) this.#molten(pen, view, colours);
      // nothing leaves a mark before there is a crust to leave it on
      const fallen = now.scars * ease(now.crust, 0.84, 1);
      if (now.strike >= 1 && now.flood < 1 && fallen > 0) drawLaterScars(pen, globe, fallen, now.flood);
    });
  }

  /** How far the ice has come from each pole, on the land and on the sea. */
  #freeze(ago: number, amounts: Amounts): void {
    const north = amounts.of('iceEdgeNorth', 67);
    const south = amounts.of('iceEdgeSouth', 66.5);
    const cold = clamp(-amounts.sea / 134);
    const recent = 1 - ease(ago, 6e6, 3e7);
    // the sheets of the north in the last few million years are known better, and are drawn from what is known
    this.#onLand[0].to(ago < 1e8 ? 90 : north);
    this.#onLand[1].to(south - 5.5 * recent, mix(7, 2, recent));
    if (ago < 1e8) {
      this.#onSea[0].to(mix(79, 60, cold) + 11 * ease(ago, 2.7e6, 5e6), 4);
      this.#onSea[1].to(mix(71, 62, cold) + 19 * ease(ago, 2.7e6, 1.2e7), 4);
    } else {
      // the sea freezes further from the pole than ice can lie on land, until all of it does
      const beyond = (edge: number): number => Math.min(90, edge + 10 * clamp(edge / 40));
      this.#onSea[0].to(beyond(north));
      this.#onSea[1].to(beyond(south));
    }
  }

  /** The ground that the first sea rises over. */
  #first(pen: Pen, { now, px }: EarthView, colours: Colours): void {
    const high = this.#high.clear();
    if (now.flood <= 0) return;
    const { level } = this.#flood.to(now.flood);
    if (level.all) high.fill();
    high.add(level.rings);
    if (high.empty) return;
    const line = coastline(px);
    pen.ink(this.#flood.broken(this.#globe), { weight: 1.5 });
    high.whole((all) => pen.fill(all, colours.rock), 0.3 * line);
  }

  #molten(pen: Pen, { now, px }: EarthView, colours: Colours): void {
    const globe = this.#globe;
    const melt = this.#patch;
    const spread = now.strike > 0 && now.strike < 1;
    if (now.crust >= 1 && !spread) return;
    if (spread) {
      this.#strike.lay(melt, now.strike);
      if (melt.empty) return;
      pen.fill(melt.path, colours.hot);
      return;
    }
    pen.fill(globe.outline, colours.hot);
    if (now.crust <= 0) return;
    const rafts = layRafts(this.#high, globe.eye, { much: now.crust, heavy: true });
    // the lines between the rafts close up as the last of the cracks do
    const open = 1 - ease(now.crust, 0.86, 1);
    const line = coastline(px) * open;
    const close = (1.2 / px) * (1 - open);
    rafts.each((part) => pen.fill(part), close + line, 0.8 * line);
    rafts.each((part) => pen.fill(part, mixInk(colours.crust, colours.rock, 1 - open)), close);
    // lava glows to its very edge, and the wash of cold rock leaves a crescent of paper there
    if (open < 1) crescent(pen, globe, WASH[0] * (1 - open), WASH[1] * (1 - open), pen.inks.paper);
  }

  /** The land that rides on the plates, and what lies on it. */
  #land(pen: Pen, view: EarthView, amounts: Amounts, colours: Colours): void {
    const { ago, px, data, now } = view;
    if (!data.land || ago > 4.1e9) return;
    const globe = this.#globe;
    const coasts = this.#coasts;
    const pixel = 1 / (px * globe.size);
    coasts.lay(data.land, data.today, ago, 0.6 * pixel, this.#onLand);
    const bare = data.shelves && ago < 4e6 ? this.#shore.at(data.shelves, amounts.sea) : undefined;
    const high = this.#high;
    if (bare) high.clear().add(bare);
    if (px > 420) {
      const plain = coasts.layPlain(data.land, data.today, ago, 1.2 * pixel);
      drawWaterlines(pen, bare ? [plain, high] : [plain], colours.sea, 1 - unsure(ago) / 0.46);
    }

    // everything that has an edge towards the sea is inked first, and then all of it is laid over the ink
    const close = closing(globe, px, ago);
    const line = coastline(px);
    if (bare) high.whole((all) => pen.fill(all), line, 0.7 * line);
    drawCoasts(pen, coasts, close, line);
    breakCoasts(pen, coasts, unsure(ago), close + line, colours.sea);
    const green = ago < DESERTS[0] ? 1 : this.#greenness(ago, amounts);
    const under =
      green >= 1
        ? colours.green
        : ago < PLANTS
          ? mixInk(colours.rust, colours.dry, ease(PLANTS - ago, 0, 1e8))
          : colours.rock;
    if (bare) high.whole((all) => pen.fill(all, mixInk(under, pen.inks.paper, 0.35)));
    for (const cut of [coasts.bare, coasts.half]) {
      cut.each((part) => pen.fill(part, under), close);
      if (ago >= PLANTS) this.#rust.draw(pen, cut, this.#patch, now.rust, colours.rust, close);
      else if (green < 1) this.#green.draw(pen, cut, this.#patch, green, colours.green, close);
    }
    coasts.iced.each((part) => pen.fill(part, colours.ice), close);
    if (!coasts.half.empty)
      pen.within(coasts.half.path, () => this.#landIce.draw(pen, this.#onLand, colours.ice));
    this.#recent(pen, view, amounts, colours);
  }

  /** How much of the land plants have reached. What is left at the end is given to the deserts of today. */
  #greenness(ago: number, amounts: Amounts): number {
    return mix(1, amounts.of('landPlants', ago < 3.5e8 ? 0.75 : 0), ease(ago, ...DESERTS));
  }

  /** What is only known of the last few million years. */
  #recent(pen: Pen, view: EarthView, amounts: Amounts, colours: Colours): void {
    const { ago, data } = view;
    const globe = this.#globe;
    if (data.deserts && ago < DESERTS[1]) {
      const dry = this.#patch.clear();
      dry.add(data.deserts, globe.eye, 0, data.deserts.count, 1 - ease(ago, ...DESERTS));
      pen.fill(dry.path, colours.dry);
    }
    if (!data.today || ago > 4.5e6) return;
    this.#lakes.draw(pen, data.today.lake, ago, colours.sea);
    const { ice, shelf, feet } = data.today;
    const pixel = 1 / (pen.px * globe.size);
    const much = 1 - ease(ago, 2.6e6, 4.3e6);
    const rings = data.sheets ? this.#sheets.at(data.sheets, amounts, ago) : undefined;
    const { level } = this.#sheets;
    if (rings) drawEdge(pen, globe, rings, 0.0095 / pixel, globe.eye, (corner) => level.sides[corner]!);
    if (much >= 1) drawEdge(pen, globe, feet, 0.012 / pixel);
    if (rings) {
      const sheets = this.#ice.clear().add(rings);
      if (level.all) sheets.fill();
      pen.fill(sheets.path, colours.ice);
    }
    const still = this.#ice.clear();
    still.add(ice, globe.eye, 0, ice.count, much);
    still.add(shelf, globe.eye, 0, shelf.count, much);
    still.each((part) => pen.fill(part, colours.ice));
  }
}
