import { troublesWith } from './check.ts';
import type { Aim, Card, LonLat, Stage } from './stage.ts';
import type { Story } from './story.ts';

/** A tool as a model is told of it. */
export interface Tool {
  readonly name: string;
  readonly description: string;
  readonly input_schema: { readonly type: 'object' } & Readonly<Record<string, unknown>>;
}
const num = (description: string) => ({ type: 'number', description });
const str = (description: string) => ({ type: 'string', description });
const pair = (description: string) => ({
  type: 'array',
  items: { type: 'number' },
  minItems: 2,
  maxItems: 2,
  description,
});
const VIEW = {
  type: 'object',
  description: 'Where the reader is taken. What is left out stays as it was in the scene before.',
  properties: {
    to: str('The id of a record or an object to go to.'),
    at: pair('A point on the Earth, as [longitude, latitude] in degrees.'),
    across: num(
      'How wide the view is, in metres. 14 shows a few people, 1e6 a country and 1.3e7 the whole Earth.',
    ),
    year: num('A year of the calendar with its fraction. Years BC are negative, and the year 0 is 1 BC.'),
  },
  additionalProperties: false,
};
const object = (
  properties: Readonly<Record<string, unknown>>,
  required: readonly string[] = [],
): Tool['input_schema'] => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
});

/** The hands and eyes of the agent. The same list always goes to the model, in the same order. */
export const tools: readonly Tool[] = [
  {
    name: 'look',
    description:
      'See what the reader has before them now: the place, the date, how wide the view is, and the records in view. Every message of theirs comes with this already, so use it after you have moved the view.',
    input_schema: object({}),
  },
  {
    name: 'find',
    description:
      'Search the records of the universe by name or by kind, such as "Franklin" or "comet". Gives the ids that the other tools take. Search with one or two words.',
    input_schema: object({ words: str('What to look for.') }, ['words']),
  },
  {
    name: 'read',
    description:
      'Open records: what each says, when and where it was, what it has to do with others, and its sources. Only what you have read here can be told as a fact, so read a record before a scene names it in "from".',
    input_schema: object({ ids: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 8 } }, [
      'ids',
    ]),
  },
  {
    name: 'forms',
    description:
      'List who and what can act in a story at one place and year: the people, animals, vehicles and buildings that are known to have been there then and are drawn already. Ask before you make a cast.',
    input_schema: object(
      { at: pair('[longitude, latitude] in degrees.'), year: num('A year of the calendar.') },
      ['at', 'year'],
    ),
  },
  {
    name: 'go',
    description:
      'Take the reader somewhere at once, without words. Use it when they only want to be taken there. A story moves the view by itself.',
    input_schema: object({ view: VIEW }, ['view']),
  },
  {
    name: 'tell',
    description:
      'Explain something or tell a story in the universe itself. This is how you answer. It is a list of scenes, and each has a view, a few words, what to point at and, if there is a cast, where everybody stands and walks. An explanation is a story without a cast. It is checked first, and you are told what to put right. It plays as soon as it is right, and replaces what was playing.',
    input_schema: object(
      {
        title: str('A short name in sentence case.'),
        cast: {
          type: 'array',
          description: 'The actors, if there are any. They are examples of their kind and never real people.',
          items: object(
            {
              id: str('A short name for you to use, such as "w1".'),
              form: str('One of the ids that "forms" gives.'),
              name: str('What the reader sees beside it when you point at it, such as "A worker".'),
            },
            ['id', 'form'],
          ),
        },
        scenes: {
          type: 'array',
          minItems: 1,
          items: object(
            {
              view: VIEW,
              lasts: num('Seconds. Leave it out to give the reader the time to read the words.'),
              say: str('One to three short, plain sentences.'),
              from: {
                type: 'array',
                items: { type: 'string' },
                description: 'The ids of the records that the words come from.',
              },
              own: {
                type: 'boolean',
                description: 'True if the words are your own and not in the records. The reader is told so.',
              },
              points: {
                type: 'array',
                items: { type: 'string' },
                description: 'Ids of records in view, or of actors.',
              },
              moves: {
                type: 'array',
                description: 'Everybody who is in the scene. Whoever is not in this list is not there.',
                items: object(
                  {
                    who: str('The id of an actor.'),
                    path: {
                      type: 'array',
                      minItems: 1,
                      items: pair('[east, north] in metres from the middle of the view.'),
                      description:
                        'One place to stand at, or several to go along. East is to the right and north is away from the reader. In a view 14 metres across, stay within about 9 metres to each side and between 1 and 10 to the north. A building goes behind them, with its middle at least 12 metres to the north and further if it is large.',
                    },
                    from: num('When it sets out, in seconds of the scene.'),
                    to: num('When it is there.'),
                    faces: str('An actor to turn to while standing, or "reader".'),
                    turn: num(
                      'Or which way it faces while standing, in degrees: 0 to the right, 90 away, 180 to the left. Left out, it faces the way it came or to the right. A building has its front to the reader at 0.',
                    ),
                  },
                  ['who', 'path'],
                ),
              },
            },
            ['view', 'say'],
          ),
        },
      },
      ['title', 'scenes'],
    ),
  },
];

export interface Answer {
  readonly text: string;
  readonly bad?: true;
}
type Input = Readonly<Record<string, unknown>>;
const isPair = (v: unknown): v is LonLat => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite);
const isList = (v: unknown): v is readonly Input[] =>
  Array.isArray(v) && v.every((x) => x && typeof x === 'object');

