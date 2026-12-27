import { clamp } from '@hkp/engine';
import {
  firsts,
  ideaOf,
  type Known,
  known,
  type LonLat,
  type Mark,
  type Met,
  reached,
  rulerOf,
  STUDY,
  type Subject,
  subjectOf,
  under,
} from '@hkp/portals';
import { polities } from '../earth.ts';
import { EDGE_ON, type Guest, type Shown, type Stroke, type View } from '../guest.ts';
import { isInside } from '../inside.ts';
import type { Name } from '../names.ts';
import type { Span } from '../pace.ts';
import { sayWhen } from '../tape.ts';
import { NOW, universe } from '../universe.ts';
import { BLANK, COLOURS, css, pairOf } from './colours.ts';
import type { Entry } from './key.ts';

const D = Math.PI / 180;
/** What is only likely is paler, and so is what the reader did not ask about. */
const [LIKELY, OTHER] = [0.45, 0.78];
/** For how many years a place is new. */
const NEW = 120;
const say = (year: number): string => sayWhen(NOW - year, 1);
/** When a mark was made. What is that old is only known to about a century. */
const when = ({ from, sure }: Mark): string =>
  from < -3000
    ? `about ${(Math.round((1 - from) / 100) * 100).toLocaleString('en')} BC`
    : `${sure ? 'about ' : ''}${say(from)}`;

/** How far along the way over the ground from one place to another, by the shortest one. */
function along(a: LonLat, b: LonLat): { readonly far: number; at(u: number): LonLat } {
  const on = ([lon, lat]: LonLat): [number, number, number] => [
    Math.cos(lat * D) * Math.cos(lon * D),
    Math.cos(lat * D) * Math.sin(lon * D),
    Math.sin(lat * D),
  ];
  const [p, q] = [on(a), on(b)];
  const far = Math.acos(clamp(p[0] * q[0] + p[1] * q[1] + p[2] * q[2], -1, 1));
  return {
    far: far / D,
    at(u) {
      if (far < 1e-6) return a;
      const [s, t] = [Math.sin((1 - u) * far) / Math.sin(far), Math.sin(u * far) / Math.sin(far)];
      const [x, y, z] = [0, 1, 2].map((i) => p[i]! * s + q[i]! * t) as [number, number, number];
      return [Math.atan2(y, x) / D, Math.asin(clamp(z, -1, 1)) / D];
    },
  };
}

/**
 * Lays one subject of the mind over the Earth: the land is coloured for how it was ruled, judged or paid, and for what had
 * no borders there are the places where it was thought or made, and the ways between them. Everything here is a way into the
 * mind. Whoever touches it is taken to the idea, and the Earth stays as it is beside it.
 */
export class Portals implements Guest {
  /** What was touched last, on the Earth, on the way to the idea that is picked. */
  #from: { readonly idea: string; readonly say: string } | undefined;
  #painted: { readonly key: string; readonly tints: Uint8Array } | undefined;
  #spans: { readonly of: string; readonly spans: readonly Span[] } | undefined;

