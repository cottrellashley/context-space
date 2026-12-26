import { describe, expect, it } from 'vitest';
import { type Files, faultsAfter } from './small.ts';

it('finds nothing wrong with the small content', () => {
  expect(faultsAfter(() => {})).toEqual([]);
});

/** What is spoilt, how, and all that should then be said about it. */
type Wrong = [what: string, spoil: (files: Files) => void, says: string[]];

const plates: Wrong[] = [
  [
    'a plate that needs one that is not there',
    (files) => {
      files['plates/counting.json'].needs = { letters: 'to say it' };
    },
    ['plates/counting names letters, which is not a plate'],
  ],
  [
    'plates that lean on themselves by a long way round',
    (files) => {
      files['plates/counting.json'].needs = { corners: 'to count them' };
      files['plates/corners.json'].deeper = {};
    },
    ['plates lean on themselves: corners, adding-up, counting'],
  ],
  [
    'a plate that needs what takes it deeper',
    (files) => {
      files['plates/adding-up.json'].deeper = { counting: 'again' };
    },
    ['plates/adding-up both needs counting and is taken deeper by it'],
  ],
  [
    'a plate in no field',
    (files) => {
      files['plates/corners.json'].field = 'letters';
    },
    [
      'fields/shapes orders corners, which does not belong there',
      'fields/shapes under cube orders corners, which does not belong there',
      'plates/corners is in letters, which is not a field',
    ],
  ],
  [
    'a plate under a drawing that its field does not have',
    (files) => {
      files['plates/adding-up.json'].under = 'cube';
    },
    [
      'fields/numbers under dice orders adding-up, which does not belong there',
      'plates/adding-up stands under cube, which is not a drawing of its field',
    ],
  ],
  [
    'a plate named twice in an order',
    (files) => {
      files['fields/shapes.json'].order = ['corners', 'corners'];
    },
    ['fields/shapes orders corners twice'],
  ],
  [
    'a source that is not in the list',
    (files) => {
      files['plates/corners.json'].shelf.push({ source: 'lost' });
    },
    ['plates/corners has lost on its shelf, which is not a source'],
  ],
  [
    'a source that nobody uses, and that is there already',
    (files) => {
      files['sources/again.json'] = files['sources/primer-course.json'];
    },
    ['sources/again is on no shelf', 'sources/primer-course is the same as sources/again'],
  ],
  [
    'a module read on a map that is not there',
    (files) => {
      files['plates/corners.json'].modules[0].map = 'third';
    },
    [
      'a module is read on third, which is not a map or a part of one',
      'maps/second is not the map of any module',
    ],
  ],
];

