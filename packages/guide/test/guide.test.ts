import { describe, expect, it } from 'vitest';
import {
  Agent,
  type Aim,
  type Block,
  type Card,
  filledIn,
  type Message,
  type Mind,
  type Moment,
  momentOf,
  numbersIn,
  type Reply,
  type Stage,
  type Story,
  Teller,
  troublesWith,
  Unpaid,
} from '../src/index.ts';

const DETROIT = [-83.099, 42.41] as const;
const cards: Record<string, Card> = {
  line: {
    ...{
      id: 'line',
      name: 'The moving assembly line',
      type: 'event',
      say: 'The cars now come to the workers.',
    },
    ...{
      stays: [{ when: '1913-10-07', at: DETROIT }],
      ties: [],
      sources: [{ title: 'A page', url: 'https://example.org' }],
    },
  },
  ford: {
    id: 'ford',
    name: 'Henry Ford',
    type: 'person',
    say: 'He made cars.',
    stays: [],
    ties: [],
    sources: [],
  },
};
/** A world that draws nothing and only writes down what it was asked. */
class Paper implements Stage {
  readonly went: Aim[] = [];
  shown: Moment | undefined;
  arrive: () => void = () => {};
  waits = false;
  look = () => ({
    object: 'earth',
    name: 'Detroit',
    say: '',
    across: 25,
    year: 1913.77,
    at: DETROIT,
    sees: [],
  });
  find = (words: string) =>
    Object.values(cards).filter((c) => c.name.toLowerCase().includes(words.toLowerCase()));
  read = (id: string) => cards[id];
  forms = (_: readonly [number, number], year: number) => [
    { id: 'worker', name: 'Worker', what: 'person' as const, say: '', wide: 0.6 },
    ...(year > 1908 ? [{ id: 'car', name: 'Car', what: 'vehicle' as const, say: '', wide: 3.4 }] : []),
  ];
  ground = (aim: Aim) => aim.at ?? cards[aim.to ?? '']?.stays[0]?.at;
  go(aim: Aim): Promise<void> {
    this.went.push(aim);
    return this.waits
      ? new Promise((r) => {
          this.arrive = r;
        })
      : Promise.resolve();
  }
  show(m: Moment | undefined): void {
    this.shown = m;
  }
}
const view = { at: DETROIT, across: 25, year: 1913.77 };
const story: Story = {
  title: 'The line',
  cast: [
    { id: 'w', form: 'worker' },
    { id: 'c', form: 'car' },
  ],
  scenes: [
    {
      ...{ view, lasts: 10, say: 'In 1913 the cars come to the workers.', from: ['line'], points: ['c'] },
      moves: [
        { who: 'w', path: [[0, 5]], faces: 'c' },
        {
          who: 'c',
          path: [
            [-8, 8],
            [0, 8],
            [0, 12],
          ],
          from: 2,
          to: 8,
        },
      ],
    },
    { view, lasts: 5, say: 'Picture a queue that moves.', own: true },
  ],
};
const read = new Map(Object.entries(cards));
const but = (scene: Partial<Story['scenes'][number]>): Story => ({
  ...story,
  scenes: [{ ...story.scenes[0]!, ...scene }],
});
const wrong = (s: Story, known = read) => troublesWith(s, new Paper(), known);

describe('a story', () => {
  it('says where everybody is at any second, forwards and backwards', () => {
    const at = (sec: number) => momentOf(story, 0, sec).players.find((p) => p.id === 'c')!;
    expect(at(0)).toMatchObject({ at: [-8, 8], gone: 0, pace: 0 });
    expect(at(4)).toMatchObject({ at: [-4, 8], turn: 0, gone: 4, pace: 2 });
    expect(at(7).turn).toBeCloseTo(Math.PI / 2);
    expect(at(9)).toMatchObject({ at: [0, 12], gone: 12, pace: 0 });
    expect(at(4)).toEqual(at(4));
  });
  it('turns whoever stands to the one they face', () => {
    const w = momentOf(story, 0, 9).players.find((p) => p.id === 'w')!;
    expect(w.turn).toBeCloseTo(Math.PI / 2);
  });
  it('says whether its words are the agent’s own and whether anybody is made up', () => {
    expect(momentOf(story, 0, 0)).toMatchObject({ own: false, acted: true, from: ['line'] });
    expect(momentOf(story, 1, 0)).toMatchObject({ own: true, acted: false });
  });
  it('gives each scene the whole of its view', () => {
    const s = filledIn(
      {
        title: '',
        scenes: [
          { view: { across: 9 }, say: '' },
          { view: { to: 'line' }, say: '' },
        ],
      },
      view,
    );
    expect(s.scenes.map((x) => x.view)).toEqual([
      { ...view, across: 9 },
      { to: 'line', across: 9, year: 1913.77 },
    ]);
  });
});

