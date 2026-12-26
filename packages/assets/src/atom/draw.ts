import { clamp, ease, mix, once, type Pen, seeded, TAU, type View } from '@hkp/engine';
import { past, slow } from '../_shared/coming.ts';

/** From the nucleus to the edge of the cloud, on the page. */
const REACH = 0.555;
/** The same in the radius of a hydrogen atom, which is what the sum below is measured in. */
const EDGE = 8.6;
const NUCLEUS = 0.032;

/** A small one is drawn with so many dots. A large one has up to so many times as many, and finer. */
const FEW = 330;
const MOST = 8;
/** For how many seconds a dot stays in one place. */
const STAYS = 9;

/** The cloud of an electron, closing in on its nucleus. */
export function draw(pen: Pen, { px, seconds, presence }: View): void {
  const times = clamp((px / 110) ** 1.2, 1, MOST);
  const usual = Math.max(0.5 / px, 1 / 74 / times ** 0.7);
  const nucleus = Math.max(1.3 / px, NUCLEUS / times ** 0.2) * past(clamp(presence * 2.5));
  const wide = mix(0.6, 1, slow(presence));
  const all = places();
  // a small one has fewer dots, or it would be a smudge
  const room = ease(px, 50, 84);

  pen.fill((to) => {
    for (let i = 0; i < FEW * times * presence; i++) {
      // An electron does not go round. It is found in one place or another, so a dot goes out and one comes elsewhere.
      const turns = seconds / STAYS + i * 0.618;
      const place = all[(i + Math.floor(turns) * 97) % all.length]!;
      const since = turns % 1;
      const there = i % 5 > 2 && place.out > 0.24 ? room : 1;
      const radius = place.size * usual * there * clamp(Math.min(since, 1 - since) / 0.08);
      if (radius === 0) continue;
      const out = place.out ** wide * REACH;
      // the nucleus is drawn far too large, so that it can be seen, and what it would cover is left out
      if (out < nucleus * 1.35 + radius) continue;
      const x = Math.cos(place.angle) * out;
      const y = Math.sin(place.angle) * out;
      to.moveTo(x + radius, y);
      to.arc(x, y, radius, 0, TAU);
    }
    to.moveTo(nucleus, 0);
    to.arc(0, 0, nucleus, 0, TAU);
  });
}

interface Place {
  /** From 0 at the nucleus to 1 at the edge. */
  readonly out: number;
  readonly angle: number;
  /** 1 is a usual dot. */
  readonly size: number;
}

/**
 * Places the electron might be found in. This is a slice through hydrogen in the second of its states, which has an inner
 * cloud, a hollow, and an outer cloud. They are taken one after another so that any run of them is spread evenly.
 */
const places = once((): Place[] => {
  const random = seeded(4);
  return Array.from({ length: FEW * MOST }, (_, i) => {
    const out = farther(((i * 0.7549 + random() * 0.04) % 1) * nearer(EDGE)) / EDGE;
    const angle = (i * 0.5698 + random() * 0.04) * TAU;
    return { out, angle, size: (0.6 + random() * 0.6) * mix(0.6, 1, ease(out, 0.08, 0.35)) };
  });
});

/**
 * How often it is found nearer than q radii, as a share of all the times it is found. At q itself the chance goes as
 * (2 - q)² e^-q, there is q times as much room there in a slice, and this is what those add up to.
 */
function nearer(q: number): number {
  return 1 - (Math.exp(-q) * (q ** 3 - q ** 2 + 2 * q + 2)) / 2;
}

/** The other way about: how many radii out a share of them reaches. */
function farther(share: number): number {
  let [low, high] = [0, EDGE];
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (nearer(middle) < share) low = middle;
    else high = middle;
  }
  return low;
}
