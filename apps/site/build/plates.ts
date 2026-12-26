import type { Field, Knowledge, Plate, Source } from '@hkp/knowledge';

const plateOf = (field: Field) => (plate: Plate) => {
  const maps = plate.modules.map((module) => module.map ?? '');
  const some = maps.some(Boolean);
  return {
    id: plate.id,
    name: plate.name,
    mods: plate.modules.map(({ name, holds = '' }) => [name, holds]),
    needs: plate.needs,
    deeper: plate.deeper,
    books: plate.books ?? '',
    world: plate.world ?? field.world,
    // whether any of it can be read here, and where, module by module
    have: some,
    maps: some ? maps : [],
    at: plate.at,
    in: plate.field,
  };
};

const source = ({ title, by, where = '', kind, url, open }: Source) => [
  title,
  by,
  where,
  kind,
  url,
  open ? 'o' : '',
];

/** The data of `plates.html`: every plate, field by field, with its lines to the others and what to study it from. */
export function platesOf({ fields, plates, sources }: Knowledge, close: string) {
  const all = [...plates.values()];
  const count = (many: (plate: Plate) => number): number => all.reduce((sum, plate) => sum + many(plate), 0);
  return {
    sources: new Set(all.flatMap((plate) => plate.shelf.map((on) => on.source))).size,
    src: Object.fromEntries([...sources.values()].map((it) => [it.id, source(it)])),
    shelf: Object.fromEntries(
      all.map(({ id, shelf }) => [id, shelf.map(({ source, part = '' }) => [source, part])]),
    ),
    fields: [...fields.values()].map((field) => ({
      name: field.name,
      cut: field.cut,
      world: field.world,
      why: field.why,
      link: field.link ? [field.link.name, field.link.url] : null,
      note: field.note ?? null,
      plates: all.filter((plate) => plate.field === field.id).map(plateOf(field)),
      start: field.start,
    })),
    close,
    modules: count((plate) => plate.modules.length),
    lines: count((plate) => Object.keys(plate.needs).length + Object.keys(plate.deeper).length),
  };
}
