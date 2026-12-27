import { type Rule, ruleOf, rules } from '@hkp/border';
import type { Universe } from '@hkp/core';
import { ofMind } from './together.ts';

/**
 * One thing has up to three sides: as it happened, the rule that it follows, and what people understood. This says for
 * anything which of the other two it has. What has no side is not given one.
 */

/** Which rule a subject or an idea of the mind is about. */
const ABOUT: Readonly<Record<string, string>> = {
  'mind:em': 'rule-electric',
  'electric-force-law': 'rule-electric',
  'lightning-is-electricity': 'rule-electric',
};
/** The rule that something follows, if one is written here: the case that shows it, or else the rule itself. */
export const ruleFor = (id: string): Rule | undefined =>
  ruleOf(ofMind(id)) ?? rules.find((r) => r.seen === id) ?? ruleOf(ABOUT[id]);

/** What people thought about something: the idea that it is about, or that somebody had of its rule. */
export function ideaFor(universe: Universe, id: string): string | undefined {
  const rule = ruleOf(ofMind(id));
  if (rule) return rule.found;
  const asset = universe.asset(id);
  if (asset?.type === 'idea') return id;
  return asset?.links.find((l) => l.as === 'about' && universe.asset(l.to)?.type === 'idea')?.to;
}
