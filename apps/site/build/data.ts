import { type Book, type Idea, type IdeaMap, type Knowledge, partsOf, type Text } from '@hkp/knowledge';
import { drawn, nameOf } from './map.ts';

const node = (idea: Idea) => ({
  id: idea.id,
  title: idea.name,
  region: idea.part,
  short: idea.say,
  needs: idea.needs,
  keywords: idea.keywords,
  feeds: idea.usedIn,
  plan: idea.plan,
  books: (idea.books ?? []).map(({ book, chapter, why }) => ({ book, n: String(chapter), why })),
});

/** The sheet of a map, once there is something on it. */
function sheet({ size, parts }: IdeaMap, ideas: readonly Idea[]) {
  if (!size || !ideas.length) return {};
  const { arrows, streams } = drawn(size, ideas);
  return {
    w: size[0],
    h: size[1],
    nodes: Object.fromEntries(
      ideas.map(({ id, place }) => {
        const name = nameOf(place);
        const [x, y] = place.at;
        return [id, { x, y, lines: name.lines, ax: name.anchor, lx: name.x, ly: name.y }];
      }),
    ),
    parts: Object.fromEntries(parts.map(({ id, at: [x, y] }) => [id, { x, y, anchor: 'start' }])),
    edges: arrows.map(({ from, to, line, head }) => ({ from, to, d: line, h: head })),
    streams: streams.map(({ line, head = null }) => ({ d: line, h: head })),
  };
}

const text = (it: Text) => ({
  key: it.id,
  arxiv: it.arxiv ?? null,
  title: it.title,
  authors: it.by,
  year: it.year,
  pages: it.pages,
  url: it.url,
  pdf_url: it.pdf ?? null,
  level: it.level,
  approach: it.approach,
  best_for: it.best,
  note: it.note,
  parts: it.files?.map((file) => ({
    title: file.title,
    pdf_url: file.url,
    first_page: file.from,
    pages: file.pages,
  })),
  toc: it.contents.map(({ number = '', title, page }) => ({ num: number, title, page })),
  short: it.short,
});

function book({ title, edition, publisher, year, by, url, chapters }: Book) {
  const list = chapters.map(({ number, title, page, url, ideas = [], notes }) => ({
    num: number,
    title,
    page,
    url,
    nodes: ideas,
    notes: notes && { key: notes.text, page: notes.page },
  }));
  // what can be watched is a course, and is told by its lectures
  return url
    ? { title, lecturer: by, playlist: url, lectures: list }
    : { title, edition, publisher, year, chapters: list };
}

/**
 * `data.json`: the maps with what is on them, the ways through them, the library and the books, under the names that the older
 * site has for them. There an idea is a node, a part of a map is a region, and a map is a plate.
 */
export function dataOf(knowledge: Knowledge) {
  const { maps, routes, library, books } = knowledge;
  const ideas = [...knowledge.ideas.values()];
  const parts = partsOf(knowledge);
  return {
    regions: [...parts.values()].map(({ map, part: { id, name, say, order } }) => ({
      id,
      name,
      blurb: say,
      plate: map.id,
      order,
    })),
    nodes: ideas.map(node),
    routes: [...routes.values()].map(({ id, name, say, ideas }) => ({ id, name, blurb: say, nodes: ideas })),
    library: {
      items: [...library.values()].map(text),
      readings: Object.fromEntries(
        ideas.flatMap(({ id, reading }) =>
          reading
            ? [[id, reading.map(({ text, where, page, why }) => ({ key: text, where, page, why }))]]
            : [],
        ),
      ),
    },
    books: Object.fromEntries([...books.values()].map((it) => [it.id, book(it)])),
    plates: [...maps.values()].map((map) => ({
      id: map.id,
      name: map.name,
      short: map.short,
      blurb: map.say,
      where: map.where,
      to_come: map.coming.map(({ name, from }) => ({ title: name, from: Object.entries(from) })),
      leans: map.leans,
      ...sheet(
        map,
        ideas.filter((idea) => parts.get(idea.part)?.map === map),
      ),
    })),
    // names that a map had before, so that their addresses go on working
    old_plates: Object.fromEntries(
      [...maps.values()].flatMap(({ id, was = [] }) => was.map((old) => [old, id])),
    ),
  };
}
