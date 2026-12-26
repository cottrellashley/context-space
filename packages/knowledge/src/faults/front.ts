import type { Knowledge } from '../types.ts';
import { disorder, missing, twice } from './common.ts';

export function* frontFaults({ front, fields, plates }: Knowledge): Iterable<string> {
  const { ages, things, names, points, laws } = front;
  const known = new Map(ages.map((age, i) => [age.id, i]));
  for (const id of twice(ages.map((age) => age.id))) yield `front/ages has ${id} twice`;
  for (const [i, age] of ages.entries()) {
    if (i && age.ago <= ages[i - 1]!.ago)
      yield `front/ages has ${age.id} after ${ages[i - 1]!.id}, which is older`;
  }

  for (const draw of twice(things.map((thing) => thing.draw))) yield `front/things has ${draw} twice`;
  for (const { at, field, ages: over } of [
    ...things.map((thing) => ({ ...thing, at: `front/things has ${thing.draw}` })),
    ...names.map((name) => ({ ...name, at: `front/names has ${name.field}` })),
  ]) {
    if (!fields.has(field)) yield `${at} in ${field}, which is not a field`;
    for (const age of missing(over, known)) yield `${at} in ${age}, which is not an age`;
    if (known.get(over[0])! < known.get(over[1])!) yield `${at} going before it has come`;
  }

  const drawn = new Set(things.map((thing) => thing.draw));
  for (const id of twice(points.map((point) => point.id))) yield `front/points has ${id} twice`;
  for (const { id, field, at } of points) {
    if (field !== 'laws' && !fields.has(field))
      yield `front/points has ${id} in ${field}, which is not a field`;
    if (typeof at === 'string' && !drawn.has(at))
      yield `front/points has ${id} at ${at}, which is not on the chart`;
  }

  if (!fields.has(laws.field)) yield `front/laws is inside ${laws.field}, which is not a field`;
  for (const corner of laws.corners) {
    if (!plates.has(corner.plate))
      yield `front/laws has ${corner.id} on ${corner.plate}, which is not a plate`;
  }
  for (const on of twice(laws.corners.map((corner) => corner.on.join(' '))))
    yield `front/laws has two theories in the corner ${on}`;
}

export function* orderFaults({ order, fields, maps, routes }: Knowledge): Iterable<string> {
  yield* disorder('order.json in the fields', order.fields, fields);
  yield* disorder('order.json on the front page', order.front, fields);
  yield* disorder('order.json in the maps', order.maps, maps);
  yield* disorder('order.json in the routes', order.routes, routes);
}
