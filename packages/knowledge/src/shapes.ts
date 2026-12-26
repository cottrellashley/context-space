/** The shape of each kind of file in `content/`. What the words mean is said in `types.ts`. */
import {
  address,
  either,
  list,
  maybe,
  named,
  nothing,
  number,
  oneOf,
  row,
  type Shape,
  thing,
  words,
  yes,
} from './shape.ts';
import type {
  Age,
  Book,
  Chapter,
  Chart,
  Citation,
  Coming,
  Corner,
  Entry,
  Field,
  Figure,
  Idea,
  IdeaMap,
  Label,
  Laws,
  Link,
  Module,
  OnShelf,
  Order,
  Part,
  Place,
  Plate,
  Point,
  Reading,
  Route,
  Sheet,
  Source,
  Text,
  TextFile,
  Thing,
} from './types.ts';

/** What stands in the file. Its name is not written in it, because it is the name of the file. */
export type Written<T> = Omit<T, 'id'>;

const spot = row<readonly [number, number]>(number, number);
const three = row<readonly [number, number, number]>(number, number, number);
const four = row<readonly [number, number, number, number]>(number, number, number, number);
const ids = list(words);
const world = oneOf('matter', 'mind', 'maths');
const ages = row<readonly [string, string]>(words, words);

export const field: Shape<Written<Field>> = thing<Written<Field>>({
  name: words,
  short: maybe(words),
  world,
  say: words,
  door: maybe(row<readonly [string, string]>(words, words)),
  scale: words,
  complexity: words,
  time: words,
  since: number,
  hero: words,
  figures: list(
    thing<Figure>({
      draw: words,
      mark: maybe(words),
      height: spot,
      column: oneOf(0, 1),
      row: number,
      up: number,
      order: ids,
    }),
  ),
  order: ids,
  cut: words,
  why: words,
  link: maybe(thing<Link>({ name: words, url: address })),
  note: maybe(words),
  start: ids,
});

export const plate: Shape<Written<Plate>> = thing<Written<Plate>>({
  name: words,
  field: words,
  under: words,
  world: maybe(world),
  at: words,
  modules: list(thing<Module>({ name: words, holds: maybe(words), map: maybe(words) })),
  needs: named(words),
  deeper: named(words),
  books: maybe(words),
  shelf: list(thing<OnShelf>({ source: words, part: maybe(words) })),
});

export const source: Shape<Written<Source>> = thing<Written<Source>>({
  title: words,
  by: words,
  where: maybe(words),
  kind: words,
  url: address,
  open: maybe(yes),
});

/** The lesson is a file of its own, so it is not written in `idea.json`. */
export const idea: Shape<Omit<Idea, 'id' | 'lesson'>> = thing<Omit<Idea, 'id' | 'lesson'>>({
  name: words,
  say: words,
  part: words,
  needs: ids,
  usedIn: maybe(ids),
  keywords: words,
  place: thing<Place>({
    at: spot,
    lines: list(words),
    side: maybe(oneOf('above', 'left', 'right')),
    nudge: maybe(spot),
    bends: maybe(named(four)),
  }),
  plan: maybe(list(words)),
  books: maybe(list(thing<Citation>({ book: words, chapter: number, why: maybe(words) }))),
  reading: maybe(list(thing<Reading>({ text: words, where: words, page: number, why: words }))),
});

export const map: Shape<Written<IdeaMap>> = thing<Written<IdeaMap>>({
  name: words,
  short: words,
  say: words,
  where: words,
  was: maybe(ids),
  size: maybe(spot),
  parts: list(thing<Part>({ id: words, name: words, say: words, at: spot, order: ids })),
  leans: ids,
  coming: list(thing<Coming>({ name: words, from: named(words) })),
});

export const route: Shape<Written<Route>> = thing<Written<Route>>({ name: words, say: words, ideas: ids });

export const text: Shape<Written<Text>> = thing<Written<Text>>({
  title: words,
  by: list(words),
  short: words,
  year: number,
  pages: number,
  url: address,
  pdf: maybe(address),
  arxiv: maybe(words),
  files: maybe(list(thing<TextFile>({ title: words, url: address, from: number, pages: number }))),
  level: oneOf('first', 'core', 'deep'),
  approach: words,
  best: words,
  note: maybe(words),
  contents: list(thing<Entry>({ number: maybe(words), title: words, page: number })),
});

export const book: Shape<Written<Book>> = thing<Written<Book>>({
  title: words,
  by: words,
  edition: maybe(words),
  publisher: maybe(words),
  year: maybe(number),
  url: maybe(address),
  found: words,
  chapters: list(
    thing<Chapter>({
      number,
      title: words,
      page: maybe(number),
      url: maybe(address),
      notes: maybe(thing<NonNullable<Chapter['notes']>>({ text: words, page: number })),
      ideas: maybe(ids),
    }),
  ),
});

export const order: Shape<Order> = thing<Order>({
  fields: ids,
  front: ids,
  maps: ids,
  routes: ids,
  library: ids,
});

const mark = row<readonly [number, string]>(number, words);
const sheet = thing<Sheet>({
  size: spot,
  type: number,
  line: number,
  ideas: four,
  brain: spot,
  scale: list(mark),
  complexity: list(mark),
});
const lines = list(words);
const side = oneOf('t', 'tl', 'br');
const bit = oneOf(0, 1);

/** The files in `front/`, by their names. */
export const front = {
  chart: thing<Chart>({ tall: sheet, wide: sheet }),
  ages: list(
    thing<Age>({ id: words, ago: number, when: words, what: words, say: maybe(words), hero: words }),
  ),
  things: list(
    thing<Thing>({
      draw: words,
      field: words,
      size: either(number, nothing),
      ages,
      tall: three,
      wide: three,
    }),
  ),
  names: list(thing<Label>({ field: words, ages, tall: spot, wide: spot, begins: maybe(yes) })),
  points: list(thing<Point>({ id: words, field: words, name: words, at: either(words, spot) })),
  laws: thing<Laws>({
    name: words,
    field: words,
    say: words,
    axes: list(row<readonly [string, string]>(words, words)),
    corners: list(
      thing<Corner>({
        id: words,
        on: row<readonly [0 | 1, 0 | 1, 0 | 1]>(bit, bit, bit),
        name: lines,
        short: maybe(lines),
        plate: words,
        side,
        wide: maybe(side),
        open: maybe(yes),
      }),
    ),
  }),
  called: named(words),
} as const;
