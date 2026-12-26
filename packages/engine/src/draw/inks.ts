import type { Realm } from '../asset/types.ts';

/** The flat colours a drawing can be washed with. */
export type Tone = 'matter' | 'sea' | 'warm' | 'life' | 'mind' | 'maths' | 'mathsFlat' | 'ochre';

/** The lines a drawing can be made with. */
export type Line =
  'ink' | 'ink2' | 'muted' | 'rule' | 'rule2' | 'mind' | 'maths' | 'ochre' | 'mark' | 'accent';

/**
 * The colours of the surface that is being drawn on. There are two surfaces, paper and the blackboard, and a drawing
 * works on both because it asks for its colours by what they are for.
 */
export interface Inks {
  /** Whether light lines are drawn on a dark ground. */
  readonly board: boolean;
  readonly paper: string;
  /** The reader's yellow. It marks what is theirs: their path, their place, what they have chosen. */
  readonly hi: string;
  readonly line: Readonly<Record<Line, string>>;
  readonly tone: Readonly<Record<Tone, string>>;
  readonly face: {
    readonly display: string;
    readonly ui: string;
    readonly caps: string;
    readonly body: string;
  };
}

const FACES: Inks['face'] = {
  display: '"TS Display", "TS Roman", "Latin Modern Roman", Georgia, serif',
  ui: '"TS Small", "TS Roman", "Latin Modern Roman", Georgia, serif',
  caps: '"TS Caps", "TS Small", Georgia, serif',
  body: '"TS Roman", "Latin Modern Roman", Georgia, serif',
};

/** The same colours as the tokens in the site's stylesheet, for where there is no stylesheet to read. */
export const PAPER: Inks = {
  board: false,
  paper: '#fdfdfb',
  hi: '#ffe45c',
  line: {
    ink: '#0e0e10',
    ink2: '#36383d',
    muted: '#62656b',
    rule: '#d7d7d1',
    rule2: '#a3a39d',
    mind: '#3d2796',
    maths: '#07565e',
    ochre: '#8c3b17',
    mark: '#b3214a',
    accent: '#2150d0',
  },
  tone: {
    matter: '#dfe4e8',
    sea: '#d3e3ee',
    warm: '#fbd98f',
    life: '#d2e5bf',
    mind: '#e2dcfa',
    maths: '#c9e7e4',
    mathsFlat: '#e3f3f1',
    ochre: '#efc9a4',
  },
  face: FACES,
};

export const BOARD: Inks = {
  board: true,
  paper: '#1e2725',
  hi: '#f2d864',
  line: {
    ink: '#eceade',
    ink2: '#cfcfc2',
    muted: '#9ba39b',
    rule: '#38443f',
    rule2: '#5f6e67',
    mind: '#d9cffb',
    maths: '#b5ebe7',
    ochre: '#e9a878',
    mark: '#f58aa5',
    accent: '#8fc5f2',
  },
  tone: {
    matter: '#33423f',
    sea: '#2a4452',
    warm: '#6b5a2a',
    life: '#35523a',
    mind: '#3f3869',
    maths: '#1f5152',
    mathsFlat: '#1b3b3b',
    ochre: '#5a3a26',
  },
  face: FACES,
};

/** Read the colours from the page, so that the stylesheet stays the one place they are chosen in. */
export function readInks(element: Element): Inks {
  const style = getComputedStyle(element);
  const base = style.getPropertyValue('--surface').trim() === 'board' ? BOARD : PAPER;
  const read = (name: string, otherwise: string): string =>
    style.getPropertyValue(`--${name}`).trim() || otherwise;
  return {
    board: base.board,
    paper: read('paper', base.paper),
    hi: read('hi', base.hi),
    line: {
      ink: read('ink', base.line.ink),
      ink2: read('ink-2', base.line.ink2),
      muted: read('muted', base.line.muted),
      rule: read('rule', base.line.rule),
      rule2: read('rule-2', base.line.rule2),
      mind: read('sx-mind-line', base.line.mind),
      maths: read('sx-math-line', base.line.maths),
      ochre: read('th-ochre-line', base.line.ochre),
      mark: read('mark', base.line.mark),
      accent: read('accent', base.line.accent),
    },
    tone: {
      matter: read('th-matter', base.tone.matter),
      sea: read('th-sea', base.tone.sea),
      warm: read('th-warm', base.tone.warm),
      life: read('th-life', base.tone.life),
      mind: read('th-mind', base.tone.mind),
      maths: read('th-maths', base.tone.maths),
      mathsFlat: read('th-maths-flat', base.tone.mathsFlat),
      ochre: read('th-ochre', base.tone.ochre),
    },
    face: {
      display: read('f-display', base.face.display),
      ui: read('f-ui', base.face.ui),
      caps: read('f-caps', base.face.caps),
      body: read('f-body', base.face.body),
    },
  };
}

/** The line and the wash each world is drawn in, for a drawing that has no reason to choose others. */
export const REALM: Readonly<Record<Realm, { readonly line: Line; readonly tone: Tone }>> = {
  matter: { line: 'ink', tone: 'matter' },
  life: { line: 'ink', tone: 'life' },
  mind: { line: 'mind', tone: 'mind' },
  culture: { line: 'ink', tone: 'ochre' },
  maths: { line: 'maths', tone: 'maths' },
};

/** A colour between two, both written as #rrggbb. */
export function mixInk(a: string, b: string, u: number): string {
  if (u <= 0) return a;
  if (u >= 1) return b;
  const p = channels(a);
  const q = channels(b);
  const c = p.map((v, i) => Math.round(v + (q[i]! - v) * u));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Red, green and blue, from 0 to 255. For a shader, divide by 255. */
export function channels(colour: string): [number, number, number] {
  const hex = colour.trim().replace('#', '');
  const long = hex.length < 6 ? hex.replace(/./g, '$&$&') : hex;
  return [0, 2, 4].map((i) => Number.parseInt(long.slice(i, i + 2), 16)) as [number, number, number];
}
