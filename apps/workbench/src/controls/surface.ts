import { make, mark } from '../make.ts';

/** The site keeps the reader's choice under this name, so that one choice holds for both. */
const KEY = 'ts.surface.v1';
type Surface = 'paper' | 'board';

const root = document.documentElement;
const now = (): Surface =>
  getComputedStyle(root).getPropertyValue('--surface').trim() === 'board' ? 'board' : 'paper';

/** To the other surface. A choice is kept only if it differs from what the reader's device would give. */
function turn(): void {
  const want: Surface = now() === 'board' ? 'paper' : 'board';
  delete root.dataset.surface;
  const own = now() === want;
  if (!own) root.dataset.surface = want;
  try {
    if (own) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, want);
  } catch {
    // a browser that keeps nothing still shows the other surface
  }
}

/** The disc that is half dark. It turns the paper over to the blackboard, and back. */
export function surfaceButton(): HTMLButtonElement {
  const name = (): string => (now() === 'board' ? 'Switch to paper' : 'Switch to the blackboard');
  const button = make(
    'button',
    { class: 'glyph', type: 'button', on: { click: turn } },
    mark(
      'svg',
      { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
      mark('circle', { cx: 12, cy: 12, r: 8, class: 'line' }),
      mark('path', { d: 'M12 4a8 8 0 0 1 0 16z', class: 'solid' }),
    ),
  );
  const label = (): void => button.setAttribute('aria-label', name());
  // there is one of these on each page, and either may have been used
  new MutationObserver(label).observe(root, { attributes: true, attributeFilter: ['data-surface'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', label);
  label();
  return button;
}