describe('what a story may not do', () => {
  it('lets a good one pass', async () => expect(await wrong(story)).toEqual([]));
  it.each<[string, Story, RegExp]>([
    [
      'uses a form from another time',
      but({ view: { ...view, year: 1890 }, say: 'Look.' }),
      /not there in 1890/,
    ],
    ['names no source', but({ from: [] }), /neither which records/],
    ['says a number that its source does not have', but({ say: 'It made 250 cars.' }), /says 250/],
    ['points at nothing', but({ points: ['moon'] }), /points at "moon"/],
    ['goes to nothing', but({ view: { ...view, to: 'atlantis' } }), /not in the records/],
    [
      'hurries',
      but({
        moves: [
          {
            who: 'w',
            path: [
              [0, 0],
              [0, 50],
            ],
            from: 0,
            to: 2,
          },
        ],
      }),
      /25 metres a second/,
    ],
    ['lets actors be seen from too far off', but({ view: { ...view, across: 1e6 } }), /at most 400 metres/],
    ['has actors nowhere', but({ view: { across: 25 } }), /needs a place on the Earth/],
    [
      'lets an actor play a real person',
      { ...story, cast: [{ id: 'w', form: 'worker', name: 'Henry Ford' }, story.cast![1]!] },
      /real person/,
    ],
  ])('is told when it %s', async (_, s, why) => expect((await wrong(s)).join('\n')).toMatch(why));
  it('is told when it names a record that was not read', async () =>
    expect((await wrong(story, new Map())).join()).toMatch(/not read it/));
  it('finds numbers as they are written', () =>
    expect(numbersIn('In 1913 some 15,000,000 were made in 5 ways, 3.4 m long')).toEqual([
      '1913',
      '15000000',
      '3.4',
    ]));
});

describe('telling it', () => {
  const settle = () => new Promise((r) => setTimeout(r));
  it('waits until the eye is there, goes on to the next scene and stops at the end', async () => {
    const stage = new Paper();
    stage.waits = true;
    const p = new Teller(stage);
    p.play(story);
    p.step(3);
    expect(p.now).toMatchObject({ sec: 0, coming: true });
    stage.arrive();
    await settle();
    p.step(3);
    expect(p.now).toMatchObject({ sec: 3, coming: false });
    p.step(9);
    // the same view, so nobody sets out again
    expect(p.now).toMatchObject({ scene: 1, coming: false });
    expect(stage.went).toHaveLength(1);
    p.step(9);
    expect(p.now).toMatchObject({ over: true, held: true });
    p.close();
    expect(stage.shown).toBeUndefined();
  });
  it('gives way to the reader, and takes them back when it goes on', async () => {
    const stage = new Paper();
    const p = new Teller(stage);
    p.play(story);
    await settle();
    p.step(2);
    p.hold(true);
    p.step(5);
    expect(p.now).toMatchObject({ sec: 2, held: true });
    p.hold(false, true);
    await settle();
    expect(stage.went).toHaveLength(2);
    expect(p.now).toMatchObject({ sec: 2, held: false, coming: false });
  });
  it('does not go on by itself after it was held on the way', async () => {
    const stage = new Paper();
    stage.waits = true;
    const p = new Teller(stage);
    p.play(story);
    p.hold(true);
    stage.arrive();
    await settle();
    p.step(5);
    expect(p.now).toMatchObject({ sec: 0, held: true });
  });
});

/** A model that says what it was told to say, one turn after another. */
const scripted = (...turns: readonly Block[][]): { mind: Mind; heard: (readonly Message[])[] } => {
  const heard: (readonly Message[])[] = [];
  return {
    heard,
    mind: async (messages): Promise<Reply> => {
      heard.push(messages);
      const content = turns[heard.length - 1]!;
      return { content, stop_reason: content.some((b) => b.type === 'tool_use') ? 'tool_use' : 'end_turn' };
    },
  };
};
const use = (name: string, input: unknown, id = name): Block => ({ type: 'tool_use', id, name, input });
const resultsIn = (m: Message) => m.content.filter((b) => b.type === 'tool_result');

