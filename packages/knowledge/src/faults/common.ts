import type { Id } from '../types.ts';

/** Anything that knows which ids there are: a map, or a set. */
export interface There {
  has(id: Id): boolean;
}

/** Those that are named and are not there. */
export const missing = (ids: Iterable<Id>, there: There): Id[] =>
  [...new Set(ids)].filter((id) => !there.has(id));

/** Those that are in a list more than once. */
export const twice = (ids: readonly Id[]): Id[] => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];

/** An order may name only what belongs there, and each of them once. */
export function* disorder(where: string, order: readonly Id[], belongs: There): Iterable<string> {
  for (const id of missing(order, belongs)) yield `${where} orders ${id}, which does not belong there`;
  for (const id of twice(order)) yield `${where} orders ${id} twice`;
}

/** The ways by which a thing leans on itself in the end: `a, b, c` when a leans on b, b on c, and c on a. */
export function rings(ids: Iterable<Id>, leansOn: (id: Id) => readonly Id[]): string[] {
  const done = new Set<Id>();
  const found: string[] = [];
  const follow = (id: Id, way: readonly Id[]): void => {
    if (way.includes(id)) found.push(way.slice(way.indexOf(id)).join(', '));
    else if (!done.has(id)) {
      for (const next of leansOn(id)) follow(next, [...way, id]);
      done.add(id);
    }
  };
  for (const id of ids) follow(id, []);
  return found;
}
