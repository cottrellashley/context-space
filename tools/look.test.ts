import { readFileSync } from 'node:fs';
import { BOARD, type Inks, PAPER } from '@hkp/engine';
import { describe, expect, it } from 'vitest';
import { files } from './look.ts';

const look = (name: string): string =>
  readFileSync(new URL(`../packages/look/${name}`, import.meta.url), 'utf8');

/** What the engine calls a colour, and what the stylesheet calls it. The engine keeps a copy for where there is no page. */
const LINES = {
  ink: 'ink',
  ink2: 'ink-2',
  muted: 'muted',
  rule: 'rule',
  rule2: 'rule-2',
  mind: 'sx-mind-line',
  maths: 'sx-math-line',
  ochre: 'th-ochre-line',
  mark: 'mark',
  accent: 'accent',
};
const TONES = {
  matter: 'th-matter',
  sea: 'th-sea',
  warm: 'th-warm',
  life: 'th-life',
  mind: 'th-mind',
  maths: 'th-maths',
  mathsFlat: 'th-maths-flat',
  ochre: 'th-ochre',
};

describe('the look', () => {
  it('is made afresh whenever its tokens change', () => {
    for (const [name, text] of Object.entries(files())) expect(look(name), `run npm run look`).toBe(text);
  });

  it.each([
    ['paper', PAPER],
    ['board', BOARD],
  ] as const)('gives the engine the same colours: %s', (surface, inks: Inks) => {
    const tokens = JSON.parse(look('tokens.json'))[surface] as Record<string, string>;
    const named = (names: Record<string, string>) =>
      Object.fromEntries(Object.entries(names).map(([name, token]) => [name, tokens[token]]));
    expect(inks.line).toEqual(named(LINES));
    expect(inks.tone).toEqual(named(TONES));
    expect([inks.paper, inks.hi]).toEqual([tokens.paper, tokens.hi]);
  });
});
