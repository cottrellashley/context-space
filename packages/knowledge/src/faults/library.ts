import type { Knowledge } from '../types.ts';
import { disorder, missing, twice } from './common.ts';

export function* textFaults({ library, order }: Knowledge): Iterable<string> {
  yield* disorder('order.json in the library', order.library, library);
  for (const id of missing(library.keys(), new Set(order.library)))
    yield `library/${id} is not in order.json, and its number there is its address`;
  for (const text of library.values()) {
    const at = `library/${text.id}`;
    for (const { title, page } of text.contents) {
      if (page < 1 || page > text.pages) yield `${at} has "${title}" on page ${page} of ${text.pages}`;
    }
    let next = 1;
    for (const { title, from, pages } of text.files ?? []) {
      if (from !== next) yield `${at} has the file "${title}" from page ${from}, and not from ${next}`;
      next = from + pages;
    }
    if (text.files && next - 1 !== text.pages)
      yield `${at} has ${text.pages} pages and files for ${next - 1}`;
  }
}

export function* bookFaults({ books, ideas, library }: Knowledge): Iterable<string> {
  for (const book of books.values()) {
    const at = `books/${book.id}`;
    for (const number of twice(book.chapters.map((chapter) => String(chapter.number))))
      yield `${at} has two chapters ${number}`;
    for (const { number, ideas: own = [], notes } of book.chapters) {
      for (const id of missing(own, ideas))
        yield `${at} gives chapter ${number} to ${id}, which is not an idea`;
      if (!notes) continue;
      const pages = library.get(notes.text)?.pages;
      if (!pages) yield `${at} has notes in ${notes.text}, which is not in the library`;
      else if (notes.page < 1 || notes.page > pages)
        yield `${at} has notes on page ${notes.page} of ${notes.text}, which has ${pages}`;
    }
  }
}
