import { between } from '@hkp/assets/solid';
import { aboutZ, ball, bead, Maker, type Piece, type Vec } from '@hkp/solid';
import type { Form, Handle, Living, Numbers, Told } from '../form.ts';
import { sayLength, sayNumber } from '../form.ts';
import { sayTime } from './orbit.ts';
import { Pen } from './pen.ts';
import { lasts, type Swing, swingAt, swingFrom } from './swing.ts';

const TURN = Math.PI / 180;
/** Pictures of where it was, so many in the time of a swing. */
const WERE = 40;
const beam = new Maker().block([0, 0, 0], [0.2, 0.022, 0.05]).shape('beam');
/** What pulls it down elsewhere, from NASA's planetary fact sheet. */
const WORLDS = [
  [1.6, 'on the Moon'],
  [3.7, 'on Mars'],
  [8.9, 'on Venus'],
  [9.8, 'on the Earth'],
  [23.1, 'on Jupiter'],
] as const;

const rootOf = (n: Numbers): number => Math.sqrt(n.gravity! / n.length!);
const start = (n: Numbers, t: number): Swing => swingFrom(rootOf(n), n.swing! * TURN, 0, t);

class Hanging implements Living {
  #swing: Swing;
  #numbers: Numbers;
  /** While a hand has it, its angle, and how far it is from low to high in the picture. */
  #held: number | undefined;
  #room = 0;
  #begun = false;
  readonly #pen = new Pen(WERE + 12);
  constructor(numbers: Numbers) {
    this.#numbers = numbers;
    this.#swing = start(numbers, 0);
  }

  /** It hangs from high up, unless it swings so far that it needs room above. */
  #frame({ numbers, went }: Told): readonly [top: number, long: number] {
    const over = this.#swing.part >= 1 || numbers.swing! > 88 ? 1 : 0;
    this.#room += (over - this.#room) * (this.#begun ? 1 - Math.exp(-went * 4) : 1);
    this.#begun = true;
    return [0.4 - 0.38 * this.#room, 0.76 - 0.36 * this.#room];
  }
  #angle(t: number): number {
    return this.#held ?? swingAt(this.#swing, t)[0];
  }

  pieces(told: Told): readonly Piece[] {
    const { numbers, t } = told;
    if (numbers !== this.#numbers) {
      const was = this.#numbers;
      this.#numbers = numbers;
      if (numbers.swing !== was.swing) this.#swing = start(numbers, t);
      else if (rootOf(numbers) !== rootOf(was)) {
        // it goes on from where it is, as high as before
        const [angle, speed] = swingAt(this.#swing, t);
        this.#swing = swingFrom(rootOf(numbers), angle, (speed * rootOf(numbers)) / rootOf(was), t);
      }
    }
    const [top, long] = this.#frame(told);
    const from: Vec = [0, top, 0];
    const at = (angle: number, far = long): Vec => [Math.sin(angle) * far, top - Math.cos(angle) * far, 0];
    const angle = this.#angle(t);
    const pen = this.#pen.begin();
    if (this.#held === undefined) {
      // where it was, at even steps of time: far apart where it is quick, and close together where it turns
      const step = lasts(this.#swing) / WERE;
      const latest = Math.floor(t / step);
      for (let i = 0; i < WERE * 0.55; i++) {
        const then = (latest - i) * step;
        const [a] = swingAt(this.#swing, then);
        const pale = 1 - (t - then) / (step * WERE * 0.55);
        pen.line(at(a, long * 0.86), at(a, long * 0.955), 0.1 + 0.7 * pale);
      }
    }
    // straight down
    for (let i = 0; i < 9; i++) pen.line(at(0, long * (0.12 + i * 0.1)), at(0, long * (0.15 + i * 0.1)), 0.5);
    const bob = at(angle);
    return [
      {
        shape: beam,
        at: [0, top + 0.03 - 0.03 * this.#room, -0.02 - 0.05 * this.#room],
        wash: 'ochre',
        outline: 1.1,
      },
      between(from, at(angle, long * 0.97), 0.0085, 'paper'),
      { shape: bead, at: from, size: 0.018, wash: 'matter' },
      { shape: ball, at: bob, size: 0.062, turn: aboutZ(angle), wash: 'warm', outline: 1.2 },
      pen.piece('ink', 1.1),
    ];
  }

  readonly handle: Handle = {
    at: (told) => {
      const [top, long] = this.#frame({ ...told, went: 0 });
      const a = this.#angle(told.t);
      return [Math.sin(a) * long, top - Math.cos(a) * long, 0];
    },
    pull: (to, told) => {
      const [top] = this.#frame({ ...told, went: 0 });
      this.#held = Math.atan2(to[0], top - to[1]);
      return undefined;
    },
    let: (way, told) => {
      const angle = this.#held ?? 0;
      this.#held = undefined;
      const [, long] = this.#frame({ ...told, went: 0 });
      const speed = (way[0] * Math.cos(angle) + way[1] * Math.sin(angle)) / long;
      this.#swing = swingFrom(rootOf(told.numbers), angle, speed, told.t);
      const high = this.#swing.part >= 1 ? 179 : (2 * Math.asin(Math.sqrt(this.#swing.part))) / TURN;
      this.#numbers = { ...told.numbers, swing: Math.max(1, Math.min(179, high)) };
      return this.#numbers;
    },
  };

  words(): string {
    if (this.#held !== undefined) return 'Let it go.';
    const time = sayTime(lasts(this.#swing));
    return this.#swing.part >= 1 ? `Once round takes ${time}.` : `There and back takes ${time}.`;
  }
}

export const pendulum: Form = {
  id: 'pendulum',
  name: 'A pendulum',
  say: 'A weight swings on a rod. Fine strokes show where it was, at even steps of time.',
  numbers: {
    length: { name: 'How long it is', from: 0.1, to: 100, at: 1, log: true, say: sayLength },
    swing: {
      name: 'How far it swings',
      from: 1,
      to: 179,
      at: 35,
      say: (v) => `${sayNumber(Math.round(v))} degrees`,
    },
    gravity: {
      name: 'How hard it is pulled down',
      from: 1,
      to: 25,
      at: 9.81,
      log: true,
      say: (v) => {
        const world = WORLDS.find((w) => Math.abs(w[0] - v) < w[0] * 0.012);
        return world ? `as ${world[1]}` : `${sayNumber(v)} metres a second, each second`;
      },
    },
  },
  clock: {
    pace: () => 1,
    say: (t: number) => `${sayNumber(Math.floor(t), 6)} second${Math.floor(t) === 1 ? '' : 's'}`,
  },
  tall: (n) => n.length! / 0.76,
  wide: 1,
  stand: [0.42, 0.1],
  begin: (n) => new Hanging(n),
};
