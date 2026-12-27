import { clamp, toYear } from '@hkp/engine';
import agesUrl from '@hkp/nature/ages.json?url';
import heightsHow from '@hkp/nature/heights.json?url';
import heightsUrl from '@hkp/nature/heights.png?url';
import heightsMore from '@hkp/nature/lines.json?url';
import riversUrl from '@hkp/nature/rivers.json?url';
import { after, type Mat, times, type Vec } from '@hkp/solid';
import platesUrl from '../../../packages/assets/src/earth/data/plates.json?url';
import todayUrl from '../../../packages/assets/src/earth/data/today.json?url';
import index from '../../../packages/assets/src/history/data/borders.json' with { type: 'json' };
import waysUrl from '../../../packages/assets/src/history/data/ways.json?url';
import { Closer, gradeFor, scaleOf } from './closer.ts';
import { WIDEST } from './coasts.ts';
import { iceNorth, iceSouth, molten, oceans, plants } from './data.ts';
import { back, smooth } from './eye.ts';
import type { Chip, Held, Program } from './gl.ts';
import type { Spot } from './ground/setting.ts';
import { shoreMap } from './ground/tables.ts';
import type { Span as Watch } from './pace.ts';
import { local, waysAt } from './places.ts';
import { COURSES } from './relief.ts';
import { Seas } from './seas.ts';
import { EDGE, LAND } from './shaders.ts';
import { during, inside, type Runs } from './shapes.ts';
import { swung, type Turn, turnAt } from './turns.ts';
import type { Answer, Ask, Label } from './worker.ts';

const files = import.meta.glob<string>('../../../packages/assets/src/history/data/borders-*.json', {
  query: '?url',
  import: 'default',
  eager: true,
});
const periods = index.periods.map((p) => ({
  from: p.from,
  to: p.to,
  url: Object.entries(files).find(([k]) => k.endsWith(p.file))![1],
}));
export const polities = index.polities;
/** A state that is made of others is left out, or it would be laid over them. */
const ids = polities.map((p) => ('whole' in p && p.whole ? '' : p.id));
const WAYS_AT = [-10050, -8050, -6050, -4050, -2050, -1050, -50, 950, 1500, 1750, 1850];
/** The first farmers, and the first states. */
export const PEOPLE = 12000;
export const FIRST_STATE = 5425;

/** Where the regions of the data are, so that time can slow down for the ones being looked at. */
export const REGIONS: Readonly<Record<string, readonly [lon: number, lat: number]>> = {
  'west-asia': [45, 33],
  'southern-europe': [15, 41],
  'east-asia': [112, 34],
  'western-europe': [5, 49],
  'south-asia': [78, 23],
  'eastern-europe': [33, 52],
  'south-east-asia': [106, 10],
  'northern-europe': [15, 61],
  'north-africa': [15, 27],
  'central-america': [-92, 17],
  'south-america': [-62, -15],
  'central-asia': [67, 43],
  'west-africa': [-3, 12],
  'east-africa': [38, 5],
  'central-africa': [20, -2],
  'north-america': [-98, 42],
  'southern-africa': [26, -26],
  oceania: [140, -20],
};
const D = Math.PI / 180;
/** How many states begin or end in each quarter of a century, for each region. */
const busy = new Map<string, Float32Array>();
const FIRST = -3500;
const BIN = 25;
for (const p of polities) {
  if (!busy.has(p.region)) busy.set(p.region, new Float32Array(Math.ceil((2050 - FIRST) / BIN)));
  const b = busy.get(p.region)!;
  for (const y of [p.from, p.to]) if (y < 2020) b[Math.floor((y - FIRST) / BIN)]! += 1;
}
let felt = '';
let watched: Watch[] = [];
/**
 * The speeds that nations ask for, from how much changes in the part of the world that is in view: about five states a
 * second come or go. `at` is the middle of the view, and `wide` how much of the world it shows, in degrees.
 */
