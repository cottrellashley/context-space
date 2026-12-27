import { spots, subjects } from '@hkp/border';
import { describe, expect, it } from 'vitest';
import { bodyFor, inMind, notesIn, placeFor } from '../src/together.ts';
import { records, universe } from '../src/universe.ts';

describe('the universe and the mind together', () => {
  it('goes to a subject in the mind, and to where it can be seen in the universe', () => {
    universe.visit(inMind('em'));
    expect(universe.state).toMatchObject({ object: 'earth', mind: { object: 'mind:em' } });
    expect(Math.floor(universe.state.year)).toBe(1752);
    expect(universe.state.mind.at).toEqual([spots.get('em')!.x, spots.get('em')!.y]);
  });
  it('goes from a thing in the universe to the subject that studies it', () => {
    universe.visit('mars');
    expect(universe.state).toMatchObject({ object: 'mars', mind: { object: 'mind:planets' } });
  });
  it('leaves the universe where it is for a subject that has no place there', () => {
    universe.visit('mars');
    universe.visit(inMind('sets'));
    expect(universe.state).toMatchObject({ object: 'mars', mind: { object: 'mind:sets' } });
  });
  it('keeps both in the link, and comes back to both', () => {
    universe.visit(inMind('em'), { shown: 'both' });
    universe.go({ mind: { at: [0.1, 0.2], across: 0.3 } });
    const { address, state } = universe;
    universe.visit('mars');
    universe.follow(address, true);
    expect(universe.state).toMatchObject({ object: 'earth', shown: 'both', picked: 'mind:em' });
    expect(universe.state.mind).toEqual(state.mind);
  });
  it('shows an idea beside its subject', () => {
    universe.visit('lightning-is-electricity', { mind: { year: 2026 } });
    expect(notesIn(universe)).toMatchObject([{ id: 'lightning-is-electricity', by: 'em', chosen: true }]);
  });
  it('knows every place and every subject that it names', () => {
    for (const id of subjects.keys()) {
      const place = placeFor(id);
      if (place) expect(bodyFor(universe, id) ?? records.get(place)?.id, id).toBe(place);
    }
    for (const e of records.all) {
      const spot = universe.mind.spot(e.id);
      if (spot) expect(subjects.has(spot.object.slice(5)), e.id).toBe(true);
    }
  });
});
