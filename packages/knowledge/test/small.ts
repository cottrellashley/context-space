/**
 * A very small `content/`, with one or two of everything, in which nothing is wrong. A test spoils one thing in it, writes it
 * to a folder and reads it back.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { faultsOf, type Knowledge } from '../src/index.ts';
import { read } from '../src/read.ts';

/** Files by their paths. What is words is written as it is, and everything else as JSON. */
export type Files = Record<string, any>;

const figure = (draw: string, order: string[]) => ({
  draw,
  height: [40, 60],
  column: 0,
  row: 0,
  up: 0.5,
  order,
});
const field = (name: string, say: string, draw: string, order: string[]) => ({
  name,
  world: 'maths',
  say,
  scale: 'ideas have no size',
  complexity: 'simple',
  time: 'for a long time',
  since: 1,
  hero: draw,
  figures: [figure(draw, order)],
  order,
  cut: 'by hand',
  why: 'It has to be cut somewhere.',
  start: ['primer-course'],
});
const plate = (name: string, field: string, under: string, more: object = {}) => ({
  name,
  field,
  under,
  at: 'here',
  modules: [{ name: 'the first part' }],
  needs: {},
  deeper: {},
  shelf: [{ source: 'primer-course' }],
  ...more,
});
const idea = (name: string, part: string, at: [number, number], more: object = {}) => ({
  name,
  say: `What is meant by ${name}.`,
  part,
  needs: [],
  keywords: name,
  place: { at, lines: [name] },
  ...more,
});
const sheet = {
  size: [300, 400],
  type: 14,
  line: 390,
  ideas: [0, 0, 100, 100],
  brain: [150, 150],
  scale: [],
  complexity: [],
};

export const small = (): Files => ({
  'fields/numbers.json': field('Numbers', 'What can be counted.', 'dice', ['counting', 'adding-up']),
  'fields/shapes.json': field('Shapes', 'What can be drawn.', 'cube', ['corners']),
  'plates/counting.json': plate('Counting', 'numbers', 'dice', {
    modules: [
      { name: 'one by one', map: 'first--begin' },
      { name: 'many at once', map: 'first--end' },
    ],
  }),
  'plates/adding-up.json': plate('Adding up', 'numbers', 'dice', {
    needs: { counting: 'what there is to add' },
  }),
  'plates/corners.json': plate('Corners', 'shapes', 'cube', {
    modules: [{ name: 'angles', map: 'second' }],
    needs: { 'adding-up': 'the angles of a triangle' },
    deeper: { counting: 'how many corners there are' },
  }),
  'sources/primer-course.json': {
    title: 'A First Course',
    by: 'A. Teacher',
    kind: 'course',
    url: 'https://example.org/course',
  },
  'maps/first.json': {
    name: 'The first map',
    short: 'First',
    say: 'Where it begins.',
    where: 'Everywhere.',
    size: [400, 300],
    parts: [
      { id: 'begin', name: 'The beginning', say: 'one', at: [20, 30], order: ['one'] },
      { id: 'end', name: 'The end', say: 'many', at: [220, 30], order: [] },
    ],
    leans: [],
    coming: [{ name: 'Zero', from: { notes: '2', primer: '1' } }],
  },
  'maps/second.json': {
    name: 'The second map',
    short: 'Second',
    say: 'Not drawn yet.',
    where: 'Later.',
    parts: [],
    leans: ['first'],
    coming: [],
  },
  'ideas/one/idea.json': idea('One', 'begin', [60, 100], {
    books: [{ book: 'primer', chapter: 1 }],
    reading: [{ text: 'notes', where: '§1', page: 3, why: 'It is said well there.' }],
  }),
  'ideas/one/lesson.html':
    '<p>One, and then <a href="#two">two</a>. <cite data-k="notes" data-p="4">§1</cite></p>\n',
  'ideas/two/idea.json': idea('Two', 'begin', [160, 100], { needs: ['one'], plan: ['One and one.'] }),
  'ideas/many/idea.json': idea('Many', 'end', [260, 100], { needs: ['two'], plan: ['And so on.'] }),
  'routes/straight.json': { name: 'Straight on', say: 'From one to many.', ideas: ['one', 'two', 'many'] },
  'library/notes.json': {
    title: 'Notes',
    by: ['A. Writer'],
    short: 'Writer',
    year: 2001,
    pages: 10,
    url: 'https://example.org/notes',
    level: 'core',
    approach: 'plain',
    best: 'beginning',
    contents: [{ number: '1', title: 'One', page: 3 }],
  },
  'books/primer.json': {
    title: 'A Primer',
    by: 'A. Writer',
    found: 'On the shelf.',
    chapters: [
      { number: 1, title: 'One' },
      { number: 2, title: 'Two', ideas: ['two'], notes: { text: 'notes', page: 5 } },
    ],
  },
  'front/chart.json': { tall: sheet, wide: sheet },
  'front/ages.json': [
    { id: 'today', ago: 0, when: 'Today', what: 'now', hero: 'dice' },
    { id: 'before', ago: 100, when: '100 years ago', what: 'then', say: 'It was quieter.', hero: 'cube' },
  ],
  'front/things.json': [
    { draw: 'dice', field: 'numbers', size: -2, ages: ['before', 'today'], tall: [1, 2, 3], wide: [1, 2, 3] },
    { draw: 'cube', field: 'shapes', size: null, ages: ['today', 'today'], tall: [1, 2, 3], wide: [1, 2, 3] },
  ],
  'front/names.json': [{ field: 'numbers', ages: ['before', 'today'], tall: [1, 2], wide: [1, 2] }],
  'front/points.json': [
    { id: 'here', field: 'numbers', name: 'here', at: 'dice' },
    { id: 'there', field: 'laws', name: 'there', at: [10, 20] },
  ],
  'front/laws.json': {
    name: 'The laws',
    field: 'numbers',
    say: 'There are two.',
    axes: [['n', 'many']],
    corners: [
      { id: 'few', on: [0, 0, 0], name: ['few'], plate: 'counting', side: 'br' },
      { id: 'lots', on: [1, 0, 0], name: ['lots'], plate: 'adding-up', side: 't' },
    ],
  },
  'front/called.json': { dice: 'two dice', cube: 'a cube' },
  'order.json': {
    fields: ['shapes', 'numbers'],
    front: ['numbers'],
    maps: ['first', 'second'],
    routes: [],
    library: ['notes'],
  },
  'README.md': 'What is here.\n',
});

/** Write the files to a folder, read them, and take the folder away again. */
export function readBack(files: Files): Knowledge {
  const folder = mkdtempSync(join(tmpdir(), 'content-'));
  try {
    for (const [path, value] of Object.entries(files)) {
      mkdirSync(dirname(join(folder, path)), { recursive: true });
      writeFileSync(join(folder, path), typeof value === 'string' ? value : JSON.stringify(value));
    }
    return read(folder);
  } finally {
    rmSync(folder, { recursive: true });
  }
}

/** What is wrong with the small content once something in it has been spoilt. */
export function faultsAfter(spoil: (files: Files) => void): string[] {
  const files = small();
  spoil(files);
  return faultsOf(readBack(files));
}
