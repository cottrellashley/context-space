import type { Figure } from '../types.ts';
import { svg } from './draw.ts';
import outlines from './land.json' with { type: 'json' };

/** The land at five dates, all at one scale. What is new since the one before is in colour. */
export function land(): Figure {
  const last = outlines.at(-1)!.path;
  const beside = outlines.map(({ path }, i) => {
    const before = outlines[i - 1]?.path;
    return svg(
      'svg',
      { viewBox: '-103 -75 142 104', class: 'side-land', 'aria-hidden': 'true' },
      svg('path', { d: last, class: 'side-later' }),
      svg('path', { d: path, class: 'side-new' }),
      ...(before ? [svg('path', { d: before, class: 'side-old' })] : []),
      svg('path', { d: path, class: 'side-edge' }),
    );
  });
  const words = document.createElement('p');
  words.className = 'side-gloss';
  words.textContent =
    'Yellow is new since the date before. This source fills in Louisiana and the west later than the claims to them.';
  return { el: words, beside };
}
