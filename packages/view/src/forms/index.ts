import { ASKS, type Form, isLife } from '../form.ts';
import { electron } from './electron.ts';
import { lives } from './lives.ts';
import { orbit } from './orbit.ts';
import { pendulum } from './pendulum.ts';

/** Everything that can be set in a page, by its name. Nothing in here needs a browser. */
export const forms: readonly Form[] = [electron, orbit, pendulum, ...lives];
const all = new Map(forms.map((f) => [f.id, f]));
export const formOf = (id: string): Form | undefined => all.get(id);

/**
 * What is wrong with an asking for one of them, in plain words, or nothing if all is well. `how` is what a page or a
 * recipe gives with the name: the numbers of the thing, and beside them `ago`, `scale` and `hold`.
 */
export function faults(id: string, how: Readonly<Record<string, unknown>> = {}): readonly string[] {
  const form = formOf(id);
  if (!form) return [`there is nothing called "${id}". There is ${listed(forms.map((f) => f.id))}`];
  const asks = ASKS.filter((k) => k === 'hold' || (k === 'ago' ? isLife(form.clock) : !!form.tall));
  const names = [...Object.keys(form.numbers), ...asks];
  return Object.entries(how).flatMap(([key, given]) => {
    if (!names.includes(key)) return [`"${id}" has nothing called "${key}". It has ${listed(names)}`];
    const n = typeof given === 'number' ? given : String(given).trim() === '' ? Number.NaN : Number(given);
    if (!Number.isFinite(n)) return [`"${key}" of "${id}" is a number, and "${given}" is not`];
    const m = form.numbers[key];
    if (!m) return key === 'scale' && n <= 0 ? [`"scale" of "${id}" is a length in metres`] : [];
    if (n < m.from || n > m.to)
      return [`"${key}" of "${id}" goes from ${m.from} to ${m.to}, and ${n} is not in that`];
    return m.step && Math.abs((n - m.from) / m.step - Math.round((n - m.from) / m.step)) > 1e-9
      ? [`"${key}" of "${id}" goes in steps of ${m.step}, and ${n} is not on one`]
      : [];
  });
}
const listed = (names: readonly string[]): string =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
