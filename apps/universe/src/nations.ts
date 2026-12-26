import { clamp } from '@hkp/engine';
import { type Earth, FIRST_STATE, polities } from './earth.ts';
import type { Guest } from './guest.ts';
import type { Name } from './names.ts';
import { EARTH } from './places.ts';
import { sayWhen } from './tape.ts';

const D = Math.PI / 180;
/** The states of history. Each brings its own name, its years and its land, and is named when there is room on it. */
export const nations = (earth: Earth): Guest => {
  const choose = (id: number): void => {
    earth.chosen = id === earth.chosen ? -1 : id;
  };
  earth.onwho = choose;
  return {
    seen: [{ with: ['earth'], high: [0, 6e7], lens: ['all', 'nations'] }],
    show(v) {
      const names: Name[] = [];
      const mpp = v.across / v.width;
      const far = 1 + v.high / EARTH;
      const [sin, cos] = [Math.sin(v.lat * D), Math.cos(v.lat * D)];
      for (const l of earth.labels(v.ago)) {
        const front = sin * Math.sin(l.lat * D) + cos * Math.cos(l.lat * D) * Math.cos((l.lon - v.lon) * D);
        if (front * far < 1.03 && far > 1.03) continue;
        const wide = (l.wide * 111000) / mpp;
        const text = polities[l.id]!.name;
        const tilt = clamp(front * 1.3 - 0.15, 0.2, 1);
        const size = clamp((wide * tilt * 1.35) / Math.max(7, text.length), 0, v.phone ? 21 : 27);
        if (size < 8 && Math.sqrt(l.area) * (111000 / mpp) < 44) continue;
        const p = v.put(l.lon, l.lat);
        if (!p) continue;
        names.push({
          key: `n${l.id}`,
          text,
          x: p.x,
          y: p.y,
          size: Math.max(v.phone ? 13 : 13.5, size),
          rank: Math.sqrt(l.area) * (l.id === earth.chosen ? 99 : 1),
          to: () => choose(l.id),
          spread: size > 17 ? 0.12 : 0,
        });
      }
      const c = earth.chosen >= 0 && v.ago < FIRST_STATE ? polities[earth.chosen] : undefined;
      if (!c) return { names };
      const until = c.to >= 2025 ? 'today' : sayWhen(2026 - c.to, 1);
      return {
        names,
        heading: { name: 'The Earth', say: `${c.name}, ${sayWhen(2026 - c.from, 1)} to ${until}.` },
      };
    },
    touch(v, _x, _y, spot) {
      if (spot) earth.who(spot[0], spot[1], v.ago);
      return !!spot;
    },
  };
};
