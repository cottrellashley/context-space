import { describe, expect, it } from 'vitest';
import {
  type Entry,
  LIGHT_YEAR,
  open,
  opens,
  Records,
  type State,
  strength,
  touchable,
} from '../src/index.ts';

const world = open();
const on = (id: string, s: Partial<State>): number =>
  strength(world, world.get(id)!, { object: 'earth', across: 3e6, year: 1776, stretch: 4, ...s });

describe('one rule for everything', () => {
  it('shows a star with the galaxy round it, and hides it when the galaxy is a dot', () => {
    expect(on('cygnus-x-1', { object: 'cygnus-x-1', across: 1e11, year: 2000 })).toBe(1);
    expect(on('cygnus-x-1', { object: 'galaxy', across: 1e4 * LIGHT_YEAR, year: 2000 })).toBe(1);
    expect(on('cygnus-x-1', { object: 'galaxy', across: 1e6 * LIGHT_YEAR, year: 2000 })).toBe(0);
  });
  it('shows a continent from far off and in its own time, and not in a street', () => {
    expect(on('pangaea', { across: 2e7, year: -2.5e8, stretch: 2e7 })).toBe(1);
    expect(on('pangaea', { across: 1e5, year: -2.5e8, stretch: 2e7 })).toBe(0);
    expect(on('pangaea', { across: 2e7, year: 1776 })).toBe(0);
  });
  it('shows an empire for as long as it lasts', () => {
    expect(on('british-empire', { across: 1e7 })).toBe(1);
    expect(on('british-empire', { across: 1e7, year: 1500 })).toBe(0);
  });
  it('shows a battle for a while, and never in a clock of ages', () => {
    const battle = 'battle-of-the-monongahela';
    expect(on(battle, { year: 1755.52 })).toBeGreaterThan(0.9);
    expect(on(battle, { year: 1790 })).toBe(0);
    expect(on(battle, { year: 1755.52, stretch: 1e6 })).toBe(0);
  });
  it('shows a person where the view is, and not on the other side of the world', () => {
    const view = { year: 1750, reach: 2e6 };
    expect(on('benjamin-franklin', { ...view, at: [-75, 40] })).toBe(1);
    expect(on('benjamin-franklin', { ...view, at: [105, -40] })).toBe(0);
    expect(on('benjamin-franklin', { ...view, at: [-75, 40], lens: 'animals' })).toBe(0);
  });
  it('shows an idea only through those who hold it', () => {
    const idea = 'lightning-is-electricity';
    expect(on(idea, { year: 1760 })).toBe(1);
    expect(on(idea, { year: 1700 })).toBe(0);
    expect(world.minds(world.get('benjamin-franklin')!, 1740)).toEqual([]);
    expect(world.minds(world.get('kite-experiment')!).map((e) => e.id)).toEqual([idea]);
  });
  it('keeps what is picked in sight, with all that it is tied to', () => {
    const far = { year: 1752.45, across: 5e8 };
    expect(on('kite-experiment', far)).toBe(0);
    expect(on('kite-experiment', { ...far, picked: 'benjamin-franklin' })).toBe(1);
  });
  it('shows what holds the object that is held, and not what is on another', () => {
    expect(world.within('earth')).toEqual(['earth', 'solar-system', 'galaxy', 'universe']);
    expect(on('halleys-comet', { across: 1e12 })).toBe(1);
    expect(on('boston', { object: 'solar-system' })).toBe(0);
  });
  it('lets a thing be touched when there is something to open', () => {
    expect(touchable(world.get('kite-experiment')!, 1)).toBe(true);
    expect(touchable(world.get('kite-experiment')!, 0.3)).toBe(false);
    expect(opens(world.get('boston')!)).toBe(false);
    expect(world.plain('kite-experiment')!.ties.map((t) => t.name)).toContain('Benjamin Franklin');
  });
  it('takes a type that it has never heard of', () => {
    const wreck: Entry = {
      id: 'a-wreck',
      type: 'wreck',
      name: 'A wreck',
      say: 'It sank.',
      when: '1700-03',
      source: 's',
      matters: { across: 1e6, over: 200 },
      where: [{ at: { on: 'earth', point: [0, 0] } }],
    };
    const w = new Records([wreck], {}, [{ id: 'wrecks', name: 'Wrecks', types: ['wreck'] }]);
    const seen = w.worth({
      object: 'earth',
      across: 5e5,
      year: 1700.2,
      stretch: 4,
      lens: 'wrecks',
      at: [1, 1],
      reach: 5e5,
    });
    expect(seen.map((x) => [x.entry.id, touchable(x.entry, x.strength)])).toEqual([['a-wreck', true]]);
  });
});