export function nationsPace(at: readonly [number, number], wide: number): readonly Watch[] {
  const key = `${Math.round(at[0] / 6)},${Math.round(at[1] / 6)},${Math.round(Math.log2(wide) * 4)}`;
  if (key === felt) return watched;
  felt = key;
  const n = busy.get('west-asia')!.length;
  const sum = new Float32Array(n);
  for (const [r, [lon, lat]] of Object.entries(REGIONS)) {
    const c =
      Math.sin(lat * D) * Math.sin(at[1] * D) +
      Math.cos(lat * D) * Math.cos(at[1] * D) * Math.cos((lon - at[0]) * D);
    const share = smooth(Math.cos((wide * 0.75 + 14) * D), Math.cos(wide * 0.3 * D), c);
    const b = busy.get(r)!;
    for (let i = 0; i < n; i++) sum[i]! += b[i]! * share;
  }
  watched = [];
  // two centuries at a time, so that one busy year does not stop the clock
  const HOLD = 8;
  for (let i = 0; i < n; i += HOLD) {
    let k = 0;
    let of = 0;
    for (let j = Math.max(0, i - HOLD / 2); j < Math.min(n, i + HOLD * 1.5); j++) {
      k += sum[j]!;
      of += BIN;
    }
    const year = FIRST + i * BIN;
    watched.push({
      from: 2026 - year,
      to: 2026 - year - HOLD * BIN,
      // and closer to, where one border fills more of the page, more slowly
      speed: clamp((5 * of) / Math.max(k, 1), 13, 90) * clamp(Math.sqrt(wide / 60), 0.15, 1),
    });
  }
  return watched;
}

/** The rivers run where they do now since then, in years before 2026. */
const STREAMS = 11_700;
/** How large the Earth is on the page, in pixels from its middle, before each group of rivers is seen. */
const FROM = [110, 240, 560] as const;

export class Earth {
  readonly #chip: Chip;
  readonly #land: Program;
  readonly #edge: Program;
  readonly #worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  readonly #have = new Map<
    string,
    {
      readonly mesh?: Held;
      readonly runs?: Runs;
      readonly over?: Held;
      readonly lines?: Held;
      readonly whole?: Held;
      readonly loose?: Held;
      readonly rims?: Held;
      readonly labels: readonly Label[];
      used: number;
    }
  >();
  readonly #asked = new Set<string>();
  #plates: NonNullable<Answer['plates']> = [];
  #turns: WebGLTexture;
  readonly #data = new Float32Array(1024 * 4);
  #turned = Number.NaN;
  #ways: WebGLTexture | undefined;
  #high: WebGLTexture | undefined;
  #streams: readonly (readonly Held[])[] = [];
  readonly #seas: Seas;
  readonly #closer: Closer;
  #clock = 0;
  chosen = -1;
  #tints: WebGLTexture | undefined;
  #tinted: Uint8Array | undefined;
  onwho: ((id: number) => void) | undefined;

