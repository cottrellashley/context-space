import tokens from '@hkp/look/tokens.json';
import type { Surface } from '@hkp/solid';

type Colour = readonly [number, number, number];
const hex = (s: string): Colour =>
  [1, 3, 5].map((i) => Number.parseInt(s.slice(i, i + 2), 16) / 255) as unknown as Colour;
/** The colours of the two surfaces, for anything else that is drawn in this way. */
export function surfaceOf(dark: boolean): Surface {
  const t = tokens[dark ? 'board' : 'paper'];
  const c = (k: keyof typeof t): Colour => hex(t[k]);
  return {
    dark,
    washes: {
      paper: c('paper'),
      matter: c('th-matter'),
      sea: c('th-sea'),
      // a star gives light, so on the blackboard its yellow is brighter than a wash would be
      warm: dark ? hex('#d6a546') : c('th-warm'),
      life: c('th-life'),
      mind: c('th-mind'),
      maths: c('th-maths'),
      ochre: c('th-ochre'),
      hot: hex(dark ? '#d9713a' : '#e07b3a'),
      ice: hex(dark ? '#dfe7e6' : '#ffffff'),
      ink: c('ink'),
    },
    lines: { ink: c('ink'), mind: c('sx-mind-line'), maths: c('sx-math-line'), ochre: c('th-ochre-line') },
    phases: dark
      ? [hex('#86a9c4'), hex('#a9c592'), hex('#b9a5dc'), hex('#7cc4c0')]
      : [hex('#4f7ea6'), hex('#5f8340'), hex('#7b62ab'), hex('#2b7f7c')],
  };
}
