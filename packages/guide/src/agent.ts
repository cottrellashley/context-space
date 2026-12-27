import type { Stage } from './stage.ts';
import type { Story } from './story.ts';
import { Hands } from './tools.ts';

/** What a model writes and is given, as in the Messages API. Whatever else is in there goes back as it came. */
export type Block =
  | { readonly type: 'text'; readonly text: string }
  | { readonly type: 'tool_use'; readonly id: string; readonly name: string; readonly input: unknown }
  | {
      readonly type: 'tool_result';
      readonly tool_use_id: string;
      readonly content: string;
      readonly is_error?: boolean;
    }
  | { readonly type: 'thinking' | 'redacted_thinking'; readonly [more: string]: unknown };
export interface Message {
  readonly role: 'user' | 'assistant';
  readonly content: readonly Block[];
}
export interface Reply {
  readonly content: readonly Block[];
  readonly stop_reason: string | null;
}
/** Whoever carries the messages to a model and back. A test can answer by itself. */
export type Mind = (messages: readonly Message[], signal: AbortSignal) => Promise<Reply>;

export type Doing = 'thinking' | 'look' | 'find' | 'read' | 'forms' | 'go' | 'tell';
export interface Heard {
  /** What it said in words. It is always its own, because only a scene can name its sources. */
  readonly say?: string;
  /** Why it could not go on. */
  readonly failed?: 'stopped' | 'refused' | 'too long' | 'unpaid' | 'broken';
}
/** What a mind throws when there is no credit left to ask with. Asking again does not help then. */
export class Unpaid extends Error {}
/** So many times it can turn to the model for one question. */
const TURNS = 14;

/**
 * The harness. Words go in, and out of a model come only more words; here some of them become acts, and what the acts did
 * goes back as words. The conversation is only ever added to.
 */
export class Agent {
  readonly #stage: Stage;
  readonly #mind: Mind;
  readonly #hands: Hands;
  readonly #doing: (what: Doing | undefined) => void;
  #said: Message[] = [];
  #busy: AbortController | undefined;

  constructor(o: {
    readonly stage: Stage;
    readonly mind: Mind;
    readonly tell: (story: Story) => void;
    readonly doing?: (what: Doing | undefined) => void;
  }) {
    this.#stage = o.stage;
    this.#mind = o.mind;
    this.#hands = new Hands(o.stage, o.tell);
    this.#doing = o.doing ?? (() => {});
  }
  get said(): readonly Message[] {
    return this.#said;
  }
  get busy(): boolean {
    return !!this.#busy;
  }
  stop(): void {
    this.#busy?.abort();
  }

  async ask(words: string): Promise<Heard> {
    this.stop();
    const own = new AbortController();
    this.#busy = own;
    // a question that came to nothing is forgotten, so that the next one begins from something whole
    const before = this.#said;
    const seen = `What is on the page now:\n${JSON.stringify(this.#stage.look())}`;
    let said: Message[] = [
      ...before,
      {
        role: 'user',
        content: [
          { type: 'text', text: words },
          { type: 'text', text: seen },
        ],
      },
    ];
    const failed = (why: NonNullable<Heard['failed']>): Heard => ({ failed: why });
    try {
      for (let turn = 0; turn < TURNS; turn++) {
        this.#doing('thinking');
        const { content, stop_reason } = await this.#mind(said, own.signal);
        if (own.signal.aborted) return failed('stopped');
        if (stop_reason === 'refusal') return failed('refused');
        if (stop_reason === 'max_tokens') return failed('too long');
        said = [...said, { role: 'assistant', content }];
        const calls = content.filter((b) => b.type === 'tool_use');
        if (stop_reason !== 'tool_use' || !calls.length) {
          this.#said = said;
          const say = content
            .flatMap((b) => (b.type === 'text' ? b.text : []))
            .join('\n')
            .trim();
          return say ? { say } : {};
        }
        const results: Block[] = [];
        for (const c of calls) {
          this.#doing(c.name as Doing);
          const { text, bad } = await this.#hands.do(c.name, c.input, own.signal);
          if (own.signal.aborted) return failed('stopped');
          results.push({
            type: 'tool_result',
            tool_use_id: c.id,
            content: text,
            ...(bad && { is_error: true }),
          });
        }
        said = [...said, { role: 'user', content: results }];
      }
      return failed('too long');
    } catch (e) {
      return failed(own.signal.aborted ? 'stopped' : e instanceof Unpaid ? 'unpaid' : 'broken');
    } finally {
      if (this.#busy === own) {
        this.#busy = undefined;
        this.#doing(undefined);
      }
    }
  }
}