const ideas: Wrong[] = [
  [
    'an idea that needs one that is not there',
    (files) => {
      files['ideas/two/idea.json'].needs = ['one', 'zero'];
    },
    ['ideas/two needs zero, which is not an idea'],
  ],
  [
    'ideas that lean on themselves by a long way round',
    (files) => {
      files['ideas/one/idea.json'].needs = ['many'];
    },
    ['ideas lean on themselves: one, many, two', 'routes/straight comes to one before many, which it needs'],
  ],
  [
    'an idea that needs itself',
    (files) => {
      files['ideas/one/idea.json'].needs = ['one'];
    },
    ['ideas lean on themselves: one'],
  ],
  [
    'an idea in no part of a map',
    (files) => {
      files['ideas/two/idea.json'].part = 'middle';
    },
    ['ideas/two is in middle, which is not a part of a map'],
  ],
  [
    'a lesson with no idea beside it',
    (files) => {
      delete files['ideas/one/idea.json'];
      files['ideas/two/idea.json'].needs = [];
      files['maps/first.json'].parts[0].order = [];
      files['routes/straight.json'].ideas = ['two', 'many'];
    },
    ['ideas/one has a lesson and no idea.json'],
  ],
  [
    'an idea with neither a lesson nor a plan',
    (files) => {
      delete files['ideas/one/lesson.html'];
    },
    ['ideas/one has no lesson, and no plan of one'],
  ],
  [
    'a lesson that points to nothing',
    (files) => {
      files['ideas/one/lesson.html'] =
        '<a href="#three">three</a> <cite data-k="lost">§1</cite> <cite data-k="notes" data-p="11">§9</cite>';
    },
    [
      'ideas/one/lesson.html links to three, which is not an idea',
      'ideas/one/lesson.html cites lost, which is not in the library',
      'ideas/one/lesson.html cites page 11 of notes, which has 10',
    ],
  ],
  [
    'a book that is not in the list, and a chapter that is not in a book',
    (files) => {
      files['ideas/one/idea.json'].books = [
        { book: 'lost', chapter: 1 },
        { book: 'primer', chapter: 9 },
      ];
    },
    ['ideas/one cites lost, which is not a book', 'ideas/one cites chapter 9 of primer, which has none'],
  ],
  [
    'a reading past the end of its text',
    (files) => {
      files['ideas/one/idea.json'].reading[0].page = 40;
    },
    ['ideas/one sends to page 40 of notes, which has 10'],
  ],
  [
    'two ideas in one place, and one off the sheet',
    (files) => {
      files['ideas/two/idea.json'].place.at = [70, 105];
      files['ideas/many/idea.json'].place.at = [395, 100];
    },
    ['ideas/one and ideas/two are in the same place on first', 'ideas/many is off the sheet of first'],
  ],
  [
    'an arrow bent that is not there',
    (files) => {
      files['ideas/two/idea.json'].place.bends = { many: [0, 1, 2, 3] };
    },
    ['ideas/two bends an arrow from many, and there is none'],
  ],
  [
    'a route that comes to an idea too early',
    (files) => {
      files['routes/straight.json'].ideas = ['two', 'one', 'many'];
    },
    ['routes/straight comes to two before one, which it needs'],
  ],
];

const rest: Wrong[] = [
  [
    'a part of a map that no module is read in',
    (files) => {
      files['plates/counting.json'].modules.pop();
    },
    ['maps/first has the part end, and no module of a plate is read there'],
  ],
  [
    'two parts with one name',
    (files) => {
      files['maps/second.json'].parts = files['maps/first.json'].parts.slice(0, 1);
      files['maps/second.json'].size = [400, 300];
    },
    ['two parts of maps are called begin'],
  ],
  [
    'a text that is not in the order',
    (files) => {
      files['order.json'].library = [];
    },
    ['library/notes is not in order.json, and its number there is its address'],
  ],
  [
    'a table of contents that runs past the end',
    (files) => {
      files['library/notes.json'].contents[0].page = 30;
    },
    ['library/notes has "One" on page 30 of 10'],
  ],
  [
    'files that leave out some pages',
    (files) => {
      files['library/notes.json'].files = [
        { title: 'One', url: 'https://example.org/1.pdf', from: 1, pages: 3 },
        { title: 'Two', url: 'https://example.org/2.pdf', from: 5, pages: 6 },
      ];
    },
    ['library/notes has the file "Two" from page 5, and not from 4'],
  ],
  [
    'ages that are not in order',
    (files) => {
      files['front/ages.json'][0].ago = 500;
    },
    ['front/ages has before after today, which is older'],
  ],
  [
    'a point that is at nothing',
    (files) => {
      files['front/points.json'][0].at = 'moon';
    },
    ['front/points has here at moon, which is not on the chart'],
  ],
  [
    'a file with a name that cannot be an address',
    (files) => {
      files['routes/Round About.json'] = files['routes/straight.json'];
    },
    ['routes/Round About should be lower case letters and digits, with - or _ between them'],
  ],
  [
    'a file that is nothing',
    (files) => {
      files['plates/notes.txt'] = 'to do';
    },
    ['plates/notes.txt belongs to nothing'],
  ],
];

describe.each([
  ['the plates', plates],
  ['the ideas', ideas],
  ['the rest', rest],
])('%s', (_, wrong) => {
  it.each(wrong)('finds %s', (__, spoil, says) => {
    expect(faultsAfter(spoil).sort()).toEqual([...says].sort());
  });
});
