/**
 * Make `packages/look/tokens.css` and `faces.css`, which nobody edits, from `tokens.json` and `fonts/faces.json`.
 *
 *     npm run look
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const look = (name: string): string => fileURLToPath(new URL(`../packages/look/${name}`, import.meta.url));
const read = <T>(name: string): T => JSON.parse(readFileSync(look(name), 'utf8'));

interface Face {
  readonly family: string;
  readonly weight: number;
  readonly style: string;
  readonly file: string;
}

const list = (tokens: Record<string, string>, indent = '  '): string =>
  Object.entries(tokens)
    .map(([name, value]) => `${indent}--${name}: ${value};\n`)
    .join('');

/** Paper, and the blackboard for a device that is dark, unless the reader has chosen one of the two. */
export function tokensCss(): string {
  const { paper, board } = read<Record<'paper' | 'board', Record<string, string>>>('tokens.json');
  return `:root {
  color-scheme: light;
${list(paper)}}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]):not([data-surface="paper"]) {
    color-scheme: dark;
${list(board, '    ')}  }
}
:root[data-theme="dark"]:not([data-surface="paper"]) {
  color-scheme: dark;
${list(board)}}
:root[data-surface="board"] {
  color-scheme: dark;
${list(board)}}
`;
}

export const facesCss = (): string =>
  read<Face[]>('fonts/faces.json')
    .map(
      ({ family, weight, style, file }) => `@font-face {
  font-family: "${family}";
  font-weight: ${weight};
  font-style: ${style};
  font-display: block;
  src: url("fonts/${file}") format("woff2");
}
`,
    )
    .join('');

const made = '/* Made by `npm run look`. Edit tokens.json and fonts/faces.json. */\n';
export const files = (): Readonly<Record<string, string>> => ({
  'tokens.css': made + tokensCss(),
  'faces.css': made + facesCss(),
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [name, text] of Object.entries(files())) writeFileSync(look(name), text);
}