/** What is wrong with a view that a model has written. A model can leave out or misspell anything. */
function viewTrouble(v: unknown): string | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return 'A view should be an object.';
  const { to, at, across, year } = v as Input;
  if (to !== undefined && typeof to !== 'string') return '"to" should be an id.';
  if (at !== undefined && !(isPair(at) && Math.abs(at[0]) <= 180 && Math.abs(at[1]) <= 90))
    return '"at" should be [longitude, latitude] in degrees.';
  if (across !== undefined && !(Number.isFinite(across) && (across as number) > 0))
    return '"across" should be metres.';
  if (year !== undefined && !Number.isFinite(year)) return '"year" should be a number.';
  return undefined;
}
/** Whether something has the shape of a story, before anybody asks whether it is a good one. */
function shapeTrouble(s: Input): string | undefined {
  if (typeof s.title !== 'string') return 'A story needs a title.';
  if (!isList(s.scenes)) return '"scenes" should be a list.';
  if (
    s.cast !== undefined &&
    !(isList(s.cast) && s.cast.every((a) => typeof a.id === 'string' && typeof a.form === 'string'))
  )
    return 'Everybody in the cast needs an id and a form.';
  const words = (v: unknown): boolean =>
    v === undefined || (Array.isArray(v) && v.every((x) => typeof x === 'string'));
  for (const [i, c] of s.scenes.entries()) {
    const wrong = viewTrouble(c.view);
    if (wrong) return `Scene ${i + 1}: ${wrong}`;
    if (typeof c.say !== 'string') return `Scene ${i + 1} has no words.`;
    if (!words(c.from) || !words(c.points))
      return `Scene ${i + 1}: "from" and "points" should be lists of ids.`;
    if (
      c.moves !== undefined &&
      !(
        isList(c.moves) &&
        c.moves.every((m) => typeof m.who === 'string' && Array.isArray(m.path) && m.path.every(isPair))
      )
    )
      return `Scene ${i + 1}: each of the "moves" needs "who" and a "path" of [east, north] places.`;
  }
  return undefined;
}
/** Every scene with the whole of its view, so that each can be gone to by itself. */
export function filledIn(story: Story, now: Aim): Story {
  let last = now;
  const scenes = story.scenes.map((s) => {
    // whoever names another place does not mean the point of the one before
    const { to, at, ...rest } = last;
    const place = s.view.to || s.view.at ? {} : { ...(to && { to }), ...(at && { at }) };
    last = { ...rest, ...place, ...s.view };
    return { ...s, view: last };
  });
  return { ...story, scenes };
}

/** Does what a model has asked for. It remembers what was read, because only that can be told as a fact. */
export class Hands {
  readonly #stage: Stage;
  readonly #tell: (story: Story) => void;
  readonly read = new Map<string, Card>();
  constructor(stage: Stage, tell: (story: Story) => void) {
    this.#stage = stage;
    this.#tell = tell;
  }
  async do(name: string, input: unknown, signal?: AbortSignal): Promise<Answer> {
    const bad = (text: string): Answer => ({ text, bad: true });
    if (!input || typeof input !== 'object') return bad('The input should be an object.');
    const i = input as Input;
    const stage = this.#stage;
    switch (name) {
      case 'look':
        return { text: JSON.stringify(stage.look()) };
      case 'find': {
        if (typeof i.words !== 'string' || !i.words.trim()) return bad('Say what to look for in "words".');
        const found = stage.find(i.words).slice(0, 12);
        return {
          text: found.length ? JSON.stringify(found) : 'There is nothing by that name in the records.',
        };
      }
      case 'read': {
        if (!Array.isArray(i.ids) || !i.ids.length || !i.ids.every((x) => typeof x === 'string'))
          return bad('"ids" should be a list of ids.');
        const cards = (i.ids as readonly string[]).slice(0, 8).map((id) => {
          const card = stage.read(id);
          if (card) this.read.set(id, card);
          return card ?? { id, missing: 'There is no such record.' };
        });
        return { text: JSON.stringify(cards) };
      }
      case 'forms': {
        if (!isPair(i.at) || !Number.isFinite(i.year))
          return bad('It takes "at" as [longitude, latitude], and a "year".');
        const forms = await stage.forms(i.at, i.year as number);
        return { text: forms.length ? JSON.stringify(forms) : 'Nobody who was there then has been drawn.' };
      }
      case 'go': {
        const wrong = viewTrouble(i.view);
        if (wrong) return bad(wrong);
        const view = i.view as Aim;
        if (view.to && !stage.read(view.to)) return bad(`There is no record "${view.to}".`);
        await stage.go(view, signal);
        return { text: JSON.stringify(stage.look()) };
      }
      case 'tell': {
        const wrong = shapeTrouble(i);
        if (wrong) return bad(wrong);
        const { across, year, at } = stage.look();
        const story = filledIn(i as unknown as Story, { across, year, ...(at && { at }) });
        const troubles = await troublesWith(story, stage, this.read);
        if (troubles.length)
          return bad(`It was not shown yet. Put this right and tell it again:\n${troubles.join('\n')}`);
        if (signal?.aborted) return bad('The reader has stopped you.');
        this.#tell(story);
        return { text: 'It is playing. The reader sees and reads it now, so do not repeat it in words.' };
      }
      default:
        return bad(`There is no tool called "${name}".`);
    }
  }
}