  /** The subject that the reader looks for, if it is one of these. */
  get subject(): Subject | undefined {
    return subjectOf(universe.state.lens);
  }
  /** Whether the land itself is coloured for it. */
  get land(): boolean {
    return !!this.subject?.kinds.length;
  }
  /** The idea that is picked, if it belongs to the subject. */
  get #idea(): string | undefined {
    const { picked } = universe.state;
    const { subject } = this;
    return picked !== undefined && subject && under(picked) === subject ? picked : undefined;
  }

  // ------------------------------------------------------------------------------------------------------ into the mind

  /** Takes the reader to an idea. The mind opens beside the Earth, which stays where it is and when it is. */
  open(idea: string, from?: string, where?: { place: string; at: LonLat }): void {
    if (isInside) {
      // the mind of the page that this is in opens, and here only the colours follow
      this.#from = from === undefined ? undefined : { idea, say: from };
      universe.go({ picked: idea, running: false });
      window.inside?.onidea?.(idea, where);
      return;
    }
    const spot = universe.mind.spot(idea);
    if (!spot) return;
    this.#from = from === undefined ? undefined : { idea, say: from };
    universe.go({
      ...{ picked: idea, shown: 'both', running: false },
      mind: { object: spot.object, at: spot.at, across: spot.across },
    });
  }
  /** Goes in through a state. It says whether there is anything to go to. */
  enter(state: number): boolean {
    const p = polities[state];
    const { subject } = this;
    const { year } = universe.state;
    const is = p && subject && known(subject, p.id, year);
    if (!is) return false;
    // where two hold side by side, another touch leads to the other one
    const ideas = is.kinds.map((k) => k.idea);
    const next = ideas[(ideas.indexOf(this.#idea ?? '') + 1) % ideas.length]!;
    const at = universe.where(`state-${p.id}`, year);
    this.open(next, this.#told(p.name, p.id, subject, is, year), at && { place: p.name, at });
    return true;
  }
  #told(name: string, id: string, subject: Subject, is: Known, year: number): string {
    const end = is.to > 2026 ? 'today' : say(is.to);
    const what = is.kinds.map((k) => k.name.toLowerCase()).join(' and ');
    const ruler = subject.id === 'politics' ? rulerOf(id, year) : undefined;
    return [
      // where the study begins it is not known since when
      is.from === STUDY
        ? `${name}: ${what}, until ${end}.`
        : `${name}: ${what}, ${is.likely ? 'probably ' : ''}from ${say(is.from)} to ${end}.`,
      ...(ruler ? [`${ruler.name} ruled in ${say(year)}.`] : []),
    ].join(' ');
  }
  /** Who ruled a state, for as long as the reader looks for how the world was ruled. */
  ruler(state: number, year: number): string | undefined {
    return this.subject?.id === 'politics' ? rulerOf(polities[state]!.id, year)?.name : undefined;
  }

  // ----------------------------------------------------------------------------------------------------------- the land

  /** The colours of all states at a date, by their numbers, in two rows. It is another array whenever one is different. */
  tints(at: number, dark: boolean): Uint8Array | undefined {
    const { subject } = this;
    if (!subject?.kinds.length) return undefined;
    const year = Math.floor(at);
    const idea = this.#idea;
    // an idea that has no land of its own leaves the colours as they are
    const alone =
      idea !== undefined &&
      subject.kinds.some((k) => k.idea === idea) &&
      subject.kinds.some((k) => k.idea !== idea);
    const key = `${subject.id} ${year} ${dark} ${alone ? idea : ''}`;
    if (key === this.#painted?.key) return this.#painted.tints;
    const wide = polities.length;
    const tints = new Uint8Array(wide * 2 * 4);
    polities.forEach((p, i) => {
      const is = known(subject, p.id, year);
      const [a, b] = is?.kinds ?? [];
      const faint = (k: typeof a): number =>
        Math.max(is?.likely ? LIKELY : 0, alone && k?.idea !== idea ? OTHER : 0);
      const first = pairOf((a && COLOURS[a.id]) ?? BLANK, dark, a ? faint(a) : 0);
      const second = b ? pairOf(COLOURS[b.id]!, dark, faint(b)) : first;
      tints.set([...first[0], 255], i * 4);
      tints.set([...(b ? second[0] : first[1]), 255], (wide + i) * 4);
    });
    this.#painted = { key, tints };
    return tints;
  }
  /** What the colours stand for, or which ideas there were, at a date. */
  key(year: number, dark: boolean): readonly Entry[] {
    const { subject } = this;
    if (!subject) return [];
    if (!subject.kinds.length) {
      const here = new Set(reached(subject, year).map((m) => m.idea));
      return subject.ideas.filter((i) => here.has(i)).map((i) => ({ name: i.name, idea: i.id }));
    }
    const here = new Set(
      polities.flatMap((p) =>
        year >= p.from && (year <= p.to || p.to >= 2025)
          ? (known(subject, p.id, year)?.kinds.map((k) => k.id) ?? [])
          : [],
      ),
    );
    return subject.kinds
      .filter((k) => here.has(k.id))
      .map((k) => {
        const [a, b] = pairOf(COLOURS[k.id]!, dark).map(css);
        const fill = a === b ? a! : `repeating-linear-gradient(135deg, ${a} 0 3px, ${b} 3px 6px)`;
        return { name: k.name, idea: k.idea, fill };
      });
  }

  // --------------------------------------------------------------------------------------------- the places and the ways

  show(view: View): Shown {
    const { subject } = this;
    if (!subject || view.place !== 'earth' || view.ago > 1e6) return {};
    const idea = this.#idea;
    const names: Name[] = [];
    const strokes: Stroke[] = [];
    for (const m of reached(subject, view.year)) {
      const chosen = m.idea.id === idea;
      // where the land itself shows what became of an idea, a place is told of for as long as it is new
      if (!chosen && this.land && m.come === 1 && view.year > m.mark.from + NEW) continue;
      this.#way(m, view, chosen, idea !== undefined && !chosen, strokes);
      if (m.come < 1) continue;
      const p = view.put(...m.mark.at);
      if (!p || p.face < EDGE_ON) continue;
      const to = (): void => this.open(m.idea.id, `${m.mark.place}, ${when(m.mark)}. ${m.mark.say}`, m.mark);
      // what has just come is named before what has long been there
      const fresh = 40 / (1 + (view.year - m.mark.from) / 40);
      const rank = (chosen ? 300 : idea === undefined ? 60 : 8) + fresh;
      const at = when(m.mark);
      const key = `p ${m.idea.id} ${m.mark.place}`;
      names.push(
        {
          ...{
            key,
            text: chosen ? m.mark.place : m.idea.name,
            x: p.x,
            y: p.y - 15,
            size: chosen ? 18 : 17,
            rank,
          },
          to,
        },
        {
          ...{ key: `${key} when`, text: chosen ? at : `${m.mark.place}, ${at}`, x: p.x, y: p.y + 15 },
          ...{ size: 14.5, face: 'italic', rank: rank - 5, to },
        },
      );
    }
    return { names, strokes, heading: this.#heading(subject, idea, view.year) };
  }
  /** One way, as far as it has been gone, and the spot at its end. */
  #way({ mark, by, come }: Met, view: View, chosen: boolean, other: boolean, out: Stroke[]): void {
    const dark = other ? 0.22 : 0.9;
    if (by) {
      const way = along(by.at, mark.at);
      // each piece is short enough to follow the ground, and one that nobody can be sure of is broken
      const mpp = view.across / view.width;
      const each = clamp((mpp * 7) / 111000, 0.05, 2);
      const pieces = Math.max(2, Math.ceil(way.far / each));
      for (let i = 0; i < pieces * come; i++) {
        if (mark.sure && i % 2) continue;
        const [from, to] = [way.at(i / pieces), way.at(Math.min(come, (i + 1) / pieces))];
        if (chosen) out.push({ from, to, wide: 6, dark: 1, pen: 'hi' });
        out.push({ from, to, wide: 2, dark });
      }
    }
    const at = by && come < 1 ? along(by.at, mark.at).at(come) : mark.at;
    const spot = (wide: number, pen?: 'hi'): void => {
      out.push({ from: at, to: [at[0], at[1] + 1e-4], wide, dark: pen ? 1 : dark, ...(pen && { pen }) });
    };
    if (chosen) spot(15, 'hi');
    spot(come < 1 ? 4 : 7);
  }
  #heading(subject: Subject, id: string | undefined, year: number): NonNullable<Shown['heading']> {
    const idea = ideaOf(id);
    if (idea) {
      const from = this.#from?.idea === id ? ` ${this.#from!.say}` : '';
      return { name: idea.name, say: `${idea.say}${from}` };
    }
    const words = [subject.say, ...(subject.note ? [subject.note] : [])];
    if (this.land && year > -3400)
      words.push('Paler land is only probable, and grey land has no record here.');
    words.push('Touch any of it to go to the idea.');
    return { name: subject.name, say: words.join(' ') };
  }

  /** Time goes slowly enough to see an idea come to a new place. */
  spans(): readonly Span[] {
    const { subject } = this;
    if (!subject) return [];
    if (this.#spans?.of !== subject.id) {
      const years = subject.ideas.flatMap((i) => [
        ...i.marks.map((m) => m.from),
        ...firsts(i.id, 1).map((f) => f.year),
      ]);
      const spans = years.map((y) => ({ from: NOW - y + 30, to: NOW - y - 10, speed: 16 }));
      this.#spans = { of: subject.id, spans };
    }
    return this.#spans!.spans;
  }
  get mood(): string {
    return this.subject?.id ?? '';
  }
}
