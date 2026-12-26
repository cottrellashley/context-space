import { stageAt, thing } from '@hkp/chosen';
import type { Span } from './pace.ts';

/** The planets and the Moon, whose words and whose pace come from their sourced histories in `packages/chosen`. */
export type WorldId = 'moon' | 'mars' | 'venus' | 'exoplanet';

/**
 * How fast time goes through each stage, so that it takes as long to watch as it deserves. It ends today, because
 * nothing that is still to come to these places is drawn yet.
 */
export function storySpans(id: WorldId): readonly Span[] {
  const past = thing(id)!.stages.filter((s) => s.at > 0);
  return past.map((s, i) => {
    const to = past[i + 1]?.at ?? 0;
    // between deep time and the days of people nothing happens, so time comes across it quickly
    return { from: s.at, to, speed: (s.at - to) / s.watch, ...(s.at < 1e3 && { ease: 1.8 }) };
  });
}
export const storySay = (id: WorldId, ago: number): string => stageAt(thing(id)!, ago)?.say ?? '';
