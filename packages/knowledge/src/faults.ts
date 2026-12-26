import { frontFaults, orderFaults } from './faults/front.ts';
import { ideaFaults, mapFaults, routeFaults } from './faults/ideas.ts';
import { bookFaults, textFaults } from './faults/library.ts';
import { fieldFaults, plateFaults, sourceFaults } from './faults/plates.ts';
import type { Knowledge } from './types.ts';

/** An id is part of an address, and the name of a file on every kind of machine. */
const ID = /^[a-z0-9]+([-_][a-z0-9]+)*$/;

function* idFaults({ fields, plates, sources, maps, ideas, routes, library, books }: Knowledge) {
  const kinds = { fields, plates, sources, maps, ideas, routes, library, books };
  for (const [kind, things] of Object.entries(kinds)) {
    for (const id of things.keys()) {
      if (!ID.test(id))
        yield `${kind}/${id} should be lower case letters and digits, with - or _ between them`;
    }
  }
}

function* strayFaults({ strays }: Knowledge) {
  for (const path of strays) {
    const lesson = /^ideas\/([^/]+)\/lesson\.html$/.exec(path);
    yield lesson ? `ideas/${lesson[1]} has a lesson and no idea.json` : `${path} belongs to nothing`;
  }
}

/**
 * Everything in `content/` that does not fit together, one sentence for each. That everything named is there, that nothing
 * leans on itself by a long way round, and the rest of what a page takes for granted.
 */
export const faultsOf = (knowledge: Knowledge): string[] =>
  [
    strayFaults,
    idFaults,
    orderFaults,
    fieldFaults,
    plateFaults,
    sourceFaults,
    mapFaults,
    ideaFaults,
    routeFaults,
    textFaults,
    bookFaults,
    frontFaults,
  ].flatMap((faults) => [...faults(knowledge)]);
