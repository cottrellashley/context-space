import { clamp, seeded, TAU } from '@hkp/engine';
import type { Figure } from '../types.ts';
import { svg } from './draw.ts';

type P = readonly [number, number];
const KITE: P = [262, 98];
const KEY: P = [118, 196];
const HAND: P = [66, 214];
/** The wet string sags between the kite and the key. */
const on = (s: number): P => {
  const u = 1 - s;
  const mid: P = [176, 186];
  return [
    u * u * (KITE[0] - 6) + 2 * u * s * mid[0] + s * s * KEY[0],
    u * u * (KITE[1] + 34) + 2 * u * s * mid[1] + s * s * KEY[1],
  ];
};
const text = (x: number, y: number, words: string, its = {}): SVGElement =>
  svg('text', { x, y, ...its }, words);
const path = (d: string, its: Readonly<Record<string, string | number>> = {}): SVGElement =>
  svg('path', { d, ...its });

/**
 * The kite, the wet string, the key and the dry ribbon. Charge comes down the string and gathers at the key, and the
 * loose threads stand up as it does. A touch on the key takes it away as a spark, and then it gathers again.
 */
export function kite(): Figure {
  const random = seeded(5);
  const cloud = Array.from({ length: 62 }, () => {
    const [x, y] = [4 + random() * 318, 8 + random() * 26];
    const l = 16 + random() * 44;
    return `M${x.toFixed(0)} ${y.toFixed(0)}q${(l / 2).toFixed(0)} ${(-5 - random() * 6).toFixed(0)} ${l.toFixed(0)} 0`;
  }).join('');
  const rain = Array.from({ length: 58 }, () => {
    const [x, y] = [96 + random() * 270, 50 + random() * 186];
    return `M${x.toFixed(0)} ${y.toFixed(0)}l-3 11`;
  }).join('');
  const threads = Array.from({ length: 46 }, (_, i) => {
    const s = 0.12 + (0.86 * i) / 46;
    return { s, side: i % 2 ? 1 : -1, long: 5 + 5 * random(), el: path('', { class: 'side-fine' }) };
  });
  const charges = Array.from({ length: 13 }, (_, i) => ({
    s: i / 13,
    el: svg('circle', { r: 2.1, class: 'side-charge' }),
  }));
  const gathered = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * TAU;
    return svg('circle', {
      r: 1.9,
      cx: KEY[0] + Math.cos(a) * 13,
      cy: KEY[1] + 9 + Math.sin(a) * 15,
      class: 'side-charge',
    });
  });
  const spark = path('', { class: 'side-spark' });
  const key = svg(
    'g',
    { class: 'side-key', role: 'button', tabindex: 0, 'aria-label': 'Touch the key' },
    svg('circle', { cx: KEY[0], cy: KEY[1] + 8, r: 26, fill: 'transparent' }),
    svg('circle', { cx: KEY[0], cy: KEY[1] + 3, r: 5, class: 'side-line' }),
    path(`M${KEY[0]} ${KEY[1] + 8}v15m0 -1h6m-6 -5h5`, { class: 'side-line side-thick' }),
  );
  const [x, y] = KITE;
  const el = svg(
    'svg',
    {
      viewBox: '0 0 376 266',
      class: 'side-kite',
      role: 'img',
      'aria-label': 'A kite in a storm, with a wet string down to a key and a dry ribbon into a doorway.',
    },
    path(cloud, { class: 'side-line' }),
    path(rain, { class: 'side-fine' }),
    path(`M${x} ${y - 36}v-15`, { class: 'side-line side-thick' }),
    path(`M${x} ${y - 36}L${x + 27} ${y - 6}L${x - 6} ${y + 34}L${x - 27} ${y - 8}Z`, { class: 'side-silk' }),
    path(`M${x} ${y - 36}L${x - 6} ${y + 34}M${x + 27} ${y - 6}L${x - 27} ${y - 8}`, { class: 'side-line' }),
    path(`M${on(0)[0]} ${on(0)[1]}Q176 186 ${KEY[0]} ${KEY[1]}`, { class: 'side-line side-thick' }),
    ...threads.map((t) => t.el),
    path(`M${KEY[0]} ${KEY[1]}q-24 10 ${HAND[0] - KEY[0]} ${HAND[1] - KEY[1]}`, { class: 'side-ribbon' }),
    // the shed, with its doorway open to the storm
    path('M0 150L44 128L84 152M8 146V254M76 148V254M0 254H376', { class: 'side-line side-thick' }),
    path('M20 254V168H64V254', { class: 'side-line' }),
    path(
      Array.from({ length: 13 }, (_, i) => `M20 ${174 + i * 6.4}H${64 - (i < 5 || i > 7 ? 0 : 8)}`).join(''),
      { class: 'side-fine' },
    ),
    ...charges.map((c) => c.el),
    ...gathered,
    key,
    spark,
    text(x + 12, y - 38, 'pointed wire'),
    text(204, 190, 'wet hemp string'),
    text(KEY[0] + 24, KEY[1] + 18, 'key'),
    text(KEY[0] - 32, KEY[1] + 44, 'dry silk ribbon'),
  );
  let [sec, held, burst] = [0, 0, 0];
  const take = (): void => {
    if (held < 0.25) return;
    burst = 0.42;
    held = 0;
    let [a, b] = [KEY[0] + 40, KEY[1] + 40];
    let d = `M${a} ${b}`;
    for (let i = 1; i < 6; i++) {
      a = KEY[0] + 40 - i * 7 + (Math.random() - 0.5) * 9;
      b = KEY[1] + 40 - i * 5 + (Math.random() - 0.5) * 9;
      d += `L${a.toFixed(1)} ${b.toFixed(1)}`;
    }
    spark.setAttribute('d', d);
  };
  key.addEventListener('click', take);
  key.addEventListener('keydown', (e) => {
    if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') {
      e.preventDefault();
      take();
    }
  });
  const words = document.createElement('figcaption');
  words.textContent =
    'Charge gathers at the key, and the threads stand up. Touch the key to take it as a spark.';
  const figure = document.createElement('figure');
  figure.append(el, words);
  return {
    el: figure,
    show({ dt }) {
      sec += dt;
      held = clamp(held + dt / 5);
      burst = Math.max(0, burst - dt);
      spark.style.opacity = String(burst > 0 ? clamp(burst * 5) : 0);
      for (const c of charges) {
        const [cx, cy] = on((c.s + sec * 0.11) % 1);
        c.el.setAttribute('cx', cx.toFixed(1));
        c.el.setAttribute('cy', cy.toFixed(1));
      }
      gathered.forEach((g, i) => {
        g.style.opacity = String(clamp(held * 12 - i));
      });
      for (const { s, side, long, el: t } of threads) {
        const [a, b] = [on(s), on(s + 0.01)];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        // flat along the string without charge, and straight out from it when there is much
        const up = held * (0.92 + 0.08 * Math.sin(sec * 7 + s * 60));
        const [out, along] = [Math.sin(up * 1.45) * side, Math.cos(up * 1.45)];
        t.setAttribute(
          'd',
          `M${a[0].toFixed(1)} ${a[1].toFixed(1)}l${((ux * along - uy * out) * long).toFixed(1)} ${((uy * along + ux * out) * long).toFixed(1)}`,
        );
      }
    },
  };
}
