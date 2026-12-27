import { seeded, TAU } from '@hkp/engine';
import { el } from '../el.ts';
import { link } from '../text.ts';
import type { Figure } from '../types.ts';

const W = 360;
const H = 210;
/** How far apart the slits are and how wide each is, in wavelengths, seen from a screen far away. */
const APART = 6;
const WIDE = 1.5;
const sinc = (x: number): number => (Math.abs(x) < 1e-6 ? 1 : Math.sin(x) / x);
/** How likely an electron is to land at an angle whose sine is `u`, out of one. */
export const chance = (u: number, both: boolean): number =>
  sinc((TAU / 2) * WIDE * u) ** 2 * (both ? Math.cos((TAU / 2) * APART * u) ** 2 : 1);

/** Electrons land on a screen one at a time, each at a place drawn by lot from the rule for two slits. */
export function buildup(): Figure {
  const canvas = el('canvas', 'side-screen');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Dots gather on a screen, one for each electron, and form stripes.');
  const pen = canvas.getContext('2d')!;
  const ratio = Math.min(2.5, devicePixelRatio || 1);
  canvas.width = W * ratio;
  canvas.height = H * ratio;
  pen.scale(ratio, ratio);
  const count = el('span', 'side-count');
  let both = true;
  let random = seeded(7);
  let dots: [number, number][] = [];
  let clock = 0;
  let drawn = 0;
  let ink = '';
  const again = (): void => {
    random = seeded(7);
    dots = [];
    clock = 0;
    drawn = 0;
    ink = '';
  };
  const slit = link('Close one slit', 'plain', () => {
    both = !both;
    slit.textContent = both ? 'Close one slit' : 'Open it again';
    again();
  });
  const root = el(
    'figure',
    '',
    canvas,
    el('figcaption', 'side-row', count, slit, link('Start again', 'plain', again)),
  );
  const land = (): [number, number] => {
    for (;;) {
      const x = random();
      if (random() < chance((x - 0.5) * 1.3, both)) return [x * W, random() * H];
    }
  };
  return {
    el: root,
    show({ dark, dt }) {
      clock += dt;
      // slowly at first, so that each one is seen
      const due =
        dt === 0 && dots.length === 0 ? 3000 : Math.min(6000, Math.floor(2.4 * clock + clock ** 3 * 0.9));
      while (dots.length < due) dots.push(land());
      const colour = dark ? '#eceade' : '#0e0e10';
      if (ink !== colour) {
        ink = colour;
        drawn = 0;
        pen.clearRect(0, 0, W, H);
      }
      if (drawn === dots.length) return;
      pen.fillStyle = ink;
      for (; drawn < dots.length; drawn++) {
        const [x, y] = dots[drawn]!;
        pen.beginPath();
        pen.arc(x, y, 1.05, 0, TAU);
        pen.fill();
      }
      count.textContent =
        dots.length === 1 ? '1 electron' : `${dots.length.toLocaleString('en-GB')} electrons`;
    },
  };
}
