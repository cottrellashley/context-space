import type { Aim, Brief, Card, Form, LonLat, Moment, Sight, Stage } from '@hkp/guide';
import type { Actor, Ground } from '../ground/ground.ts';
import { chance } from '../ground/setting.ts';
import { vehicleOf } from '../ground/vehicles.ts';
import { records, universe } from '../universe.ts';

/** What only the one who draws the picture can say or do. */
export interface Picture {
  readonly land: Ground;
  heading(): { readonly name: string; readonly say: string };
  /** The eye is on its way, or what it came to see is still being grown. */
  readonly busy: boolean;
  /** The eye is on its way. */
  readonly moving: boolean;
  /** How many times it was drawn. */
  readonly drawn: number;
  /** The same day by daylight, for a view that is so close that the hour can be seen. A whole year is a day in summer. */
  day(year: number, lat: number): number;
}
/** From higher than this nobody can tell the hour, in metres. */
const HOURS = 4e4;
/** So long somebody waits for the ground to be there, in milliseconds. After that it is told with what there is. */
const PATIENCE = 20_000;
const WHAT = { person: 'person', beast: 'animal', creature: 'animal', house: 'building' } as const;
/** So many forms are offered at most. People and what is on wheels come first. */
const FORMS = 60;

/** The number that decides what somebody looks like. It comes from the name alone, so nobody changes from scene to scene. */
export const seedOf = (id: string): number =>
  [...id].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, 7) >>> 8;
const pointOf = (at: LonLat | undefined): { at?: LonLat } =>
  at ? { at: [Number(at[0].toFixed(4)), Number(at[1].toFixed(4))] } : {};

/** The universe, offered to an agent. Everything that it does here a reader could have done as well. */
export class UniverseStage implements Stage {
  readonly #picture: Picture;
  /** What is told of the story now. */
  now: Moment | undefined;
  story: Sight['story'];
  /** Whether it is the story that is moving the universe just now, and not the reader. */
  leads = false;

  constructor(picture: Picture) {
    this.#picture = picture;
  }

  look(): Sight {
    const { object, across, year, at, picked } = universe.state;
    const { name, say } = this.#picture.heading();
    const sees = universe.seen.slice(0, 24).map(({ id, asset }) => ({
      ...{ id, name: asset.name, type: asset.type, from: Math.floor(asset.from), to: Math.ceil(asset.to) },
    }));
    return {
      ...{ object, name, say, across: Number(across.toPrecision(3)), year: Number(year.toFixed(3)) },
      ...(universe.objects[object]?.radius && pointOf(at)),
      ...{ picked, sees, story: this.story },
    };
  }
  find(words: string): readonly Brief[] {
    return records.search(words).map((e) => {
      const { from, to } = records.span(e);
      return {
        ...{ id: e.id, name: e.name, type: e.type, ...(e.say && { say: e.say }) },
        ...{ from: Number(from.toFixed(3)), to: Number(to.toFixed(3)) },
      };
    });
  }
  read(id: string): Card | undefined {
    const e = records.get(id);
    const p = records.plain(id);
    if (!e || !p) return undefined;
    const { from, to } = records.span(e);
    return {
      ...{ id, name: p.name, type: e.type, say: p.say, from, to, ...(p.note && { note: p.note }) },
      stays: (e.where ?? []).slice(0, 40).map(({ at, when, title, say }) => ({
        ...((when ?? e.when) && { when: (when ?? e.when)! }),
        ...{ ...(title && { title }), ...(say && { say }) },
        ...(typeof at === 'object' && 'point' in at && at.on === 'earth' && pointOf(at.point)),
      })),
      ties: p.ties.slice(0, 40).map(({ as, id, name }) => ({ as, id, name })),
      sources: p.sources.map(({ title, url }) => ({ title, url })),
    };
  }
  async forms(at: LonLat, year: number): Promise<readonly Form[]> {
    const all = (await this.#picture.land.kinds(at[0], at[1], year)).flatMap(({ kind, look }): Form[] => {
      const vehicle = vehicleOf(kind.id, year);
      const what = vehicle ? 'vehicle' : WHAT[look?.shape as keyof typeof WHAT];
      if (!what) return [];
      const wide = vehicle?.long ?? (kind.wide[0] + kind.wide[1]) / 2;
      // the tables tell of all cars at once, and an early one should not be taken for one of today
      const say =
        vehicle?.name === 'open-car' ? 'An open car of before 1926, black, on high thin wheels.' : kind.say;
      return [{ id: kind.id, name: vehicle?.called ?? kind.name, what, say, wide }];
    });
    const order = ['person', 'vehicle', 'building', 'animal'];
    return all.sort((a, b) => order.indexOf(a.what) - order.indexOf(b.what)).slice(0, FORMS);
  }
  ground(aim: Aim): LonLat | undefined {
    return (
      aim.at ?? (aim.to === undefined ? undefined : universe.where(aim.to, aim.year ?? universe.state.year))
    );
  }
  async go({ to, at, across, year }: Aim, signal?: AbortSignal): Promise<void> {
    const close =
      (across ?? universe.state.across) < HOURS && this.ground({ ...(to && { to }), ...(at && { at }) });
    const when = close ? this.#picture.day(year ?? universe.state.year, close[1]) : year;
    const view = {
      ...{
        ...(across !== undefined && { across }),
        ...(when !== undefined && { year: when }),
        ...(at && { at }),
      },
      running: false,
    };
    this.leads = true;
    if (to !== undefined) universe.visit(to, view);
    else universe.go({ ...(at && { object: 'earth' }), picked: null, track: null, ...view });
    this.leads = false;
    const { drawn } = this.#picture;
    // the picture has to be drawn again before it knows that it should be elsewhere
    const away = () => this.#picture.moving || this.#picture.drawn < drawn + 2;
    // a journey takes as long as it takes, and only the ground is not waited for any longer
    let there = performance.now();
    do {
      await new Promise((r) => setTimeout(r, 120));
      if (signal?.aborted) return;
      if (away()) there = performance.now();
    } while (away() || (this.#picture.busy && performance.now() - there < PATIENCE));
  }
  show(moment: Moment | undefined): void {
    this.now = moment;
    this.story = moment && { title: moment.title, scene: moment.scene + 1, of: moment.of };
  }
  /** Those who are in the story, as the ground wants to have them. */
  get cast(): readonly Actor[] {
    return (this.now?.players ?? []).map(({ id, form, at, turn, gone, pace }) => ({
      ...{
        id,
        kind: form,
        seed: seedOf(id) + Math.floor(chance(seedOf(id), 1, 3) * 1e4),
        at,
        turn,
        gone,
        pace,
      },
    }));
  }
}
