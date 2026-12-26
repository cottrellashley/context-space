import { readdirSync, readFileSync } from 'node:fs';
import { read } from '@hkp/knowledge/read';
import { describe, expect, it } from 'vitest';
import { inSite } from '../build/source.ts';

const older = (path: string): string => readFileSync(inSite(`src/legacy/${path}`), 'utf8');
const { front, fields, ideas } = read(inSite('../../content'));

/** What `content/` names and the code of the older site has to have. */
describe('the content and the older site', () => {
  it('has a drawing for everything that is drawn on the front page, and knows how far it reaches', () => {
    const drawings = new Function(`${older('front/things.js')}\nreturn things;`)() as object;
    const extents = JSON.parse(older('front/extents.json')) as object;
    const asked = new Set([
      ...front.things.map((thing) => thing.draw),
      ...front.ages.map((age) => age.hero),
      ...[...fields.values()].flatMap((field) => [field.hero, ...field.figures.map((figure) => figure.draw)]),
      ...Object.keys(front.called),
    ]);
    expect([...asked].filter((name) => !(name in drawings) || !(name in extents))).toEqual([]);
  });

  it('has every figure that a lesson asks for', () => {
    const code = readdirSync(inSite('src/legacy/figures')).map((name) => older(`figures/${name}`));
    const there = new Set(code.flatMap((text) => [...text.matchAll(/TS\.sim\("([^"]+)"/g)].map((m) => m[1])));
    const asked = [...ideas.values()].flatMap(({ lesson = '' }) =>
      [...lesson.matchAll(/data-sim="([^"]+)"/g)].map((m) => m[1]),
    );
    expect(asked.filter((name) => !there.has(name))).toEqual([]);
  });

  it('has an emblem for every idea', () => {
    const page = {} as { TS: { glyphs: object } };
    new Function('window', older('glyphs.js'))(page);
    expect([...ideas.keys()].filter((id) => !(id in page.TS.glyphs))).toEqual([]);
  });

  it('gives no idea the address of another page', () => {
    const taken = /^(map|plates|library|books|space|studies|main|(lab|plate)-.*)$/;
    expect([...ideas.keys()].filter((id) => taken.test(id))).toEqual([]);
  });
});
