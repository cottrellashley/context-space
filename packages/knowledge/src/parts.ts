import type { Id, IdeaMap, Knowledge, Part } from './types.ts';

/** Every part of every map, by its id. An idea says only which part it is in, and this says which map that is. */
export const partsOf = ({ maps }: Pick<Knowledge, 'maps'>): Map<Id, { map: IdeaMap; part: Part }> =>
  new Map([...maps.values()].flatMap((map) => map.parts.map((part) => [part.id, { map, part }])));
