import { VIEWS } from './views.ts';

/** The first third of the line is the years of building. The rest runs evenly to our own time. */
const PARTS = [
  [0, -444.6],
  [330, -439.6],
  [1000, 2026.9],
] as const;

export function yearAt(x: number): number {
  const i = x <= PARTS[1][0] ? 0 : 1;
  const [a, b] = [PARTS[i]!, PARTS[i + 1]!];
  return a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
}

export function placeOf(year: number): number {
  const i = year <= PARTS[1][1] ? 0 : 1;
  const [a, b] = [PARTS[i]!, PARTS[i + 1]!];
  return a[0] + ((year - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Years before our era have no year 0 in between: -443 is 444 BC. */
export function told(year: number): string {
  const whole = Math.floor(year);
  const name = whole <= 0 ? `${1 - whole} BC` : `${whole}`;
  return year < -438 ? `${MONTHS[Math.floor((year - whole) * 12)]} ${name}` : name;
}

function state(year: number): string {
  if (year < -443.95) return 'The headland before the marble temple';
  if (year < -439.9) return 'The temple being built';
  if (year < 480) return 'The temple of Poseidon at Sounion';
  if (year < 1676) return 'The temple falling to ruin';
  return 'What is left of the temple';
}

/** The line of years at the foot of the page, and the keys. */
export function panel(now: { year: number; look: string }, stand: (view: string, more: object) => void) {
  const form = document.querySelector('form')!;
  const line = form.querySelector('input')!;
  const when = form.querySelector('#when')!;
  form.hidden = false;
  form.addEventListener('submit', (e) => e.preventDefault());
  line.addEventListener('input', () => {
    now.year = yearAt(Number(line.value));
  });
  addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key.toLowerCase() === 'l') now.look = now.look === 'real' ? 'drawn' : 'real';
    const view = Object.keys(VIEWS)[Number(e.key) - 1];
    if (view) stand(view, { year: now.year, look: now.look });
  });
  let last = '';
  return (more: string) => {
    form.className = now.look === 'real' ? '' : 'page';
    if (document.activeElement !== line) line.value = String(placeOf(now.year));
    const text = `${state(now.year)}, ${told(now.year)}${more}`;
    if (text !== last) when.textContent = last = text;
  };
}
