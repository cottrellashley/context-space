/**
 * The order of the lessons, and what the reader has read of them. What is read is kept by the site already, under the name
 * and in the form that it uses, so that both know of it.
 */
export interface Idea {
  readonly id: string;
  readonly title: string;
  readonly short: string;
  readonly needs: readonly string[];
  /** Its lesson is not written yet. */
  readonly planned?: boolean;
}
export interface Region {
  readonly id: string;
  readonly name: string;
  readonly blurb?: string;
  readonly plate?: string;
  /** Its lessons, in the order to read them. */
  readonly order?: readonly string[];
}
interface Listed {
  readonly nodes: readonly Idea[];
  readonly regions: readonly Region[];
}
export interface Chapter {
  readonly name: string;
  readonly ideas: readonly Idea[];
}

/** The lessons of a map, chapter by chapter. */
export const chaptersOf = ({ nodes, regions }: Listed, plate: string): Chapter[] =>
  regions
    .filter((r) => r.plate === plate)
    .map((r) => ({
      name: r.name,
      ideas: (r.order ?? []).flatMap((id) => nodes.find((n) => n.id === id) ?? []),
    }));
/** Those that can be read, in order. */
export const lessonsOf = (data: Listed, plate: string): Idea[] =>
  chaptersOf(data, plate)
    .flatMap((c) => c.ideas)
    .filter((i) => !i.planned);

const KEY = 'ts.progress.v1';
interface Progress {
  nodes: Record<string, { quiz?: object; seen?: number; t?: number; status?: string }>;
  last?: string | null;
  route?: string | null;
  t?: number;
}
function progress(): Progress {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Progress | null;
    return { route: null, last: null, ...kept, nodes: kept?.nodes ?? {} };
  } catch {
    return { nodes: {}, last: null, route: null };
  }
}
export const hasRead = (id: string): boolean => {
  const it = progress().nodes[id];
  return !!(it?.seen || it?.status);
};
export const lastRead = (): string | undefined => progress().last ?? undefined;
export function reads(id: string): void {
  const all = progress();
  const t = Date.now();
  const was = all.nodes[id];
  all.nodes[id] = { quiz: {}, ...was, seen: was?.seen ?? t, t };
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...all, last: id, t }));
  } catch {
    // the browser keeps nothing, and the lesson can be read all the same
  }
}
/** The first that is not read yet, or the first. */
export const startOf = (data: Listed, plate: string): Idea | undefined => {
  const all = lessonsOf(data, plate);
  return all.find((i) => !hasRead(i.id)) ?? all[0];
};
