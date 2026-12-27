import type { Card, Form, Stage } from './stage.ts';
import { lasts, type Story } from './story.ts';

/** What one story may hold, so that it stays a story and the page stays quick. */
export const MOST = { scenes: 12, cast: 24, say: 320, seconds: 60, off: 60 } as const;
/** Actors are only seen from as near as this, in metres across. */
const NEAR = 400;
/** The fastest that anybody goes on foot, and anything on wheels, in metres a second. */
const FASTEST = { person: 7, animal: 18, vehicle: 30, building: 0 } as const;

const plain = (s: string): string =>
  s
    .toLowerCase()
    .replace(/^(a|an|the)\s+/, '')
    .trim();
/** The numbers in some words, as they are written, without the commas. Single digits say too little to be looked up. */
export const numbersIn = (words: string): readonly string[] =>
  [...words.replace(/(\d),(?=\d{3})/g, '$1').matchAll(/\d+(?:\.\d+)?/g)]
    .map((m) => m[0])
    .filter((n) => n.length > 1);
const written = (c: Card): string =>
  [c.name, c.say, c.note, ...c.stays.flatMap((s) => [s.when, s.title, s.say])]
    .join(' ')
    .replace(/[-/~]/g, ' ');

/**
 * What is wrong with a story, in words that whoever wrote it can act on. Nothing is shown before this has nothing to say.
 * `read` holds the records that the agent has opened. It may only say that words come from those.
 */
export async function troublesWith(
  story: Story,
  stage: Stage,
  read: ReadonlyMap<string, Card>,
): Promise<readonly string[]> {
  const out: string[] = [];
  const cast = story.cast ?? [];
  const ids = new Set(cast.map((a) => a.id));
  if (!story.title?.trim()) out.push('The story has no title.');
  if (!story.scenes?.length) return [...out, 'The story has no scenes.'];
  if (story.scenes.length > MOST.scenes) out.push(`There are more than ${MOST.scenes} scenes.`);
  if (cast.length > MOST.cast) out.push(`There are more than ${MOST.cast} actors.`);
  if (ids.size < cast.length) out.push('Two actors have the same id.');
  for (const a of cast) {
    const real =
      a.name && stage.find(a.name).find((b) => b.type === 'person' && plain(b.name) === plain(a.name!));
    if (real)
      out.push(
        `Actor "${a.id}" is called ${real.name}, who was a real person. Nobody real is played by an actor. Point at the record "${real.id}" instead.`,
      );
  }
  for (const [i, s] of story.scenes.entries()) {
    const at = `Scene ${i + 1}`;
    const long = lasts(s);
    if (!s.say?.trim()) out.push(`${at} has no words.`);
    if ((s.say?.length ?? 0) > MOST.say)
      out.push(`${at} has more than ${MOST.say} letters. Say less, or make two scenes.`);
    if (!(long >= 2 && long <= MOST.seconds))
      out.push(`${at} should last from 2 to ${MOST.seconds} seconds.`);
    if (s.view.to && !stage.read(s.view.to))
      out.push(`${at} goes to "${s.view.to}", which is not in the records.`);

    // ---- what it says
    const from = s.from ?? [];
    if (!from.length && !s.own)
      out.push(`${at} says neither which records its words come from nor that they are your own.`);
    const cards = from.flatMap((id) => read.get(id) ?? []);
    for (const id of from)
      if (!read.has(id)) out.push(`${at} names "${id}" as its source, and you have not read it.`);
    if (from.length && cards.length === from.length && !s.own) {
      const known = new Set(cards.flatMap((c) => numbersIn(written(c))));
      const year = s.view.year === undefined ? '' : `${Math.abs(Math.floor(s.view.year))}`;
      const loose = numbersIn(s.say ?? '').filter((n) => !known.has(n) && n !== year);
      if (loose.length)
        out.push(
          `${at} says ${loose.join(', ')}, which is not in ${from.join(', ')}. Leave it out, or read what has it.`,
        );
    }

    // ---- who is in it
    for (const id of s.points ?? [])
      if (!ids.has(id) && !stage.read(id))
        out.push(`${at} points at "${id}", which is neither a record nor an actor.`);
    const moves = s.moves ?? [];
    if (!moves.length) continue;
    const ground = stage.ground(s.view);
    const { across, year } = s.view;
    if (!ground || year === undefined) {
      out.push(`${at} has actors, so its view needs a place on the Earth and a year.`);
      continue;
    }
    if (across === undefined || across > NEAR)
      out.push(
        `${at} has actors, so its view should be at most ${NEAR} metres across, or nobody can see them.`,
      );
    const here = new Map((await stage.forms(ground, year)).map((f): [string, Form] => [f.id, f]));
    const seen = new Set<string>();
    for (const m of moves) {
      const actor = cast.find((a) => a.id === m.who);
      if (!actor) {
        out.push(`${at} moves "${m.who}", who is not in the cast.`);
        continue;
      }
      if (seen.has(m.who)) out.push(`${at} moves "${m.who}" twice. Give one path with all of its places.`);
      seen.add(m.who);
      const form = here.get(actor.form);
      if (!form) {
        out.push(
          `${at} has the form "${actor.form}", which was not there in ${Math.floor(year)}. Ask for the forms of that place and year.`,
        );
        continue;
      }
      if (!m.path?.length || m.path.some((p) => p.length !== 2 || !p.every(Number.isFinite))) {
        out.push(`${at}: the path of "${m.who}" should be a list of places, each [east, north] in metres.`);
        continue;
      }
      if (m.path.some((p) => Math.hypot(...p) > MOST.off))
        out.push(
          `${at}: "${m.who}" goes further than ${MOST.off} metres from the middle, where nobody sees them.`,
        );
      const [a, b] = [m.from ?? 0, m.to ?? long];
      if (a < 0 || b > long + 1e-6 || b < a)
        out.push(`${at}: the times of "${m.who}" are not within its ${long.toFixed(1)} seconds.`);
      const gone = m.path
        .slice(1)
        .reduce((d, p, k) => d + Math.hypot(p[0] - m.path[k]![0], p[1] - m.path[k]![1]), 0);
      if (gone > 0 && form.what === 'building')
        out.push(`${at}: "${m.who}" is a building and stays where it is.`);
      else if (gone > 0 && gone / Math.max(b - a, 1e-6) > FASTEST[form.what])
        out.push(
          `${at}: "${m.who}" would go ${(gone / Math.max(b - a, 1e-6)).toFixed(0)} metres a second. Give it a shorter way or more time.`,
        );
      if (m.faces && m.faces !== 'reader' && !moves.some((o) => o.who === m.faces))
        out.push(`${at}: "${m.who}" faces "${m.faces}", who is not in the scene.`);
    }
  }
  return out;
}
