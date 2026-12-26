import { type Field, type Front, inOrder, type Knowledge, type Plate, type Sheet } from '@hkp/knowledge';

/** A field with no more plates than this has room to say what is in each of them. */
const FEW = 5;

const sheet = ({ size: [w, h], type, line, ideas, brain }: Sheet) => ({
  w,
  h,
  type,
  line,
  mind: ideas,
  from: brain,
});

function field(field: Field, plates: readonly Plate[]) {
  const own = new Map(plates.filter((plate) => plate.field === field.id).map((plate) => [plate.id, plate]));
  const under = (draw: string): string[] =>
    [...own.values()].filter((p) => p.under === draw).map((p) => p.id);
  return {
    name: field.short ?? field.name,
    since: field.since,
    scale: field.scale,
    complexity: field.complexity,
    time: field.time,
    say: field.say,
    door: field.door,
    figures: field.figures.map(({ draw, mark = '', height, column, row, up, order }, i) => ({
      draw: [draw],
      plates: inOrder(under(draw), order).map((id) => {
        const { name, modules } = own.get(id)!;
        const of = own.size <= FEW ? modules.map((module) => module.name).join(', ') : undefined;
        return { id, name, have: modules.some((module) => module.map), of };
      }),
      col: column,
      order: row,
      h: height,
      x: i,
      up,
      mark,
    })),
    hero: field.hero,
  };
}

/** The data of `studies.html`, the front page. `drawing` is what its drawings are made from, which is no part of what is known. */
export function frontOf({ front, fields, plates, order }: Knowledge, drawing: Drawing) {
  const { chart, ages, things, names, points, laws, called }: Front = front;
  // on the front page an age is a number: how many sheets down it lies
  const sheets = new Map(ages.map((age, i) => [age.id, i]));
  const over = (span: readonly [string, string]) => span.map((age) => sheets.get(age)!);
  const places = new Map(things.map((thing) => [thing.draw, thing.tall]));
  const all = [...plates.values()];
  return {
    tall: sheet(chart.tall),
    wide: sheet(chart.wide),
    scale: { tall: chart.tall.scale, wide: chart.wide.scale },
    levels: { tall: chart.tall.complexity, wide: chart.wide.complexity },
    sheets: ages.map(({ id, hero, when, what, say = '' }) => ({ id, hero, when, what, say })),
    things: Object.fromEntries(
      things.map(({ draw, field, size, ages, tall, wide }) => [
        draw,
        { field, size, on: over(ages), tall, wide },
      ]),
    ),
    fields: Object.fromEntries(
      inOrder(fields.keys(), order.front).map((id) => [id, field(fields.get(id)!, all)]),
    ),
    laws: {
      name: laws.name,
      in: laws.field,
      say: laws.say,
      axes: laws.axes,
      corners: laws.corners,
    },
    // in billions of years
    ago: ages.map((age) => age.ago / 1e9),
    names: names.map(({ field, ages, tall, wide, begins }) => {
      const left = begins ? ['left'] : [];
      return { field, on: over(ages), tall: [...tall, ...left], wide: [...wide, ...left] };
    }),
    points: Object.fromEntries(
      points.map(({ id, field, name, at }) => [
        id,
        { field, name, at: typeof at === 'string' ? places.get(at)!.slice(0, 2) : at },
      ]),
    ),
    called,
    ...drawing,
  };
}

/** What the drawings of the front page are made from: the coasts and a brain, and how far each drawing reaches from its middle. */
export interface Drawing {
  readonly geo: {
    readonly brain: { readonly folds: readonly (readonly number[])[] } & Readonly<
      Record<'outline' | 'sylvian' | 'central', readonly number[]>
    >;
  };
  readonly extents: Readonly<Record<string, readonly number[]>>;
}
