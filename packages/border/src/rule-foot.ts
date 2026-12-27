import { el } from './el.ts';
import { said } from './rule-map.ts';
import { type Knobs, left, type Rule, TRUE } from './rules.ts';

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

/** What a reader can change about a rule, at the foot of the mind while one is close. */
export class RuleFoot {
  readonly root = el('div', 'rule-foot');
  readonly #left = el('p');
  readonly #reset = el('button');
  readonly #power = line('How fast it fades with distance', 1, 3, 0.1);
  readonly #charge = line('Charge on the string', 0, 1, 0.01);

  constructor(knobs: () => Knobs, turn: (to: Knobs) => void) {
    this.#reset.type = 'button';
    this.#reset.textContent = 'Put it back';
    const words = el('div', 'rule-said');
    words.append(this.#left, this.#reset);
    this.root.append(this.#charge.label, this.#power.label, words);
    const set = (to: Knobs): void => {
      turn(to);
      this.#show(to);
    };
    this.#reset.addEventListener('click', () => set(TRUE));
    this.#power.input.addEventListener('input', () =>
      set({ ...knobs(), power: this.#power.input.valueAsNumber }),
    );
    this.#charge.input.addEventListener('input', () =>
      set({ ...knobs(), charge: this.#charge.input.valueAsNumber }),
    );
    this.#show(TRUE);
  }
  show(r: Rule | undefined): void {
    this.root.hidden = !r;
    this.#charge.label.hidden = r?.picture !== 'threads';
  }
  #show({ power, charge }: Knobs): void {
    this.#power.input.value = String(power);
    this.#charge.input.value = String(charge);
    this.#power.out.textContent = `r to the power ${said(power)}`;
    this.#charge.out.textContent = charge < 0.03 ? 'none' : charge < 0.45 ? 'a little' : 'a lot';
    const share = Math.round(left(2, power) * 100);
    const changed = power !== TRUE.power;
    this.#left.textContent = changed
      ? `Twice as far leaves ${share} in 100. The universe keeps its own rule.`
      : 'Twice as far leaves a quarter, as it is in the universe.';
    this.root.classList.toggle('rule-changed', changed);
    this.#reset.style.visibility = changed ? '' : 'hidden';
  }
}
