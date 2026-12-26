/**
 * Read `content/`. Nothing else in this package touches the disk, so that a page can use the rest of it.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { inOrder } from './order.ts';
import type { Shape } from './shape.ts';
import * as shapes from './shapes.ts';
import type { Front, Id, Idea, Knowledge } from './types.ts';

/** The files of a folder, each struck off as it is read, so that what is left over belongs to nothing. */
class Files {
  readonly wrong: string[] = [];
  readonly #folder: string;
  readonly #left: Set<string>;

  constructor(folder: string) {
    this.#folder = folder;
    const found = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((file) =>
      file.isFile(),
    );
    const paths = found.map((file) =>
      relative(folder, join(file.parentPath, file.name)).split(sep).join('/'),
    );
    this.#left = new Set(paths.filter((path) => !path.endsWith('README.md')).sort());
  }

  get left(): string[] {
    return [...this.#left];
  }

  words(path: string): string | undefined {
    return this.#left.delete(path) ? readFileSync(join(this.#folder, path), 'utf8') : undefined;
  }

  one<T>(path: string, shape: Shape<T>): T {
    const say = (what: string): number => this.wrong.push(`${path}: ${what}`);
    const text = this.words(path);
    if (text === undefined) {
      say('is not there');
      return {} as T;
    }
    try {
      const value: unknown = JSON.parse(text);
      for (const what of shape(value, '')) say(what);
      return value as T;
    } catch (error) {
      say(`is not JSON: ${(error as Error).message}`);
      return {} as T;
    }
  }

  /** Every file of a kind by its id: `plates/geometry.json` is the plate `geometry`. */
  all<T>(kind: string, shape: Shape<T>, ending = '.json'): Map<Id, T & { readonly id: Id }> {
    const paths = this.left.filter((path) => path.startsWith(`${kind}/`) && path.endsWith(ending));
    const ids = paths.map((path) => path.slice(kind.length + 1, -ending.length));
    return new Map(ids.map((id) => [id, { id, ...this.one(`${kind}/${id}${ending}`, shape) }]));
  }
}

/** The same things in another order. What the order leaves out comes last, and nothing is lost. */
const sorted = <T>(things: ReadonlyMap<Id, T>, ids: readonly Id[]): ReadonlyMap<Id, T> =>
  new Map(inOrder(things.keys(), ids).map((id) => [id, things.get(id)!]));

/** The ids of the things that belong somewhere. */
const of = <T>(things: ReadonlyMap<Id, T>, belongs: (thing: T) => boolean): Id[] =>
  [...things].filter(([, thing]) => belongs(thing)).map(([id]) => id);

/**
 * All of `content/` as one value, each kind of thing in the order in which it is shown. A file that is not what it should
 * be stops it, and every such file is named at once. Whether the things fit together is for `faultsOf` to say.
 */
export function read(folder: string): Knowledge {
  const files = new Files(folder);
  const order = files.one('order.json', shapes.order);
  const front = Object.fromEntries(
    Object.entries<Shape<unknown>>(shapes.front).map(([name, shape]) => [
      name,
      files.one(`front/${name}.json`, shape),
    ]),
  ) as unknown as Front;
  const fields = files.all('fields', shapes.field);
  const plates = files.all('plates', shapes.plate);
  const sources = files.all('sources', shapes.source);
  const maps = files.all('maps', shapes.map);
  const written = files.all('ideas', shapes.idea, '/idea.json');
  const routes = files.all('routes', shapes.route);
  const library = files.all('library', shapes.text);
  const books = files.all('books', shapes.book);
  const ideas = new Map<Id, Idea>();
  for (const [id, idea] of written) {
    const lesson = files.words(`ideas/${id}/lesson.html`);
    ideas.set(id, lesson === undefined ? idea : { ...idea, lesson });
  }
  if (files.wrong.length) throw new Error(`${folder} cannot be read.\n${files.wrong.join('\n')}`);

  const inFields = sorted(fields, order.fields);
  const inMaps = sorted(maps, order.maps);
  return {
    fields: inFields,
    plates: sorted(
      plates,
      [...inFields.values()].flatMap((field) =>
        inOrder(
          of(plates, (plate) => plate.field === field.id),
          field.order,
        ),
      ),
    ),
    sources,
    maps: inMaps,
    ideas: sorted(
      ideas,
      [...inMaps.values()]
        .flatMap((map) => map.parts)
        .flatMap((part) =>
          inOrder(
            of(ideas, (idea) => idea.part === part.id),
            part.order,
          ),
        ),
    ),
    routes: sorted(routes, order.routes),
    library: sorted(library, order.library),
    books,
    front,
    order,
    strays: files.left,
  };
}
