import { VIEWS } from './views.ts';

/** The first third of the line is the years of building. The rest runs evenly to our own time. */
const PARTS = [
  [0, -443.8],
  [330, -438.6],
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
  return year < -437 ? `${MONTHS[Math.floor((year - whole) * 12)]} ${name}` : name;
}

export function state(year: number): string {
  if (year < -443.3) return 'The headland before the marble temple';
  if (year < -439.1) return 'The temple being built';
  if (year < 480) return 'The temple of Poseidon at Sounion';
  if (year < 1676) return 'The temple falling to ruin';
  return 'What is left of the temple';
}

/** The hour at the cape, two hours ahead of universal time. */
const hourOf = (when: Date) => (when.getTime() / 3_600_000 + 2) % 24;

/** The line of years and the line of hours at the foot of the page, and the keys. */
export function panel(
  now: { year: number; look: string; when: Date },
  stand: (view: string, more: object) => void,
) {
  const form = document.querySelector('form')!;
  const line = form.querySelector<HTMLInputElement>('#year')!;
  const hours = form.querySelector<HTMLInputElement>('#hour')!;
  const when = form.querySelector('#when')!;
  form.hidden = false;
  form.addEventListener('submit', (e) => e.preventDefault());
  line.addEventListener('input', () => {
    now.year = yearAt(Number(line.value));
  });
  hours.addEventListener('input', () => {
    now.when = new Date(now.when.getTime() + (Number(hours.value) / 60 - hourOf(now.when)) * 3_600_000);
  });
  addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key.toLowerCase() === 'l') now.look = now.look === 'real' ? 'drawn' : 'real';
    const view = Object.keys(VIEWS)[Number(e.key) - 1];
    if (view) stand(view, { year: now.year, look: now.look });
  });
  let last = '';
  return (more: string, dark: boolean) => {
    form.className = now.look === 'real' || dark ? '' : 'page';
    if (document.activeElement !== line) line.value = String(placeOf(now.year));
    const minutes = Math.round(hourOf(now.when) * 60) % 1440;
    if (document.activeElement !== hours) hours.value = String(minutes);
    const clock = `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
    const text = `${state(now.year)}, ${told(now.year)}, ${clock}${more}`;
    if (text !== last) when.textContent = last = text;
  };
}
