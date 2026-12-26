import { describe, expect, it } from 'vitest';
import { read } from '../src/read.ts';
import { type Files, readBack, small } from './small.ts';

const spoilt = (spoil: (files: Files) => void) => () => {
  const files = small();
  spoil(files);
  return readBack(files);
};

describe('read', () => {
  it('finds a thing by the name of its file', () => {
    const { plates, ideas } = readBack(small());
    expect(plates.get('counting')).toMatchObject({ id: 'counting', name: 'Counting', field: 'numbers' });
    expect(ideas.get('one')?.name).toBe('One');
  });

  it('puts the lesson with its idea, and leaves it out where there is none', () => {
    const { ideas } = readBack(small());
    expect(ideas.get('one')?.lesson).toContain('One, and then');
    expect(ideas.get('two')).not.toHaveProperty('lesson');
  });

  it('gives things in their order, and after them what no order names', () => {
    const { fields, plates, ideas, routes } = readBack(small());
    expect([...fields.keys()]).toEqual(['shapes', 'numbers']);
    expect([...plates.keys()]).toEqual(['corners', 'counting', 'adding-up']);
    expect([...ideas.keys()]).toEqual(['one', 'two', 'many']);
    expect([...routes.keys()]).toEqual(['straight']);
  });

  it('needs only the new file for a new plate', () => {
    const files = small();
    files['plates/taking-away.json'] = { ...files['plates/adding-up.json'], name: 'Taking away' };
    expect([...readBack(files).plates.keys()]).toEqual(['corners', 'counting', 'adding-up', 'taking-away']);
  });

  it('keeps a plate whose field is not there, so that its fault can be told', () => {
    const files = small();
    files['plates/counting.json'].field = 'letters';
    expect(readBack(files).plates.has('counting')).toBe(true);
  });

  it('says which files belong to nothing', () => {
    const files = small();
    files['plates/counting.txt'] = 'a note';
    files['ideas/three/lesson.html'] = '<p>Three.</p>';
    expect(readBack(files).strays).toEqual(['ideas/three/lesson.html', 'plates/counting.txt']);
  });
});

describe('a file that is not what it should be', () => {
  it.each<[string, (files: Files) => void, string]>([
    [
      'has a word that is misspelt',
      (files) => {
        files['plates/counting.json'].neds = {};
      },
      'plates/counting.json: neds is not a word that belongs here',
    ],
    [
      'leaves out what it must have',
      (files) => {
        delete files['plates/counting.json'].needs;
      },
      'plates/counting.json: needs is missing',
    ],
    [
      'has a number where there should be words',
      (files) => {
        files['plates/counting.json'].modules[1].name = 2;
      },
      'plates/counting.json: modules[1].name should be words, with no space at either end',
    ],
    [
      'has a world that there is not',
      (files) => {
        files['fields/shapes.json'].world = 'dreams';
      },
      'fields/shapes.json: world should be one of matter, mind, maths',
    ],
    [
      'has a place with one number',
      (files) => {
        files['ideas/one/idea.json'].place.at = [60];
      },
      'ideas/one/idea.json: place.at should be a list of 2',
    ],
    [
      'has an address that is none',
      (files) => {
        files['sources/primer-course.json'].url = 'example.org';
      },
      'sources/primer-course.json: url should be an address that begins with https://',
    ],
    [
      'is not there',
      (files) => {
        delete files['front/called.json'];
      },
      'front/called.json: is not there',
    ],
    [
      'is not JSON',
      (files) => {
        files['routes/straight.json'] = '{ "name": "Straight on", }';
      },
      'routes/straight.json: is not JSON',
    ],
  ])('stops the reading when it %s', (_, spoil, says) => {
    expect(spoilt(spoil)).toThrow(says);
  });

  it('is named together with all the others', () => {
    const both = spoilt((files) => {
      files['plates/counting.json'].neds = {};
      delete files['books/primer.json'].title;
    });
    expect(both).toThrow(/plates\/counting\.json: neds[\s\S]*books\/primer\.json: title is missing/);
  });
});

it('says so when the folder is not there', () => {
  expect(() => read('/nowhere/at/all')).toThrow('/nowhere/at/all');
});