  constructor(chip: Chip) {
    this.#chip = chip;
    this.#land = chip.program(LAND);
    this.#edge = chip.program(EDGE);
    this.#turns = chip.texture(1024, 1, this.#data);
    this.#seas = new Seas(chip, (q) => this.#worker.postMessage(q), [agesUrl, todayUrl]);
    this.#closer = new Closer(chip, 72, 36, (row, column, grade) => {
      const square = { row, column, grade };
      this.#worker.postMessage({ want: 'coast', url: `${row}-${column}.${grade}`, square } satisfies Ask);
    });
    shoreMap().then(
      (map) => this.#closer.knows(map),
      () => {},
    );
    this.#worker.addEventListener('message', (e: MessageEvent<Answer>) => this.#got(e.data));
  }
  #ask(q: Ask): void {
    if (this.#asked.has(q.url)) return;
    this.#asked.add(q.url);
    this.#worker.postMessage(q);
  }
  /** Asks for what is needed first. */
  wake(): void {
    this.#ask({ want: 'plates', url: platesUrl });
    this.#ask({ want: 'today', url: todayUrl });
    this.#ask({ want: 'ways', url: waysUrl });
    this.#ask({ want: 'relief', url: heightsUrl, more: [heightsHow, heightsMore] });
    this.#ask({ want: 'rivers', url: riversUrl, more: [] });
  }
  get ready(): boolean {
    return this.#have.has(platesUrl) && this.#have.has(todayUrl) && !!this.#ways;
  }
  #got(a: Answer): void {
    if (a.want === 'who') {
      this.onwho?.(a.who ?? -1);
      return;
    }
    if (a.relief) {
      this.#high = this.#chip.picture(a.relief.wide, a.relief.tall, a.relief.data);
      return;
    }
    if (a.streams) {
      this.#streams = a.streams.map((some) => some.map((l) => this.#chip.lines(l)));
      return;
    }
    if (a.square) {
      const { row, column, grade } = a.square;
      this.#closer.got(row, column, grade, a.mesh && a.lines && { mesh: a.mesh, lines: a.lines });
      return;
    }
    if (a.dates || a.shore) {
      if (a.dates) this.#seas.dated(a.dates);
      if (a.shore) this.#seas.got(a.shore);
      return;
    }
    if (a.plates) this.#plates = a.plates;
    if (a.crust) this.#crust = a.crust;
    if (a.values) this.#ways = this.#chip.texture(a.values.wide, a.values.tall, a.values.data);
    this.#turned = Number.NaN;
    this.#have.set(a.url, {
      ...(a.mesh && { mesh: this.#chip.mesh(a.mesh) }),
      ...(a.runs && { runs: a.runs }),
      ...(a.over && { over: this.#chip.mesh(a.over) }),
      ...(a.lines && { lines: this.#chip.lines(a.lines) }),
      ...(a.whole && { whole: this.#chip.mesh(a.whole) }),
      ...(a.loose && { loose: this.#chip.mesh(a.loose) }),
      ...(a.rims && { rims: this.#chip.lines(a.rims) }),
      labels: a.labels ?? [],
      used: this.#clock,
    });
  }
  #periods(ago: number, slack: number): string[] {
    const year = toYear(ago);
    // the one that comes next is asked for before it is reached
    const near = periods.filter((p) => p.from <= year + slack && (p.to > year - slack || p.to >= 2026));
    for (const p of near) this.#ask({ want: 'borders', url: p.url, today: todayUrl, ids });
    return near.filter((p) => p.from <= year && (p.to > year || p.to >= 2026)).map((p) => p.url);
  }
  loaded(ago: number): boolean {
    if (!this.ready || !this.#seas.ready(ago)) return false;
    return ago > FIRST_STATE || this.#periods(ago, 0).every((u) => this.#have.has(u));
  }
  /** How many squares of the fine coasts are still to come for the last view. */
  get behind(): number {
    return this.#closer.behind;
  }
  who(lon: number, lat: number, ago: number): void {
    const url = this.#periods(ago, 0)[0];
    if (url && ago < FIRST_STATE)
      this.#worker.postMessage({ want: 'who', url, lon, lat, year: toYear(ago) } satisfies Ask);
    else this.onwho?.(-1);
  }
  labels(ago: number): readonly Label[] {
    if (ago > FIRST_STATE) return [];
    const year = toYear(ago);
    return this.#periods(ago, 0)
      .flatMap((u) => this.#have.get(u)?.labels ?? [])
      .filter((l) => l.from <= year && l.to > year);
  }
  /** What the ball under the lands should look like. */
  static ground(ago: number): Record<string, number> {
    const heat = smooth(0.012, 0.75, molten(ago)) * smooth(3.4e9, 4.2e9, ago);
    return {
      heat,
      wet: ago > 4.3e9 ? smooth(0.2, 0.75, oceans(ago)) : 1,
      frostN: iceNorth(ago),
      frostS: iceSouth(ago),
      // from the end of the last ice the coasts of the ice itself are known
      frostly: smooth(2500, 11000, ago),
    };
  }
  #turn(ago: number): void {
    const known = Math.min(ago, 1.8e9);
    if (Math.abs(known - this.#turned) < 1) return;
    this.#turned = known;
    this.#plates.forEach((p, i) => {
      this.#data.set(turnAt(p, known), i * 4);
    });
    this.#chip.texture(1024, 1, this.#data, this.#turns);
  }

  #crust: NonNullable<Answer['crust']> = [];
  /** Turns a spot with its plate: from where it is today to where it was, or the other way. */
  #ridden(lon: number, lat: number, plate: number, back: boolean): [lon: number, lat: number] {
    const r = this.#swung(local(lon, lat), plate, back);
    return [Math.atan2(-r[2], r[0]) / D, Math.asin(clamp(r[1], -1, 1)) / D];
  }
  #swung(p: Vec, plate: number, back: boolean): Vec {
    const [x, y, z, w] = this.#data.subarray(plate * 4, plate * 4 + 4) as unknown as Turn;
    return swung(p, [x, y, z, w], back);
  }
  /** Where a spot was at a date. It is told by where it is today. */
  carried({ lon, lat, plate }: Spot, ago: number): [lon: number, lat: number] {
    if (!this.#plates.length || ago < 1.2e5 || plate < 0) return [lon, lat];
    this.#turn(ago);
    return this.#ridden(lon, lat, plate, false);
  }
  /** Which way today's east and south pointed at a spot at a date, for its plate has turned since. */
  ways({ lon, lat, plate }: Spot, ago: number): [east: Vec, south: Vec] {
    const [e, s] = waysAt(lon, lat);
    if (!this.#plates.length || ago < 1.2e5 || plate < 0) return [e, s];
    this.#turn(ago);
    return [this.#swung(e, plate, false), this.#swung(s, plate, false)];
  }
  /** Which piece of land was at a place at a date, told by where it is today. Today it can also be the floor of a sea. */
  crust(lon: number, lat: number, ago: number): Spot | undefined {
    const now = ago < 1.2e5;
    if (!this.#plates.length) return now ? { lon, lat, plate: -1 } : undefined;
    if (!now) this.#turn(ago);
    const back = new Map<number, [number, number]>();
    for (const { plate, from, to, ring } of this.#crust) {
      if (ago > from || ago < to) continue;
      if (!back.has(plate)) back.set(plate, now ? [lon, lat] : this.#ridden(lon, lat, plate, true));
      const [x, y] = back.get(plate)!;
      if ([x, x + 360, x - 360].some((v) => inside(ring, v, y))) return { lon: x, lat: y, plate };
    }
    return now ? { lon, lat, plate: -1 } : undefined;
  }

  /**
   * Lays the lands on the ball. `mid` is its middle as the eye sees it and `size` its radius on the page.
   * `soft` is how many years a border takes to come and go, so that it can be seen to.
   */
  draw(o: {
    view: Mat;
    frame: Mat;
    mid: Vec;
    size: number;
    ago: number;
    soft: number;
    /** Whether the lens shows what people have made of the land: their fields and their borders. */
    states: boolean;
    /** The colours of the states, by their numbers, if they are not simply to be told apart: two rows of them. */
    tints?: Uint8Array | undefined;
    fade: number;
    /** How many seconds have gone by since the last picture. */
    dt: number;
  }): void {
    this.#clock++;
    const { ago, size } = o;
    const chip = this.#chip;
    const frame = after(o.view, o.frame);
    const inv = back(frame);
    const c = times(o.mid, 1 / 6.371e6);
    const eye: Vec = [
      -(inv[0] * c[0] + inv[1] * c[1] + inv[2] * c[2]),
      -(inv[3] * c[0] + inv[4] * c[1] + inv[5] * c[2]),
      -(inv[6] * c[0] + inv[7] * c[1] + inv[8] * c[2]),
    ];
    const ground = Earth.ground(ago);
    const soil = o.fade * smooth(4.42e9, 4.05e9, ago);
    if (soil < 0.01) return;
    this.#turn(ago);
    const seas = this.#seas.at(ago);
    if (o.tints && o.tints !== this.#tinted) {
      this.#tinted = o.tints;
      this.#tints = chip.texture(polities.length, 2, o.tints, this.#tints);
    }
    const same = {
      seas: 0,
      frame,
      c0: c,
      eye,
      turns: this.#turns,
      ways: this.#ways ?? this.#turns,
      ...ground,
      green: plants(ago),
      chosen: this.chosen,
      tinted: o.tints ? 1 : 0,
      tints: this.#tints ?? this.#turns,
      relief: smooth(150, 900, size),
      high: this.#high ?? this.#turns,
      // today's mountains had begun to rise by then, and before that nobody can say how high the land was
      risen: this.#high ? smooth(4e7, 1e7, ago) * smooth(70, 200, size) : 0,
      size,
      row: [0, 0],
      soft: o.soft,
      ...seas,
    };
    const old = this.#have.get(platesUrl);
    const now = this.#have.get(todayUrl);
    // the coasts of today are drawn more finely, and only for as long as they were much as they are
    const fine = now && ago < 1.2e5;
    const lands = fine ? now : old;
    if (!lands) return;
    const kind = fine ? 1 : 0;
    const when = Math.min(ago / 1e6, 3999);
    const coast = {
      ...{ kind, when, fade: soil, mode: 0 },
      ...{ wide: clamp(size * 0.028, 3, 17), line: clamp(size / 420, 0.45, 1.15), widest: WIDEST },
    };
    const whole = seas && lands.whole;
    // from close by the coasts of today come more finely still, and the coarser ones are left out where those are
    const { lens, page } = chip.same as {
      readonly lens: readonly [number, number, number, number];
      readonly page: readonly [number, number];
    };
    const focal = (lens[1] * page[1]) / 2;
    /** Pixels for each radius of the Earth, on the ground below the eye. */
    const close = scaleOf({ eye, focal });
    if (fine) this.#closer.step({ frame, c0: c, eye, lens, focal }, o.dt);
    const closer = fine ? [...this.#closer.each()] : [];
    const masked = { masked: closer.length ? 1 : 0, left: this.#closer.left };
    chip.nearest(() => {
      chip.use(this.#edge, { ...same, ...coast, ...masked });
      chip.each(whole ? lands.rims! : lands.lines!);
      if (closer.length) chip.tell(this.#edge, { masked: 0 });
      for (const { lines, seen } of closer) {
        if (!lines) continue;
        chip.tell(this.#edge, { fade: soil * seen });
        chip.each(lines);
      }
      if (!whole) return;
      chip.use(this.#land, { ...same, ...coast, mode: 1 });
      chip.triangles(whole);
    });
    const lay = (
      h: Held | undefined,
      kind: number,
      when: number,
      fade: number,
      more = {},
      runs?: Runs,
    ): void => {
      if (!h || fade < 0.01) return;
      chip.use(this.#land, { ...same, kind, when, fade, ...more });
      // the coming and going of a border lies within its own dates, give or take a year
      chip.triangles(h, runs && during(runs, when - 1, when + 1));
    };
    // the pieces lie over each other where they meet, and each spot is to be painted once
    chip.nearest(() => {
      lay(whole, kind, when, soil, coast);
      // an island that lies on none of them comes last
      lay(whole ? lands.loose : lands.mesh, kind, when, soil, { ...coast, ...masked, mode: 2 });
    });
    // from here on it is known what is land, and nothing but that is painted over
    chip.marking(() => {
      if (closer.length) chip.use(this.#land, { ...same, ...coast, masked: 0, mode: 2 });
      for (const { mesh, seen } of closer) {
        if (!mesh) continue;
        chip.tell(this.#land, { fade: soil * seen });
        chip.triangles(mesh);
      }
      if (fine) lay(now.over, 2, 0, 1 - ground.frostly!, masked);
    });
    const people = !o.states || o.tints ? 0 : smooth(PEOPLE + 300, PEOPLE - 700, ago);
    if (people > 0 && this.#ways) {
      const year = toYear(ago);
      let i = WAYS_AT.findIndex((y) => y > year);
      if (i < 0) i = WAYS_AT.length;
      const row = [
        Math.max(0, i - 1),
        i === 0 || i === WAYS_AT.length
          ? 0
          : clamp((year - WAYS_AT[i - 1]!) / (WAYS_AT[i]! - WAYS_AT[i - 1]!)),
      ];
      const many = clamp(Math.sqrt((size * D) / 7), 0.55, 2.4);
      // from close by they would be as large as fields that nobody had, and then the ground itself shows how people live
      const mark = (0.6 / many) * D * close;
      const seen = people * smooth(60, 160, size) * (1 - smooth(13, 26, mark));
      if (seen > 0.01)
        chip.over(
          () => lay(this.#have.get(waysUrl)?.mesh, 3, 0, seen, { row, big: Math.log2(many) * 2 }),
          false,
        );
    }
    if (o.states && ago < 5600) {
      for (const url of this.#periods(ago, clamp(o.soft * 14, 4, 260))) {
        const p = this.#have.get(url);
        if (!p) continue;
        p.used = this.#clock;
        const year = toYear(ago);
        chip.over(() => {
          lay(p.mesh, 4, year, o.fade, {}, p.runs);
          chip.use(this.#edge, {
            ...same,
            kind: 4,
            when: year,
            wide: 2,
            line: clamp(size / 900, 0.3, 0.85),
            mode: 1,
            fade: o.fade * 0.85,
          });
          chip.each(p.lines!);
        });
      }
      // two stretches of history are kept, and the rest is made again when it is wanted
      const held = [...this.#have]
        .filter(([u]) => periods.some((p) => p.url === u))
        .sort((a, b) => b[1].used - a[1].used);
      for (const [url, h] of held.slice(4)) {
        for (const x of [h.mesh, h.lines]) if (x) chip.drop(x);
        this.#have.delete(url);
        this.#asked.delete(url);
      }
    }
    // over the colours of the nations, for a river has none
    if (fine && ago < STREAMS) {
      this.#streams[gradeFor(close, COURSES)]?.forEach((h, i) => {
        const seen = smooth(FROM[i]!, FROM[i]! * 2, size);
        if (seen < 0.01) return;
        chip.over(() => {
          chip.use(this.#edge, {
            ...same,
            ...{ kind: 1, when, wide: 2, mode: 2, masked: 0 },
            line: clamp((size / 560) * (1 - i * 0.25), 0.45, 1.8),
            fade: o.fade * seen,
          });
          chip.each(h);
        });
      });
    }
  }
}
