import type { Id, Knowledge, Plate } from '../types.ts';
import { disorder, missing, rings, twice } from './common.ts';

export function* fieldFaults({ fields, plates, sources, front }: Knowledge): Iterable<string> {
  for (const field of fields.values()) {
    const at = `fields/${field.id}`;
    const own = [...plates.values()].filter((plate) => plate.field === field.id);
    yield* disorder(at, field.order, new Set(own.map((plate) => plate.id)));
    for (const { draw, order } of field.figures) {
      const under = own.filter((plate) => plate.under === draw).map((plate) => plate.id);
      yield* disorder(`${at} under ${draw}`, order, new Set(under));
    }
    for (const draw of twice(field.figures.map((figure) => figure.draw))) yield `${at} has ${draw} twice`;
    for (const id of missing(field.start, sources)) yield `${at} starts with ${id}, which is not a source`;
    if (field.door && !field.say.includes(field.door[0]))
      yield `${at} has a door in "${field.door[0]}", which it does not say`;
    if (field.since < 0 || field.since >= front.ages.length) yield `${at} is older than the oldest age`;
  }
}

export function* plateFaults(knowledge: Knowledge): Iterable<string> {
  const { fields, plates, sources, front } = knowledge;
  const points = new Set(front.points.map((point) => point.id));
  for (const plate of plates.values()) {
    const at = `plates/${plate.id}`;
    const field = fields.get(plate.field);
    if (!field) yield `${at} is in ${plate.field}, which is not a field`;
    else if (!field.figures.some((figure) => figure.draw === plate.under))
      yield `${at} stands under ${plate.under}, which is not a drawing of its field`;
    if (!points.has(plate.at)) yield `${at} is at ${plate.at}, which is not a point of the front page`;

    const [needs, deeper] = [Object.keys(plate.needs), Object.keys(plate.deeper)];
    for (const id of missing([...needs, ...deeper], plates)) yield `${at} names ${id}, which is not a plate`;
    for (const id of twice([...needs, ...deeper])) yield `${at} both needs ${id} and is taken deeper by it`;
    if (deeper.includes(plate.id)) yield `${at} is taken deeper by itself`;

    if (!plate.modules.length) yield `${at} has no modules`;
    for (const name of twice(plate.modules.map((module) => module.name)))
      yield `${at} has two modules called ${name}`;
    const shelf = plate.shelf.map((on) => on.source);
    for (const id of missing(shelf, sources)) yield `${at} has ${id} on its shelf, which is not a source`;
    for (const id of twice(shelf)) yield `${at} has ${id} on its shelf twice`;
  }
  for (const ring of rings(plates.keys(), (id) => Object.keys(plates.get(id)?.needs ?? {})))
    yield `plates lean on themselves: ${ring}`;
}

export function* sourceFaults({ fields, plates, sources }: Knowledge): Iterable<string> {
  const used = new Set<Id>([
    ...[...fields.values()].flatMap((field) => field.start),
    ...[...plates.values()].flatMap((plate: Plate) => plate.shelf.map((on) => on.source)),
  ]);
  const first = new Map<string, Id>();
  for (const { id, title, by } of sources.values()) {
    if (!used.has(id)) yield `sources/${id} is on no shelf`;
    const work = `${title} by ${by}`;
    if (first.has(work)) yield `sources/${id} is the same as sources/${first.get(work)}`;
    else first.set(work, id);
  }
}
