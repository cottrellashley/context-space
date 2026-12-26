import type { Id } from './types.ts';

/**
 * The ids in the order that somebody wrote down, and after them the ones that it does not name, by the alphabet. So a new
 * thing has its place at once, and a list is only changed by hand to move it.
 */
export function inOrder(ids: Iterable<Id>, order: readonly Id[]): Id[] {
  const left = new Set([...ids].sort());
  return [...order.filter((id) => left.delete(id)), ...left];
}
