import { readFileSync } from 'node:fs';
import { json, KATEX, LOOK, text } from './source.ts';

interface Face {
  readonly family: string;
  readonly weight: number;
  readonly style: string;
  readonly file: string;
}

/** The faces of a folder. The fonts are inside the stylesheet, so that no words are ever shown in another face first. */
const faces = (list: string, folder: string, rule: (face: Face) => string): string =>
  json<Face[]>(list)
    .map((face) => {
      const font = readFileSync(`${folder}/${face.file}`).toString('base64');
      return `@font-face{${rule(face)};font-display:block;src:url(data:font/woff2;base64,${font}) format("woff2")}\n`;
    })
    .join('');

/** `fonts.css`: the faces of the site, and those of the mathematics with the rules that set it. */
export const fonts = (): string =>
  [
    '/* TS Roman, TS Small, TS Display, TS Caps, TS Mono: modified, renamed subsets of Latin Modern (GUST Font License). KaTeX fonts and layout rules: unmodified (SIL OFL 1.1, MIT). Notices and the list of changes: licenses.txt. */\n',
    faces(
      `${LOOK}/fonts/faces.json`,
      `${LOOK}/fonts`,
      ({ family, weight, style }) => `font-family:"${family}";font-weight:${weight};font-style:${style}`,
    ),
    '/* KaTeX fonts (MIT / SIL OFL), the faces these pages use. */\n',
    faces(
      `${KATEX}/faces.json`,
      `${KATEX}/fonts`,
      ({ family, weight, style }) => `font-family:${family};font-style:${style};font-weight:${weight}`,
    ),
    '/* KaTeX layout rules */\n',
    text(`${KATEX}/katex.min.css`).replace(/@font-face\{[^}]*\}/g, ''),
    '\n',
  ].join('');
