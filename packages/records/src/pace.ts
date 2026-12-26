import { apart } from './ground.ts';
import type { Entry } from './types.ts';
import { DAY } from './when.ts';
import type { Records } from './world.ts';

/** A stretch of a life that is worth watching, in years of the calendar, and how many seconds to watch it for. */
export interface Stretch {
  readonly from: number;
  readonly to: number;
  readonly seconds: number;
}

/**
 * A life is mostly staying in one place, and its journeys are over in a blink. So the clock can not go through it evenly.
 * These are its journeys and the moments when something happens. Whatever lies between them is quiet, and can go by fast.
 */
export function stretches(records: Records, e: Entry): Stretch[] {
  const slow = 1 / (e.pace ?? 1);
  if (e.repeats) {
    const { from, to } = records.span(e);
    return [{ from, to: Math.min(to, 1e4), seconds: 24 * slow * (Math.min(to, 1e4) - from) }];
  }
  const out: Stretch[] = [];
  const path = records.path(e);
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1]!;
    let far = apart(from.at, path[i]!.at);
    if (far < 1) continue;
    // one journey, however many points it is drawn with
    while (i < path.length - 1 && !path[i]!.known) {
      i++;
      far += apart(path[i - 1]!.at, path[i]!.at);
    }
    if (far > 2e4)
      out.push({
        from: from.year,
        to: path[i]!.year,
        seconds: slow * (0.2 + 0.75 * Math.log2(1 + far / 6e5)),
      });
  }
  for (const s of records.steps(e)) {
    // long enough to read what it says
    const seconds = slow * (1.2 + s.say.length / 28);
    out.push({ from: s.year - DAY, to: s.year + DAY, seconds });
  }
  return out.sort((a, b) => a.from - b.from);
}
