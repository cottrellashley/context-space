import { placeOf, state, told, yearAt } from '../../look/src/panel.ts';

/** How long the whole line of years takes when it runs by itself, in seconds. */
const RUN = 40;

/** The line of years and the line of hours at the foot of the page. */
export function panel(goal: { year: number }, time: { goal: number; runs: boolean }) {
  const form = document.querySelector('form')!;
  const years = form.querySelector<HTMLInputElement>('#year')!;
  const hours = form.querySelector<HTMLInputElement>('#hour')!;
  const when = form.querySelector('#when')!;
  form.hidden = false;
  form.addEventListener('submit', (e) => e.preventDefault());
  years.addEventListener('input', () => {
    goal.year = yearAt(Number(years.value));
    time.runs = false;
  });
  // the cape is two hours ahead of universal time
  hours.addEventListener('input', () => {
    time.goal = Number(hours.value) / 60 - 2;
  });
  let last = '';
  return {
    /** The year after so many thousandths of a second, when the years run. From the end they begin again. */
    runs(year: number, passed: number): number {
      const next = placeOf(year) + passed / RUN;
      return yearAt(next > 1000 ? 0 : next);
    },
    show(year: number, hour: number, more: string, dark: boolean) {
      form.className = dark ? '' : 'page';
      if (document.activeElement !== years || time.runs) years.value = String(placeOf(year));
      const minutes = Math.round(((((hour + 2) % 24) + 24) % 24) * 60) % 1440;
      if (document.activeElement !== hours) hours.value = String(minutes);
      const clock = `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
      const text = `${state(year)}, ${told(year)}, ${clock}${more}`;
      if (text !== last) when.textContent = last = text;
    },
  };
}
