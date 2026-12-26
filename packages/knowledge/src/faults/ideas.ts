import { partsOf } from '../parts.ts';
import type { Idea, Knowledge } from '../types.ts';
import { disorder, missing, rings, twice } from './common.ts';

/** How wide the disc of an idea is. Two of them on one map have to be further apart than this. */
const DISC = 31;

export function* mapFaults({ maps, ideas, library, books, plates }: Knowledge): Iterable<string> {
  const all = [...ideas.values()];
  const read = new Set(
    [...plates.values()].flatMap((plate) => plate.modules.flatMap((module) => module.map ?? [])),
  );
  const places = new Set(
    [...maps.values()].flatMap((map) => map.parts.map((part) => `${map.id}--${part.id}`)),
  );
  for (const place of missing(read, places)) {
    if (!maps.has(place)) yield `a module is read on ${place}, which is not a map or a part of one`;
  }
  for (const id of twice([...maps.values()].flatMap((map) => map.parts.map((part) => part.id))))
    yield `two parts of maps are called ${id}`;

  for (const map of maps.values()) {
    const at = `maps/${map.id}`;
    for (const id of missing(map.leans, maps)) yield `${at} leans on ${id}, which is not a map`;
    for (const id of map.was ?? []) if (maps.has(id)) yield `${at} was ${id}, which is another map now`;
    for (const { name, from } of map.coming) {
      for (const id of missing(Object.keys(from), library)) {
        if (!books.has(id)) yield `${at} takes "${name}" from ${id}, which is not a text or a book`;
      }
    }
    for (const part of map.parts) {
      const own = all.filter((idea) => idea.part === part.id);
      yield* disorder(`${at} in ${part.id}`, part.order, new Set(own.map((idea) => idea.id)));
      if (!own.length) yield `${at} has nothing in ${part.id}`;
      else if (!map.size) yield `${at} has ideas and no size, so it cannot be drawn`;
      if (!read.has(map.id) && !read.has(`${map.id}--${part.id}`))
        yield `${at} has the part ${part.id}, and no module of a plate is read there`;
    }
    if (!map.parts.length && !read.has(map.id)) yield `${at} is not the map of any module`;
  }
  for (const ring of rings(maps.keys(), (id) => maps.get(id)?.leans ?? []))
    yield `maps lean on themselves: ${ring}`;
}

export function* ideaFaults(knowledge: Knowledge): Iterable<string> {
  const { ideas, library, books } = knowledge;
  const parts = partsOf(knowledge);
  const mapOf = (idea: Idea | undefined) => (idea ? parts.get(idea.part)?.map : undefined);
  for (const idea of ideas.values()) {
    const at = `ideas/${idea.id}`;
    const map = mapOf(idea);
    if (!map) yield `${at} is in ${idea.part}, which is not a part of a map`;

    for (const id of missing(idea.needs, ideas)) yield `${at} needs ${id}, which is not an idea`;
    for (const id of twice(idea.needs)) yield `${at} needs ${id} twice`;
    for (const id of missing(idea.usedIn ?? [], ideas)) yield `${at} is used in ${id}, which is not an idea`;
    for (const id of twice(idea.usedIn ?? [])) yield `${at} is used in ${id} twice`;
    for (const user of (idea.usedIn ?? []).flatMap((id) => ideas.get(id) ?? [])) {
      if (map && mapOf(user) === map) yield `${at} is used in ${user.id}, which is on the same map`;
      if (user.needs.includes(idea.id)) yield `${at} is used in ${user.id}, which needs it in any case`;
    }

    for (const { book, chapter } of idea.books ?? []) {
      if (!books.has(book)) yield `${at} cites ${book}, which is not a book`;
      else if (!books.get(book)!.chapters.some((c) => c.number === chapter))
        yield `${at} cites chapter ${chapter} of ${book}, which has none`;
    }
    for (const { text, page } of idea.reading ?? []) {
      const pages = library.get(text)?.pages;
      if (!pages) yield `${at} sends to ${text}, which is not in the library`;
      else if (page < 1 || page > pages) yield `${at} sends to page ${page} of ${text}, which has ${pages}`;
    }
    if (idea.lesson === undefined && !idea.plan) yield `${at} has no lesson, and no plan of one`;
    yield* lessonFaults(idea, knowledge);

    const [x, y] = idea.place.at;
    if (
      map?.size &&
      (x < DISC / 2 || y < DISC / 2 || x > map.size[0] - DISC / 2 || y > map.size[1] - DISC / 2)
    )
      yield `${at} is off the sheet of ${map.id}`;
    for (const other of ideas.values()) {
      const [a, b] = other.place.at;
      if (other.id > idea.id && map && mapOf(other) === map && Math.hypot(a - x, b - y) < DISC)
        yield `${at} and ideas/${other.id} are in the same place on ${map.id}`;
    }
    const arrows = idea.needs.filter((id) => map && mapOf(ideas.get(id)) === map);
    for (const id of missing(Object.keys(idea.place.bends ?? {}), new Set(arrows)))
      yield `${at} bends an arrow from ${id}, and there is none`;
  }
  for (const ring of rings(ideas.keys(), (id) => ideas.get(id)?.needs ?? []))
    yield `ideas lean on themselves: ${ring}`;
}

/** What a lesson points to: other ideas, and pages of the texts it is written from. */
function* lessonFaults({ id, lesson = '' }: Idea, { ideas, library }: Knowledge): Iterable<string> {
  const at = `ideas/${id}/lesson.html`;
  const links = [...lesson.matchAll(/href="#([^"]*)"/g)].map((link) => link[1]!.split('--')[0]!);
  for (const to of missing(links, ideas)) yield `${at} links to ${to}, which is not an idea`;
  for (const [, inside] of lesson.matchAll(/<cite\b([^>]*)>/g)) {
    const text = /data-k="([^"]*)"/.exec(inside!)?.[1] ?? 'nothing';
    const page = Number(/data-p="([^"]*)"/.exec(inside!)?.[1] ?? 1);
    const pages = library.get(text)?.pages;
    if (!pages) yield `${at} cites ${text}, which is not in the library`;
    else if (!(page >= 1 && page <= pages)) yield `${at} cites page ${page} of ${text}, which has ${pages}`;
  }
}

export function* routeFaults({ routes, ideas }: Knowledge): Iterable<string> {
  for (const route of routes.values()) {
    const at = `routes/${route.id}`;
    for (const id of missing(route.ideas, ideas)) yield `${at} goes to ${id}, which is not an idea`;
    for (const id of twice(route.ideas)) yield `${at} goes to ${id} twice`;
    for (const [i, id] of route.ideas.entries()) {
      for (const need of ideas.get(id)?.needs ?? []) {
        if (route.ideas.indexOf(need) > i) yield `${at} comes to ${id} before ${need}, which it needs`;
      }
    }
  }
}
