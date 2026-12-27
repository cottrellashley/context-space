import type { Asset, Shelf } from '@hkp/core';
import { clamp } from '@hkp/engine';
import { type Earth, FIRST_STATE, polities, REGIONS } from './earth.ts';
import { EDGE_ON, type Guest } from './guest.ts';
import type { Name } from './names.ts';
import { EARTH } from './places.ts';
import type { Portals } from './portals/index.ts';
import { sayWhen } from './tape.ts';
import { NOW, records, universe } from './universe.ts';

const D = Math.PI / 180;
/** Which record tells of a state of the atlas, if somebody has written one. One record can have several of them. */
const written = new Map(
  records.all.flatMap((e) =>
    (e.where ?? []).flatMap((s) =>
      typeof s.at === 'object' && 'borders' in s.at
        ? (s.at.borders ?? []).map((b) => [b, e.id] as const)
        : [],
    ),
  ),
);
/** The others are assets as well, and what is known of them is their name and their years. */
const mine = (i: number): string => `state-${polities[i]!.id}`;
const numbers = new Map(polities.map((_, i) => [mine(i), i]));
const idOf = (i: number): string => written.get(polities[i]!.id) ?? mine(i);

const years = (from: number, to: number): string =>
  `${sayWhen(NOW - from, 1)} to ${to >= 2025 ? 'today' : sayWhen(NOW - to, 1)}`;

function shelfOf(earth: Earth): Shelf {
  const asset = (id: string): Asset | undefined => {
    const p = polities[numbers.get(id) ?? -1];
    if (!p) return undefined;
    return {
      ...{ id, name: p.name, type: 'state', kind: 'state', tags: ['state'], on: 'earth' },
      ...{ from: p.from, to: p.to + 1, across: 4e7, over: 3000, links: [], imported: true },
      arrive: { year: (p.from + p.to) / 2, across: 4e6 },
      source: { title: 'Cliopatria', url: 'https://github.com/Seshat-Global-History-Databank/cliopatria' },
    };
  };
  return {
    atlases: {},
    asset,
    where(id, year) {
      const i = numbers.get(id);
      if (i === undefined) return undefined;
      const l = earth.labels(NOW - year).find((l) => l.id === i);
      return l ? [l.lon, l.lat] : REGIONS[polities[i]!.region];
    },
  };
}

/** The states of history. Each brings its own name, its years and its land, and is named when there is room on it. */
export const nations = (earth: Earth, portals: Portals): Guest => {
  const choose = (i: number): void => {
    // through the lens of a subject a state leads to the idea that it is coloured for
    if (portals.enter(i)) return;
    const id = i < 0 ? null : idOf(i);
    universe.pick(id === universe.state.picked ? null : id);
  };
  earth.onwho = choose;
  const shown = (v: { place: string; high: number; ago: number }): boolean =>
    v.place === 'earth' && v.high < 6e7 && v.ago < FIRST_STATE && (universe.shows('state') || portals.land);
  return {
    wake: () => universe.add(shelfOf(earth)),
    show(v) {
      earth.chosen = -1;
      if (!shown(v)) return {};
      const { picked } = universe.state;
      const names: Name[] = [];
      const mpp = v.across / v.width;
      const far = 1 + v.high / EARTH;
      const [sin, cos] = [Math.sin(v.lat * D), Math.cos(v.lat * D)];
      let largest = 0;
      for (const l of earth.labels(v.ago)) {
        if (picked !== undefined && idOf(l.id) === picked && l.area > largest)
          [earth.chosen, largest] = [l.id, l.area];
        const front = sin * Math.sin(l.lat * D) + cos * Math.cos(l.lat * D) * Math.cos((l.lon - v.lon) * D);
        if (front * far < 1.03 && far > 1.03) continue;
        const p = v.put(l.lon, l.lat);
        if (!p || (p.face < EDGE_ON && idOf(l.id) !== picked)) continue;
        const wide = (l.wide * 111000) / mpp;
        const text = polities[l.id]!.name;
        const tilt = clamp(front * 1.3 - 0.15, 0.2, 1);
        const size = clamp((wide * tilt * 1.35) / Math.max(7, text.length), 0, v.phone ? 21 : 27);
        if (size < 8 && Math.sqrt(l.area) * (111000 / mpp) * p.face < 44) continue;
        names.push({
          key: `n${l.id}`,
          text,
          x: p.x,
          y: p.y,
          size: Math.max(v.phone ? 13 : 13.5, size),
          rank: Math.sqrt(l.area) * (idOf(l.id) === picked ? 99 : 1),
          to: () => choose(l.id),
          spread: size > 17 ? 0.12 : 0,
        });
        const ruler = portals.ruler(l.id, v.year);
        if (ruler)
          names.push({
            ...{ key: `r${l.id}`, text: ruler, face: 'italic', size: v.phone ? 13 : 15, x: p.x },
            y: p.y + Math.max(13.5, size) * 0.5 + 11,
            rank: Math.sqrt(l.area) * 0.8,
            to: () => choose(l.id),
          });
      }
      const c = picked === undefined ? undefined : universe.asset(picked);
      if (c?.type !== 'state') return { names };
      // a state that is over is let go of
      if (v.year < c.from || v.year > c.to) universe.moved({ picked: null });
      const end = polities[numbers.get(c.id) ?? -1]?.to ?? c.to;
      const say = `${years(c.from, end)}.${c.say ? ` ${c.say}` : ''}`;
      return { names, heading: { name: c.name, say } };
    },
    touch(v, _x, _y, spot) {
      if (!spot || !shown(v)) return false;
      earth.who(spot[0], spot[1], v.ago);
      return true;
    },
  };
};
