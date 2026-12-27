import land from './data/land.json' with { type: 'json' };
import reigns from './data/rulers.json' with { type: 'json' };
import data from './data/subjects.json' with { type: 'json' };

export type LonLat = readonly [lon: number, lat: number];
/** A place and a year in which an idea was taken up, thought or made. */
export interface Mark {
  readonly place: string;
  readonly at: LonLat;
  /** Years of the calendar. The year 0 is 1 BC. */
  readonly from: number;
  /** It has not ended if this is left out. */
  readonly to?: number;
  /** The place that it came from, which is a mark of the same idea. */
  readonly by?: string;
  /** Left out where the year is written down somewhere, and `likely` where it stands for a longer time or is not certain. */
  readonly sure?: 'likely';
  readonly say: string;
}
/** An idea, which has its own place in the mind. */
export interface Idea {
  readonly id: string;
  readonly name: string;
  /** The subject of the mind that it lies beside. */
  readonly on: string;
  readonly say: string;
  readonly source: { readonly title: string; readonly url: string };
  readonly marks: readonly Mark[];
}
/** What a piece of land can be coloured for, and the idea that this leads to. */
export interface Kind {
  readonly id: string;
  readonly name: string;
  readonly idea: string;
  readonly most?: number;
}
export interface Subject {
  readonly id: string;
  readonly name: string;
  readonly say: string;
  readonly note?: string;
  /** Only what had borders has kinds. A thought has none, so for philosophy and art there are only places. */
  readonly kinds: readonly Kind[];
  readonly ideas: readonly Idea[];
}
export const subjects = data as unknown as readonly Subject[];
export const subjectOf = (id: string | undefined): Subject | undefined => subjects.find((s) => s.id === id);

const all = new Map(subjects.flatMap((s) => s.ideas.map((i) => [i.id, { idea: i, subject: s }] as const)));
export const ideaOf = (id: string | undefined): Idea | undefined => all.get(id ?? '')?.idea;
/** The subject that an idea belongs to. */
export const under = (idea: string): Subject | undefined => all.get(idea)?.subject;

type Run = readonly [from: number, to: number, is: string, likely?: number];
const at = <T extends readonly [from: number, to: number, ...rest: unknown[]]>(
  runs: readonly T[] | undefined,
  year: number,
): T | undefined => runs?.find((r) => r[0] <= year && year < r[1]);

/** What is known of a state in one subject at a date. */
export interface Known {
  /** More than one where two held side by side. */
  readonly kinds: readonly Kind[];
  readonly likely: boolean;
  readonly from: number;
  readonly to: number;
}
const lands = land as unknown as Readonly<Record<string, Readonly<Record<string, readonly Run[]>>>>;
export function known(subject: Subject, state: string, year: number): Known | undefined {
  const run = at(lands[subject.id]?.[state], year);
  if (!run) return undefined;
  const kinds = run[2].split(' ').flatMap((id) => subject.kinds.find((k) => k.id === id) ?? []);
  return { kinds, likely: !!run[3], from: run[0], to: run[1] };
}
export interface Reign {
  readonly name: string;
  readonly from: number;
  readonly to: number;
}
/** Who ruled a state at a date, if that is written down here. */
export function rulerOf(state: string, year: number): Reign | undefined {
  const r = at((reigns as unknown as Record<string, [number, number, string][]>)[state], year);
  return r && { from: r[0], to: r[1], name: r[2] };
}

/** A mark that is there at a date, and how much of the way to it has been gone. */
export interface Met {
  readonly idea: Idea;
  readonly mark: Mark;
  /** From 0 to 1. At 1 it has arrived. */
  readonly come: number;
  readonly by?: Mark;
}
/** For how many years an idea is shown to be on its way at most. Nobody knows when it really set out. */
const WAY = 60;
/** Every place that the ideas of a subject have reached at a date, or are on the way to. */
export function reached(subject: Subject, year: number): Met[] {
  return subject.ideas.flatMap((idea) =>
    idea.marks.flatMap((mark): Met[] => {
      if (mark.to !== undefined && year > mark.to) return [];
      const by = mark.by === undefined ? undefined : idea.marks.find((m) => m.place === mark.by);
      if (!by) return year >= mark.from ? [{ idea, mark, come: 1 }] : [];
      const start = Math.max(by.from, mark.from - WAY);
      const come = mark.from > start ? (year - start) / (mark.from - start) : +(year >= mark.from);
      return come > 0 ? [{ idea, mark, by, come: Math.min(1, come) }] : [];
    }),
  );
}

/** The study that says how states were ruled begins here, so nothing in it is known to have begun in this year. */
export const STUDY = 1789;
const runsOf = (idea: string): { state: string; run: Run; first: boolean }[] => {
  const subject = under(idea);
  const kinds = subject?.kinds.filter((k) => k.idea === idea) ?? [];
  // where every kind is about the same idea none of them stands for it, and the last is what it leads to
  const wanted = new Set((kinds.length === subject?.kinds.length ? kinds.slice(-1) : kinds).map((k) => k.id));
  return Object.entries(lands[subject?.id ?? ''] ?? {}).flatMap(([state, runs]) => {
    const i = runs.findIndex((r) => r[2].split(' ').some((id) => wanted.has(id)));
    return i < 0 ? [] : [{ state, run: runs[i]!, first: i === 0 }];
  });
};
/** Since when there has been an idea, as far as it is told of here. */
export const since = (idea: string): number =>
  Math.min(...(ideaOf(idea)?.marks ?? []).map((m) => m.from), ...runsOf(idea).map((r) => r.run[0]));
/**
 * The first states that an idea held in, in the order of time. There are none for an idea that is older than what is
 * written down, because nobody can say here who was the first.
 */
export function firsts(idea: string, most = 6): { readonly state: string; readonly year: number }[] {
  const all = runsOf(idea);
  const politics = under(idea)?.id === 'politics';
  if (politics && all.some(({ run }) => run[0] <= STUDY)) return [];
  return (
    all
      // what a state had as soon as it was counted it may have had long before
      .filter(({ run, first }) => !run[3] && !(first && under(idea)?.id === 'economics'))
      .map(({ state, run }) => ({ state, year: run[0] }))
      .sort((a, b) => a.year - b.year)
      .slice(0, most)
  );
}
/**
 * In how many states an idea held at a date, out of all those of which anything is written down, or nothing if there are
 * none. It counts states and not people. Only ideas that colour the land can be counted, and economic growth cannot.
 */
export function shareOf(
  idea: string,
  year: number,
): { readonly share: number; readonly states: number } | undefined {
  const subject = under(idea);
  if (!subject || new Set(subject.kinds.map((k) => k.idea)).size < 2) return undefined;
  if (!subject.kinds.some((k) => k.idea === idea)) return undefined;
  const all = Object.keys(lands[subject.id] ?? {}).flatMap((state) => known(subject, state, year) ?? []);
  const held = all.filter((k) => k.kinds.some((x) => x.idea === idea)).length;
  return all.length ? { share: held / all.length, states: all.length } : undefined;
}