describe('the agent', () => {
  it('looks things up, is put right, and tells a story', async () => {
    const stage = new Paper();
    const told: Story[] = [];
    const { mind, heard } = scripted(
      [
        { type: 'thinking', thinking: '', signature: 'x' },
        use('find', { words: 'assembly' }),
        use('forms', { at: DETROIT, year: 1913.77 }),
      ],
      [use('tell', story)],
      [use('read', { ids: ['line', 'nothing'] })],
      [use('tell', story)],
      [],
    );
    const agent = new Agent({ stage, mind, tell: (s) => told.push(s) });
    expect(await agent.ask('How did the line work?')).toEqual({});
    expect(told).toHaveLength(1);
    expect(resultsIn(heard[1]!.at(-1)!)).toHaveLength(2);
    expect(resultsIn(heard[2]!.at(-1)!)[0]).toMatchObject({
      is_error: true,
      content: expect.stringMatching(/not read it/),
    });
    expect(resultsIn(heard[4]!.at(-1)!)[0]).not.toHaveProperty('is_error');
    // what was said is never changed, or the thinking in it could not be read again
    for (const [i, h] of heard.entries())
      expect(agent.said.slice(0, h.length)).toEqual(h.slice(0, heard[i]!.length));
    expect(agent.said[1]!.content[0]).toEqual({ type: 'thinking', thinking: '', signature: 'x' });
  });
  it('tells a model what is wrong with an input of any shape', async () => {
    const { mind, heard } = scripted(
      [
        ...[
          use('tell', { title: 1 }, 'a'),
          use('tell', { title: '', scenes: [{ view: { at: [1] }, say: '' }] }, 'b'),
        ],
        ...[
          use('read', {}, 'c'),
          use('fly', {}, 'd'),
          use('go', { view: { to: 'atlantis' } }, 'e'),
          use('find', null, 'f'),
        ],
      ],
      [{ type: 'text', text: 'I cannot.' }],
    );
    const agent = new Agent({ stage: new Paper(), mind, tell: () => expect.unreachable() });
    expect(await agent.ask('?')).toEqual({ say: 'I cannot.' });
    expect(resultsIn(heard[1]!.at(-1)!).map((r) => 'is_error' in r && r.is_error)).toEqual(
      Array(6).fill(true),
    );
  });
  it('can be stopped, and forgets a question that came to nothing', async () => {
    const mind: Mind = (_, signal) =>
      new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('stopped'))));
    const agent = new Agent({ stage: new Paper(), mind, tell: () => {} });
    const asked = agent.ask('?');
    agent.stop();
    expect(await asked).toEqual({ failed: 'stopped' });
    expect(agent.said).toEqual([]);
    expect(agent.busy).toBe(false);
  });
  it.each([
    ['refusal', 'refused'],
    ['max_tokens', 'too long'],
  ])('runs nothing after %s', async (stop_reason, failed) => {
    const stage = new Paper();
    const mind: Mind = async () => ({ content: [use('go', { view })], stop_reason });
    expect(await new Agent({ stage, mind, tell: () => {} }).ask('?')).toEqual({ failed });
    expect(stage.went).toEqual([]);
  });
  it.each([
    [new Unpaid('none left'), 'unpaid'],
    [new Error('no answer'), 'broken'],
  ])('says why nothing came back after %s', async (why, failed) => {
    const mind: Mind = () => Promise.reject(why);
    expect(await new Agent({ stage: new Paper(), mind, tell: () => {} }).ask('?')).toEqual({ failed });
  });
  it('does not go on for ever', async () => {
    const mind: Mind = async () => ({ content: [use('look', {})], stop_reason: 'tool_use' });
    expect(await new Agent({ stage: new Paper(), mind, tell: () => {} }).ask('?')).toEqual({
      failed: 'too long',
    });
  });
  it('tells the reader what it is doing', async () => {
    const doing: (string | undefined)[] = [];
    const { mind } = scripted([use('find', { words: 'x' })], []);
    await new Agent({ stage: new Paper(), mind, tell: () => {}, doing: (d) => doing.push(d) }).ask('?');
    expect(doing).toEqual(['thinking', 'find', 'thinking', undefined]);
  });
});
