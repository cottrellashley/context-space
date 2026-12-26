import { type From, facts, guess } from '@hkp/engine';
import { describe, expect, it } from 'vitest';
import { sayAbsence, sayLife } from '../src/words/life.ts';
import { heading } from '../src/words/names.ts';
import { saySize } from '../src/words/size.ts';
import { cite, eachOf, sayFrom } from '../src/words/sources.ts';

describe('a size in words', () => {
  it('is one that a person can picture', () => {
    const said: [number, string][] = [
      [8.8e26, '93 billion light years'],
      [1e21, '106,000 light years'],
      [1.4e12, '1.4 billion kilometres'],
      [1.39e9, '1.39 million kilometres'],
      [1.2742e7, '12,700 kilometres'],
      [1000, 'a kilometre'],
      [23.4, '23.4 metres'],
      [1.7, '1.7 metres'],
      [1, 'a metre'],
      [0.5, 'half a metre'],
      [0.1, 'a tenth of a metre'],
      [0.12, '12 centimetres'],
      [0.01, 'a centimetre'],
      [0.004, '4 millimetres'],
      [3e-5, 'three hundredths of a millimetre'],
      [2e-9, 'two millionths of a millimetre'],
      [1e-10, 'a ten-millionth of a millimetre'],
      [1.7e-15, 'two trillionths of a millimetre'],
    ];
    for (const [metres, words] of said) expect(saySize(metres), String(metres)).toBe(words);
  });

  it('never says ten of one thing where it could say one of the next', () => {
    expect(saySize(999.6)).toBe('a kilometre');
    expect(saySize(0.09999)).toBe('a tenth of a metre');
    expect(saySize(9.6e-5)).toBe('a tenth of a millimetre');
  });

  it('has a word for every size there is', () => {
    for (let power = -18; power <= 27; power += 0.1) {
      expect(saySize(10 ** power), `10^${power}`).toMatch(/^[a-z0-9,. -]+$/);
    }
  });
});

describe('a name by itself', () => {
  it('begins with a capital and leaves out "a"', () => {
    expect(heading('a stone')).toBe('Stone');
    expect(heading('an atom')).toBe('Atom');
    expect(heading('the Earth')).toBe('The Earth');
    expect(heading('ants')).toBe('Ants');
  });
});

describe('a life in words', () => {
  const dinosaur = facts({
    id: 'dinosaur',
    name: 'a dinosaur',
    say: 'It walked on four legs.',
    realm: 'life',
    place: {
      size: 12,
      complexity: 0.4,
      life: { from: 1.63e8, to: 1.45e8 },
      source: guess('Made up for this test.'),
    },
    values: {},
  });

  it('says when it was, and that it is not there at another time', () => {
    expect(sayLife(dinosaur.place.life)).toBe('From 163 million years ago to 145 million years ago.');
    expect(sayLife({ from: 19 })).toBe('From 2007 until today.');
    expect(sayLife('always')).toBe('It has no beginning.');
    expect(sayAbsence(dinosaur, 2e8)).toBe('Not there yet.');
    expect(sayAbsence(dinosaur, 1.5e8)).toBeUndefined();
    expect(sayAbsence(dinosaur, 0)).toBe('No longer there.');
  });
});

describe('a source in one line', () => {
  it('names the first author and the year', () => {
    const said: [string, string][] = [
      [
        'Simon A. Wilde, John W. Valley, William H. Peck and Colin M. Graham, in Nature 409',
        'Simon A. Wilde and others',
      ],
      ['Steven H. Strogatz', 'Steven H. Strogatz'],
      ['Ann Able and Bo Baker, at Zenodo', 'Ann Able and Bo Baker'],
      ['A. Able and others, in Science', 'A. Able and others'],
      ['Ann Able, British Library', 'Ann Able'],
      ['Ann Able, Bo Baker, and Cy Carr', 'Ann Able and others'],
    ];
    for (const [by, who] of said) expect(cite({ title: 'A title', by, year: 2001 })).toBe(`${who}, 2001`);
  });

  it('names an institution in full', () => {
    const said: [string, string][] = [
      [
        'Centre for Earth Evolution and Dynamics, University of Oslo',
        'Centre for Earth Evolution and Dynamics',
      ],
      ['International Commission on Stratigraphy', 'International Commission on Stratigraphy'],
      ['Apple', 'Apple'],
    ];
    for (const [by, who] of said) expect(cite({ title: 'A title', by, year: 2001 })).toBe(`${who}, 2001`);
  });

  it('says how many more there are, and that something is a guess', () => {
    const why = guess('Nobody has measured it.');
    const full = (from: From): string => sayFrom(from).full;
    expect(full('wilde-2001')).toBe('Simon A. Wilde and others, 2001');
    expect(full(['wilde-2001', why])).toBe('Simon A. Wilde and others, 2001, and a guess');
    expect(full(['wilde-2001', 'strogatz-2015', why])).toBe('Simon A. Wilde and others, 2001, and one more');
    expect(full(why)).toBe('A guess, and why');
    expect(full('nobody-1066')).toBe('nobody-1066, which is not in the list');
  });

  it('is shorter where there is no room, and still says that something is a guess', () => {
    const why = guess('Nobody has measured it.');
    const short = (from: From): string => sayFrom(from).short;
    expect(short('strogatz-2015')).toBe('Steven H. Strogatz, 2015');
    expect(short(['strogatz-2015', why])).toBe('Steven H. Strogatz, and a guess');
    expect(short(['strogatz-2015', 'wilde-2001'])).toBe('Steven H. Strogatz, and one more');
    expect(short(['wilde-2001', why])).toBe('Simon A. Wilde and others, and a guess');
  });

  it('is given once, however many facts it stands behind', () => {
    const why = guess('Nobody has measured it.');
    expect(eachOf(['a-1', why], 'a-1', ['b-2', why])).toEqual(['a-1', why, 'b-2']);
  });
});
