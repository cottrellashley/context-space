import { el } from './el.ts';
import { said } from './rule-map.ts';
import { type Knobs, left, type Rule, round, TRUE } from './rules.ts';

/** One thing that can be changed, as a line with a mark on it. */
function line(name: string, from: number, to: number, step: number) {
  const input = el('input', 'rule-line');
  Object.assign(input, { type: 'range', min: String(from), max: String(to), step: String(step) });
  const out = el('output');
  const label = el('label', 'rule-knob');
  const words = el('span');
  words.textContent = name;
  label.append(words, out, input);
  return { label, input, out };
}

type Key = keyof Knobs;
/** Each thing that can be changed: its name, how far it goes, and what is said of it beside the line and under it. */
const CHANGES: Readonly<
  Record<
    Key,
    {
      readonly name: string;
      readonly line: readonly [from: number, to: number, step: number];
      readonly out: (v: number) => string;
      readonly say?: (v: number) => string;
    }
  >
> = {
  charge: {
    ...{ name: 'Charge', line: [0, 1, 0.01] },
    out: (v) => (v < 0.03 ? 'none' : v < 0.45 ? 'a little' : 'a lot'),
  },
  power: {
    ...{ name: 'Fading with distance', line: [1, 3, 0.1] },
    out: (v) => `power ${said(v)}`,
    say: (v) =>
      v === TRUE.power
        ? 'Twice as far leaves a quarter, as it is in the universe.'
        : `Twice as far leaves ${Math.round(left(2, v) * 100)} in 100. The universe keeps its own rule.`,
  },
  pull: {
    ...{ name: 'Pull of the nucleus', line: [0.5, 3, 0.1] },
    out: (v) => `times ${said(v)}`,
    say: (v) =>
      v === TRUE.pull
        ? 'This is hydrogen. Pull harder, and the cloud shrinks.'
        : `The cloud is ${said(1 / v)} times as wide as that of hydrogen.`,
  },
  sides: {
    ...{ name: 'Sides', line: [3, 96, 1] },
    out: (v) => String(v),
    say: (v) => {
      const [least, most] = round(v);
      // rounded away from pi, so that it is always between the two
      const [a, b] = [Math.floor(least * 1e4 + 1e-6) / 1e4, Math.ceil(most * 1e4) / 1e4];
      return `Pi is more than ${a.toFixed(4)} and less than ${b.toFixed(4)}.`;
    },
  },
};
const KEYS = Object.keys(CHANGES) as Key[];

/** What a reader can change about a rule, at the foot of the mind while one is close. */
export class RuleFoot {
  readonly root = el('div', 'rule-foot');
  readonly #say = el('p');
  readonly #reset = el('button');
  readonly #lines = Object.fromEntries(
    KEYS.map((k) => [k, line(CHANGES[k].name, ...CHANGES[k].line)]),
  ) as Record<Key, ReturnType<typeof line>>;
  readonly #knobs: () => Knobs;
  #rule: Rule | undefined;

  constructor(knobs: () => Knobs, turn: (to: Knobs) => void) {
    this.#knobs = knobs;
    this.#reset.type = 'button';
    this.#reset.textContent = 'Put it back';
    const words = el('div', 'rule-said');
    words.append(this.#say, this.#reset);
    this.root.hidden = true;
    this.root.append(...KEYS.map((k) => this.#lines[k].label), words);
    const set = (to: Knobs): void => {
      turn(to);
      this.#tell();
    };
    this.#reset.addEventListener('click', () => set(TRUE));
    for (const k of KEYS) {
      const { input } = this.#lines[k];
      input.addEventListener('input', () => set({ ...knobs(), [k]: input.valueAsNumber }));
    }
  }
  show(r: Rule | undefined): void {
    if (r === this.#rule) return;
    this.#rule = r;
    this.root.hidden = !r;
    for (const k of KEYS) this.#lines[k].label.hidden = !r?.change.includes(k);
    this.#tell();
  }
  #tell(): void {
    const now = this.#knobs();
    const own = this.#rule?.change ?? [];
    for (const k of own) {
      const { input, out } = this.#lines[k];
      input.value = String(now[k]);
      out.textContent = CHANGES[k].out(now[k]);
    }
    const last = own.at(-1);
    this.#say.textContent = last ? (CHANGES[last].say?.(now[last]) ?? '') : '';
    const changed = own.some((k) => CHANGES[k].say && now[k] !== TRUE[k]);
    // where there is only one line, there is room for what is said under it
    this.root.classList.toggle('rule-told', changed || own.length < 2);
    this.#reset.style.visibility = changed ? '' : 'hidden';
  }
}
