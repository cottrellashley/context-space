import { type Ago, clamp, ease, type Globe, mix, once, type Pen, partLog, seeded, TAU } from '@hkp/engine';
import { type Compass, compass, streak } from '../_shared/streak.ts';
import type { Basin } from './data.ts';
import { bright, OPENS, type Star } from './marks.ts';

/** The bright dust that a young crater has thrown out. It lies over the plains and the high ground alike. */
export function drawRays(pen: Pen, globe: Globe, stars: readonly Star[], ago: Ago, colour: string): void {
  const { px } = pen;
  const near = 1.2 * partLog(px, 45, 900);
  const least = mix(0.42, 0.55, partLog(px, 60, 600)) / px;
  for (const { from, at, takes, rays } of stars) {
    const years = at - ago;
    const left = bright(years);
    if (years <= 0 || left <= 0) continue;
    const out = 1 - (1 - clamp(years / takes)) ** 2;
    pen.fill((to) => {
      for (const ray of rays) {
        const shown = ease(near - ray.fine, 0, 0.18) * left;
        if (shown <= 0.02) continue;
        const end = ray.from + (ray.end - ray.from) * out * shown;
        streak(to, globe, from, ray.way, ray.from, end, Math.max(least, ray.wide * globe.size * 0.5));
      }
    }, colour);
  }
}

/** The strokes of what is thrown up when a basin opens: which way, how far, how late and how wide. */
const thrown = once(() => {
  const chance = seeded(3920);
  return Array.from({ length: 170 }, (_, i) => ({
    way: ((i + chance()) / 170) * TAU,
    far: 0.35 + 2 * chance() ** 2.2,
    late: 0.35 * chance(),
    wide: 0.6 + chance(),
  }));
});

const from = new WeakMap<Basin, Compass>();

/** What flies up and falls back while a basin opens. */
export function drawThrown(pen: Pen, globe: Globe, basins: readonly Basin[], ago: Ago): void {
  for (const basin of basins) {
    const u = (basin.at - ago) / OPENS;
    if (u <= 0 || u >= 1) continue;
    let place = from.get(basin);
    if (!place) {
      place = compass(basin.middle);
      from.set(basin, place);
    }
    const at = place;
    const rim = basin.reach * ease(u, 0, 0.5);
    pen.fill((to) => {
      for (const { way, far, late, wide } of thrown()) {
        const v = clamp((u - late) / (1 - late));
        if (v <= 0 || v >= 1) continue;
        const head = Math.min(rim * 1.02 + basin.reach * far * (1 - (1 - v) ** 2), 2.6);
        const tail = mix(rim * 1.02, head, v ** 1.5);
        streak(to, globe, at, way, tail, head, ((0.35 + 0.5 * wide) * (1 - v ** 3)) / pen.px);
      }
    });
  }
}
