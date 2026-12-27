import { Agent, type Doing, type Heard, type Playing, type Story, Teller } from '@hkp/guide';
import { example } from './example.ts';
import { awake, mind } from './mind.ts';
import type { UniverseStage } from './stage.ts';

const DOING: Readonly<Record<Doing, string>> = {
  thinking: 'Thinking',
  look: 'Looking at the page',
  find: 'Searching the records',
  read: 'Reading the records',
  forms: 'Finding out who was there',
  go: 'On the way',
  tell: 'Setting the scene',
};
const FAILED: Readonly<Record<NonNullable<Heard['failed']>, string>> = {
  stopped: '',
  refused: 'The guide cannot help with this one.',
  'too long': 'That became too long. Ask for a smaller part of it.',
  unpaid: 'There is no credit left to ask the guide with.',
  broken: 'The guide could not be reached. Ask again in a moment.',
};
const ACTED = 'The people and things in this scene are examples.';
const OWN = 'In the guide’s own words, not from the records.';

type Child = Node | string;
function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}

/** Where a reader asks, and where what the guide says stands. All of it is words on the page, over the universe. */
export class Guide {
  readonly #root: HTMLElement;
  readonly #stage: UniverseStage;
  readonly #teller: Teller;
  readonly #agent: Agent;
  readonly #open: (id: string) => void;
  readonly #nameOf: (id: string) => string | undefined;
  readonly #input = make('input', {
    ...{ type: 'text', maxLength: 600, autocomplete: 'off' },
    placeholder: 'Ask about what you see, or ask for a story',
  });
  readonly #form = make('form', {}, this.#input);
  readonly #note = make('p', { className: 'note' });
  readonly #told = make('div', { className: 'told' });
  #on: boolean | undefined;
  #asks = false;
  #doing: Doing | undefined;
  #words = '';

  constructor(o: {
    readonly root: HTMLElement;
    readonly stage: UniverseStage;
    readonly open: (id: string) => void;
    readonly nameOf: (id: string) => string | undefined;
  }) {
    [this.#root, this.#stage, this.#open, this.#nameOf] = [o.root, o.stage, o.open, o.nameOf];
    this.#input.setAttribute('aria-label', 'Ask the guide');
    this.#note.setAttribute('role', 'status');
    this.#told.setAttribute('aria-live', 'polite');
    this.#teller = new Teller(o.stage, (now) => this.#tell(now));
    this.#agent = new Agent({
      ...{ stage: o.stage, mind, tell: (story: Story) => this.play(story) },
      doing: (what) => {
        this.#doing = what;
        this.#write();
      },
    });
    o.root.append(this.#told, this.#form, this.#note);
    this.#form.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.#ask(this.#input.value.trim());
    });
    // the universe listens to keys as well, and nobody who writes wants to turn it
    o.root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.close();
      e.stopPropagation();
    });
    this.#write();
  }
  /** Whether anything of it is on the page. */
  get there(): boolean {
    return !this.#root.hidden;
  }
  get playing(): Playing | undefined {
    return this.#teller.now;
  }
  open(): void {
    this.#asks = true;
    this.#write();
    this.#input.focus({ preventScroll: true });
    if (this.#on === undefined)
      void awake().then((on) => {
        this.#on = on;
        this.#write();
        if (on) this.#input.focus({ preventScroll: true });
      });
  }
  close(): void {
    this.#agent.stop();
    this.#teller.close();
    [this.#asks, this.#words] = [false, ''];
    this.#write();
  }
  play(story: Story): void {
    this.#words = '';
    this.#teller.play(story);
  }
  step(dt: number): void {
    this.#teller.step(dt);
  }
  /** The reader has taken the view into their own hands, so the story waits. */
  yield(): void {
    if (this.#stage.leads) return;
    this.#teller.hold(true);
  }

  async #ask(words: string): Promise<void> {
    if (!words || !this.#on) return;
    this.#words = '';
    this.#input.value = '';
    const { say, failed } = await this.#agent.ask(words);
    // another question took its place
    if (this.#agent.busy) return;
    if (failed) this.#words = FAILED[failed];
    else if (say && !this.#teller.now) this.#words = say;
    if (failed === 'broken' || failed === 'unpaid') this.#input.value = words;
    this.#write();
  }

  #write(): void {
    const now = this.#teller.now;
    this.#root.hidden = !this.#asks && !now;
    const page = this.#root.closest<HTMLElement>('#open');
    page?.toggleAttribute('data-tells', !!now);
    this.#form.hidden = !this.#asks || !this.#on || (!!now && !now.held && !this.#doing);
    const line = (text: string, act: () => void): HTMLButtonElement => {
      const b = make('button', { type: 'button', textContent: text });
      b.addEventListener('click', act);
      return b;
    };
    const parts: Child[] = [];
    if (this.#doing)
      parts.push(
        `${DOING[this.#doing]}. `,
        line('Stop', () => this.#agent.stop()),
      );
    else if (this.#asks && !now) {
      if (this.#words) parts.push(this.#words);
      else if (this.#on === false)
        parts.push(
          'The guide is not awake on this page. Here is a story that needs no guide: ',
          line(example.title, () => this.play(example)),
        );
      else if (this.#on)
        parts.push(
          'Or see a story that is already made: ',
          line(example.title, () => this.play(example)),
        );
      parts.push(
        ' ',
        line('Close', () => this.close()),
      );
    }
    this.#note.hidden = !parts.length;
    this.#note.replaceChildren(...parts);
    this.#note.classList.toggle('says', !this.#doing && !!this.#words);
  }
  #tell(now: Playing | undefined): void {
    this.#told.hidden = !now;
    this.#write();
    if (!now) {
      this.#told.replaceChildren();
      return;
    }
    const { story, scene, coming, held, over } = now;
    const { say, from, own, acted } = this.#stage.now!;
    const button = (text: string, act: () => void, off = false): HTMLButtonElement => {
      const b = make('button', { type: 'button', textContent: text, disabled: off });
      b.addEventListener('click', act);
      return b;
    };
    const source = make('p', { className: 'from' });
    if (own) source.append(OWN);
    else {
      source.append('From the records: ');
      from.forEach((id, i) => {
        if (i) source.append(', ');
        source.append(button(this.#nameOf(id) ?? id, () => this.#open(id)));
      });
      source.append('.');
    }
    if (acted) source.append(` ${ACTED}`);
    const many = story.scenes.length;
    this.#told.replaceChildren(
      make(
        'p',
        { className: 'title' },
        make('span', { textContent: story.title }),
        make('i', { textContent: many > 1 ? ` a story, ${scene + 1} of ${many}` : ' an explanation' }),
      ),
      make('p', { className: 'say', textContent: coming ? '' : say }),
      ...(coming ? [make('p', { className: 'from', textContent: 'On the way.' })] : [source]),
      make(
        'p',
        { className: 'ways' },
        button(over ? 'Tell it again' : held ? 'Go on' : 'Hold', () => this.#teller.hold(!held, true)),
        ...(many > 1
          ? [
              button('Back', () => this.#teller.scene(scene - 1), scene === 0),
              button('Next', () => this.#teller.scene(scene + 1), scene === many - 1),
            ]
          : []),
        button('Leave the story', () => {
          this.#teller.close();
        }),
      ),
    );
  }
}
