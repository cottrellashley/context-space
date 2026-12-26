/**
 * Every file of the older site that is put together out of several, and how. `index.html` is not one of them: Vite starts from
 * it, and `page` puts in what is missing there.
 */
import type { Knowledge } from '@hkp/knowledge';
import { read } from '@hkp/knowledge/read';
import { tokensCss } from '../../../tools/look.ts';
import { dataAsItWas, frontAsItWas, orderAsItWas } from './as-it-was.ts';
import { dataOf } from './data.ts';
import { fonts } from './fonts.ts';
import { frontOf } from './front.ts';
import { platesOf } from './plates.ts';
import { allOlder, CONTENT, KATEX, older, text, withMarks } from './source.ts';
import { inWords } from './words.ts';

const knowledge = (): Knowledge => orderAsItWas(read(CONTENT));

/** Words that say how many plates there are leave room for the number. */
const counted = (words: string, { plates }: Knowledge): string =>
  words.replaceAll('{plates}', inWords(plates.size));

function lessons(): string {
  const written = [...knowledge().ideas.values()].filter((idea) => idea.lesson !== undefined);
  return [
    '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>The Human Knowledge Project: lessons</title></head><body>\n',
    ...written.map(({ id, lesson }) => `<template id="node-${id}">\n${lesson}</template>\n`),
    '</body></html>\n',
  ].join('');
}

function data(): string {
  const all = knowledge();
  return JSON.stringify(dataAsItWas(dataOf(all), all));
}

/** A page that is set inside the page: its style, its markup, and its data. */
const inside = (folder: string, markup: string, id: string, data: unknown): string =>
  `<style>\n${older(`${folder}/style.css`)}</style>\n${markup}<script type="application/json" id="${id}">${JSON.stringify(data)}</script>\n`;

function front(): string {
  const all = knowledge();
  const [geo, extents] = ['front/geo.json', 'front/extents.json'].map((path) => JSON.parse(older(path)));
  const data = frontAsItWas(frontOf(all, { geo, extents }));
  return inside('front', counted(older('front/markup.html'), all), 's-data', data);
}

function plates(): string {
  const data = platesOf(knowledge(), older('plates/close.txt').trim());
  return inside('plates', older('plates/markup.html'), 'p-data', data);
}

export const files: Readonly<Record<string, () => string>> = {
  'fonts.css': fonts,
  'app.css': () => allOlder('styles').join(''),
  'katex.min.js': () => text(`${KATEX}/katex.min.js`),
  'auto-render.min.js': () => text(`${KATEX}/contrib/auto-render.min.js`),
  'sims.js': () => [older('kit.js'), older('glyphs.js'), ...allOlder('figures')].join('\n'),
  'app.js': () => withMarks(allOlder('app').join('')),
  'lessons.html': lessons,
  'data.json': data,
  'studies.html': front,
  'plates.html': plates,
};

/** The page itself. Its colours are inside it, so that they are right before anything else has come. */
export function page(html: string): string {
  const style = older('page.css').replace('/*@tokens*/\n', () => tokensCss());
  return counted(html, knowledge()).replace('<!--@style-->', () => `<style>\n${style}</style>`);
}
