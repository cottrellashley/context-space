import { between, type Moment, order } from '@hkp/contract';
import type { Field, FieldAbout } from './field.ts';
import { unwritten } from './times.ts';

/**
 * What a globe was like at a date. A map can come in a row of dates, such as the heights of the Moon from its first crust
 * until today. Each date is a field of its own, and between two dates the one goes over into the other.
 */
export interface Stage {
  /** The field that holds, or the two that the date lies between, the earlier one first. */
  readonly fields: readonly [Field] | readonly [Field, Field];
  /** How far the date is from the first to the second: 0 at the first, and 0.5 half way. It is 0 if there is only one. */
  readonly share: number;
  /** From when to when these are the fields. Only the share changes in that time. */
  readonly from: Moment;
  readonly to: Moment;
}

interface Step {
  readonly field: Field;
  readonly from: Moment;
  readonly to: Moment;
  readonly holds: boolean;
}
export const stepOf = (field: Field, { from, to, changes }: FieldAbout): Step => ({
  ...{ field, from: unwritten(from, -1), to: unwritten(to, 1) },
  holds: changes === 'in steps',
});

/** Looks up a date in a row that is in order. Before the first field and after the last one nothing is known. */
export function stageAt(row: readonly Step[], when: Moment): Stage | undefined {
  const i = row.findLastIndex((s) => order(s.from, when) <= 0);
  const [one, next] = [row[i], row[i + 1]];
  if (!one) return undefined;
  if (one.holds && next) return { fields: [one.field], share: 0, from: one.from, to: next.from };
  if (order(when, one.to) <= 0) return { fields: [one.field], share: 0, from: one.from, to: one.to };
  if (!next) return undefined;
  return {
    ...{ fields: [one.field, next.field], from: one.to, to: next.from },
    share: between(one.to, when) / between(one.to, next.from),
  };
}
