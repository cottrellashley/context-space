import type { Id, Knowledge, Plate } from './types.ts';

/** How many connections there are between two of a kind. It is the same asked either way round. */
export interface Ties {
  plates(a: Id, b: Id): number;
  /** Between the plates of one field and the plates of another. A field and itself are the connections within it. */
  fields(a: Id, b: Id): number;
}

/**
 * Count what the plates have to do with each other. A plate that needs another is one connection, and so is a plate that
 * takes another deeper. Counting is done once, and after that it can be asked for every picture.
 */
export function tiesBetween({ plates }: Pick<Knowledge, 'plates'>): Ties {
  const between = { plates: new Map<string, number>(), fields: new Map<string, number>() };
  const pair = (a: Id, b: Id): string => (a < b ? `${a} ${b}` : `${b} ${a}`);
  const add = (counts: Map<string, number>, key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
  const others = (plate: Plate): Id[] => [...Object.keys(plate.needs), ...Object.keys(plate.deeper)];
  for (const plate of plates.values()) {
    for (const other of others(plate).flatMap((id) => plates.get(id) ?? [])) {
      add(between.plates, pair(plate.id, other.id));
      add(between.fields, pair(plate.field, other.field));
    }
  }
  return {
    plates: (a, b) => between.plates.get(pair(a, b)) ?? 0,
    fields: (a, b) => between.fields.get(pair(a, b)) ?? 0,
  };
}
