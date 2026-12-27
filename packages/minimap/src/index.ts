import { clamp, mix } from '@hkp/engine';
import tokens from '@hkp/look/tokens.json';
import { Engraver } from '@hkp/solid';
import { circleIn, drawChart, drawTime, type Inks, type Lens, type Named, type Scene } from './chart.ts';
import { FIGURES, tipOf } from './figures.ts';
import {
  along,
  carried,
  FRAME,
  H,
  inside,
  LEFT,
  type Point,
  placesAt,
  SKY,
  sizeAt,
  up,
  W,
} from './ground.ts';
import { LOOKS } from './looks.ts';
import { type Stream, streamsOf } from './streams.ts';
import { surfaceOf } from './surface.ts';
import { agoAt, deepOf, SHEETS, TYPES } from './types.ts';

export type { Named } from './chart.ts';
export { LOOKS } from './looks.ts';
export { surfaceOf } from './surface.ts';
export { agoAt, deepOf, SHEETS, TYPES, type Type } from './types.ts';

/** Something that can be gone to, as the map needs it. */
export interface Kind {
  readonly id: string;
  readonly name: string;
  /** A few words under the name, such as its dates. */
  readonly gloss?: string;
}
/** What the map is told on each frame. It keeps no state of the world for itself. */
export interface MapState {
  /** What the reader is with, in either world: everything that is held or picked. */
  readonly at: readonly string[];
  /** The type of what fills the page, where that is something smaller than what is held. */
  readonly on?: string | undefined;
  /** Years before today. */
  readonly ago: number;
  /** The date in words. */
  readonly say: string;
  readonly dark: boolean;
  /** Seconds since the last time. */
  readonly dt: number;
  /** How wide the view of the universe is, in metres. */
  readonly across: number;
  /** Where the reader looks at in the mind, in parts of it across and down, and how much of it they see. */
  readonly thought?: { readonly at: Point; readonly wide: number } | undefined;
  /** The world of what was chosen last. The map goes into it when it changes. */
  readonly world?: World | undefined;
}
export type World = 'matter' | 'mind' | 'maths';
export interface MapAsks {
  /** The fields of the mind and the subjects of mathematics, each at its place. */
  readonly fields: readonly Named[];
  readonly subjects: readonly Named[];
  /** Which field leans on which: the flow in the mind runs from the second to the first. */
  readonly links: readonly (readonly [string, string])[];
  /** Everything of a type, or of a field, that exists at a date, the most worth choosing first. */
  kinds(id: string, ago: number): readonly Kind[];
  /** The nearest date at which there is any, for a type that has none now. */
  nearest(id: string, ago: number): number | undefined;
  /** The reader wants to go there. */
  pick(id: string): void;
  /** The reader wants another date. While they drag it is at once, and otherwise time may run there. */
  date(ago: number, atOnce: boolean): void;
  /** The reader wants a view of this width, in metres. */
  size?(across: number): void;
}
/** Where the map stands: its right and lower edges, and how wide it is, at rest and when it is touched. */
export interface Room {
  /** The name of the place. From one place to another the map travels, and in the same place it stays put. */
  readonly where?: string;
  /** Its upper edge, if it hangs from there and does not stand on its foot. */
  readonly top?: number;
  readonly right: number;
  readonly foot: number;
  readonly rest: number;
  readonly full: number;
  /** Time is shown by whatever the map stands on, so it has no line of its own. */
  readonly bare?: boolean;
}

const button = (cls: string, text = ''): HTMLButtonElement => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = text;
  return b;
};
const write = (e: HTMLElement, t: string): void => {
  if (e.textContent !== t) e.textContent = t;
};
const soft = (t: number): number => t * t * (3 - 2 * t);
const slow = (u: number): number => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);

/** The whole circle, as something to go to. */
const RULES = 'mind:rule-physical';
/** How many kinds a disc holds at once. */
const MOST = 6;
/** The open disc fills the frame. */
const DISC = 113;
const MIDDLE: Point = [W / 2, 149];
const WORLDS: readonly World[] = ['matter', 'mind', 'maths'];
const NAMES = ['The physical world', 'Mind', 'Mathematics'] as const;
/** Each place that can be touched is a button, so it can be reached by a keyboard and be read out. */
interface Spot {
  readonly button: HTMLButtonElement;
  act(): void;
  /** It opens a disc. */
  disc: boolean;
  used: boolean;
}

export class MiniMap {
  readonly #root: HTMLElement;
  readonly #asks: MapAsks;
  readonly #chart = document.createElement('canvas');
  readonly #canvas = document.createElement('canvas');
  readonly #hits = document.createElement('div');
  readonly #disc = document.createElement('div');
  readonly #title = document.createElement('button');
  readonly #note = document.createElement('p');
  readonly #more = button('minimap-more');
  readonly #open = button('minimap-open');
  readonly #date = document.createElement('output');
  readonly #crumbs: readonly HTMLButtonElement[];
  readonly #time = document.createElement('div');
  readonly #scale = document.createElement('div');
  readonly #spots = new Map<string, Spot>();
  readonly #kinds: {
    readonly button: HTMLButtonElement;
    readonly name: HTMLSpanElement;
    readonly gloss: HTMLElement;
    id: string;
  }[];
  readonly #engraver: Engraver | undefined;
  readonly #streams: readonly Stream[];
  readonly #still = matchMedia('(prefers-reduced-motion: reduce)');
  #room: Room = { right: 0, foot: 0, rest: W, full: W };
  /** How far it has come from where it was before, and where that was. */
  #moved = 1;
  #left: readonly [x: number, y: number, scale: number] | undefined;
  #stands: readonly [x: number, y: number, scale: number] | undefined;
  #inks: Inks | undefined;
  #dark: boolean | undefined;
  #sec = 20;
  /** 0 at rest and 1 when it is as wide as it gets. */
  #grown = 0;
  #touched = false;
  /** How far in it is, and the way there. */
  #deep = 0;
  #from = 0;
  #goal = 0;
  #gone = 1;
  #world: World | undefined;
  /** What the pointer is on, and what has its disc open. */
  #hot: string | undefined;
  #since = 0;
  #held: string | undefined;
  #shown: string | undefined;
  #pinned = false;
  #out = 0;
  #first = 0;
  #pointer: Point | undefined;
  #state: MapState | undefined;
  #size = 7;
  #level = 1.5;

  constructor(root: HTMLElement, asks: MapAsks) {
    this.#root = root;
    this.#asks = asks;
    root.classList.add('minimap');
    this.#chart.setAttribute('aria-hidden', 'true');
    this.#canvas.setAttribute('aria-hidden', 'true');
    this.#engraver = Engraver.on(this.#canvas, surfaceOf(false));
    const by = new Map(asks.fields.map((f) => [f.id, f.at]));
    this.#streams = streamsOf(
      asks.links.flatMap(([a, b]) => (by.has(a) && by.has(b) ? [[by.get(b)!, by.get(a)!] as const] : [])),
      FRAME[2] / FRAME[3],
    );
    const head = document.createElement('div');
    head.className = 'minimap-head';
    this.#crumbs = NAMES.map((name, i) => {
      const b = button('minimap-world', name);
      b.dataset.world = WORLDS[i]!;
      b.addEventListener('click', () => this.go(WORLDS[i]!));
      return b;
    });
    head.append(...this.#crumbs, this.#date);
    this.#hits.className = 'minimap-hits';
    this.#slider(this.#time, 'minimap-time', 'Time', (p, done) => {
      const n = SHEETS.length - 1;
      this.#asks.date(agoAt(clamp((W - 11 - p[0]) / (W - 11 - LEFT)) * n), !done);
    });
    this.#slider(this.#scale, 'minimap-scale', 'Scale', (p) => this.#asks.size?.(10 ** sizeAt(p[0])));
    this.#scale.hidden = !asks.size;
    this.#disc.className = 'minimap-disc';
    this.#title.type = 'button';
    this.#title.className = 'minimap-title';
    this.#title.addEventListener('click', () => {
      const id = this.#held;
      if (id === 'rules') this.#take(RULES);
      else if (id && asks.fields.some((f) => f.id === id)) this.#take(`mind:${id}`);
    });
    this.#kinds = Array.from({ length: MOST }, () => {
      const b = button('minimap-kind');
      const [name, gloss] = [document.createElement('span'), document.createElement('i')];
      b.append(name, gloss);
      this.#disc.append(b);
      const k = { button: b, name, gloss, id: '' };
      b.addEventListener('click', () => this.#take(k.id));
      return k;
    });
    this.#more.addEventListener('click', () => {
      if (this.#more.dataset.to) this.#asks.date(Number(this.#more.dataset.to), false);
      else this.#first += MOST;
    });
    this.#disc.append(this.#title, this.#note, this.#more);
    this.#open.setAttribute('aria-label', 'Open the map');
    this.#open.addEventListener('click', () => {
      this.#touched = true;
    });
    root.append(this.#chart, this.#hits, this.#scale, this.#time, this.#canvas, this.#disc, head, this.#open);
    root.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.#pointer = this.#at(e);
    });
    root.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.#pointer = undefined;
      this.#hot = undefined;
      if (!this.#pinned) this.#show(undefined);
    });
    root.addEventListener('pointerdown', (e) => {
      if (!(e.target as Element).closest('button, [role="slider"]')) this.#show(undefined);
    });
    document.addEventListener('pointerdown', (e) => {
      if (root.contains(e.target as Node)) return;
      this.#touched = false;
      this.#show(undefined);
    });
    root.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (this.#shown) this.#show(undefined);
      else if (this.#goal) this.go(WORLDS[this.#goal - 1]!);
      else this.#touched = false;
    });
    for (const f of ['TS Small', 'TS Caps']) void document.fonts?.load(`12px "${f}"`);
    void document.fonts?.load('italic 12px "TS Small"');
  }

  /** Goes into another of the three worlds, inside the frame of the map. */
  go(world: World): void {
    const goal = WORLDS.indexOf(world);
    if (goal === this.#goal) return;
    this.#show(undefined);
    this.#hot = undefined;
    [this.#from, this.#goal, this.#gone] = [this.#deep, goal, this.#still.matches ? 1 : 0];
    if (this.#still.matches) this.#deep = goal;
  }
  set room(room: Room) {
    if (room.where !== this.#room.where && this.#stands && !this.#still.matches) {
      [this.#left, this.#moved] = [this.#stands, 0];
      this.#show(undefined);
      this.#touched = false;
    }
    this.#room = room;
  }

  #at(e: PointerEvent): Point {
    const b = this.#root.getBoundingClientRect();
    return [((e.clientX - b.left) * W) / b.width, ((e.clientY - b.top) * W) / b.width];
  }
  /** A line that is dragged along, for time and for scale. */
  #slider(e: HTMLElement, cls: string, label: string, to: (p: Point, done: boolean) => void): void {
    e.className = cls;
    e.tabIndex = 0;
    e.setAttribute('role', 'slider');
    e.setAttribute('aria-label', label);
    e.addEventListener('pointerdown', (d) => {
      e.setPointerCapture(d.pointerId);
      this.#show(undefined);
      to(this.#at(d), false);
    });
    e.addEventListener('pointermove', (d) => {
      if (e.hasPointerCapture(d.pointerId)) to(this.#at(d), false);
    });
    e.addEventListener('keydown', (k) => {
      const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[k.key];
      const s = this.#state;
      if (!by || !s) return;
      k.preventDefault();
      if (e === this.#scale) this.#asks.size?.(s.across * 10 ** by);
      else this.#asks.date(agoAt(deepOf(s.ago) - by * 0.1), true);
    });
  }
  #take(id: string): void {
    this.#show(undefined);
    this.#touched = false;
    this.#asks.pick(id);
  }
  #show(id: string | undefined): void {
    if (id) {
      if (id !== this.#held) [this.#first, this.#out] = [0, 0];
      this.#held = id;
    } else this.#pinned = false;
    this.#shown = id;
  }

  #kept = new Map<string, readonly Kind[]>();
  #keptAt = Number.NaN;
  #of(id: string): readonly Kind[] {
    const ago = this.#state!.ago;
    if (this.#keptAt !== ago) {
      this.#kept.clear();
      this.#keptAt = ago;
    }
    let list = this.#kept.get(id);
    if (!list) {
      list = this.#asks.kinds(id, ago);
      this.#kept.set(id, list);
    }
    return list;
  }

  show(state: MapState): void {
    const { dt, dark } = state;
    this.#state = state;
    if (!this.#still.matches) this.#sec += dt;
    if (this.#dark !== dark) {
      this.#dark = dark;
      const t = tokens[dark ? 'board' : 'paper'];
      this.#inks = {
        ...{
          paper: t.paper,
          ink: t.ink,
          muted: t.muted,
          rule: t['rule-2'],
          stream: t.stream,
          hi: t.hi,
          dark,
        },
        ...{ mind: t['sx-mind-line'], maths: t['sx-math-line'] },
      };
      if (this.#engraver) this.#engraver.surface = surfaceOf(dark);
    }
    if (state.world !== this.#world) {
      this.#world = state.world;
      if (state.world) this.go(state.world);
    }
    const k = (rate: number): number => (this.#still.matches ? 1 : 1 - Math.exp(-dt * rate));
    if (this.#gone < 1) {
      this.#gone = Math.min(1, this.#gone + dt / (0.55 + 0.4 * Math.abs(this.#goal - this.#from)));
      this.#deep = mix(this.#from, this.#goal, slow(this.#gone));
    }
    const wide = this.#touched || this.#room.rest === this.#room.full;
    this.#grown += ((wide ? 1 : 0) - this.#grown) * k(11);
    if (Math.abs(this.#grown - (wide ? 1 : 0)) < 0.003) this.#grown = wide ? 1 : 0;
    // a pointer that only goes by opens nothing, and one on an open disc keeps it
    const spot = this.#hot ? this.#spots.get(this.#hot) : undefined;
    if (spot?.disc && this.#hot !== this.#shown && this.#sec - this.#since > 0.14 && !this.#over())
      this.#show(this.#hot);
    else if (this.#shown && !this.#pinned && this.#pointer && !this.#over() && this.#hot !== this.#shown)
      this.#show(undefined);
    this.#out += ((this.#shown ? 1 : 0) - this.#out) * k(this.#shown ? 8 : 12);
    if (!this.#shown && this.#out < 0.01) [this.#held, this.#out] = [undefined, 0];

    const { right, foot, rest, full, top } = this.#room;
    let scale = mix(rest, full, soft(this.#grown)) / W;
    let [x, y] = [right - W * scale, top ?? foot - H * scale];
    if (this.#moved < 1 && this.#left) {
      this.#moved = Math.min(1, this.#moved + dt / 0.75);
      const u = slow(this.#moved);
      [x, y, scale] = [mix(this.#left[0], x, u), mix(this.#left[1], y, u), mix(this.#left[2], scale, u)];
    }
    this.#stands = [x, y, scale];
    const r = this.#root;
    r.style.width = `${W}px`;
    r.style.height = `${H}px`;
    r.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(4)})`;
    r.dataset.size = scale > 0.8 ? 'full' : 'small';

    const own = new Set<string>();
    const there = new Set(state.at.filter(Boolean));
    if (state.on) own.add(state.on);
    else for (const t of TYPES) if (this.#of(t.id).some((x) => there.has(x.id))) own.add(t.id);
    for (const id of there) {
      if (!id.startsWith('mind:')) continue;
      own.add(id.startsWith('mind:rule-') ? 'rules' : id.slice(5));
    }
    const type = TYPES.find((t) => own.has(t.id));
    this.#size += (Math.log10(state.across) - this.#size) * k(9);
    this.#level += ((type?.level ?? 1.5) - this.#level) * k(5);
    const maths = this.#asks.subjects.find((f) => own.has(f.id));
    const scene: Scene = {
      ...{
        deep: this.#deep,
        ago: state.ago,
        sec: this.#sec,
        scale,
        hot: this.#shown ?? this.#hot,
        with: own,
      },
      ...{ lens: this.#lens(), size: this.#size, level: this.#level, inks: this.#inks! },
      thought: state.thought && { ...state.thought, ...(maths && { maths: maths.at }) },
      ...{ fields: this.#asks.fields, subjects: this.#asks.subjects, streams: this.#streams },
    };
    const fine = Math.min(devicePixelRatio || 1, 2) * scale;
    const c = this.#chart;
    const [w, h] = [Math.round(W * fine), Math.round(H * fine)];
    if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h];
    const g = c.getContext('2d')!;
    g.setTransform(fine, 0, 0, fine, 0, 0);
    g.clearRect(0, 0, W, H);
    g.save();
    if (this.#deep > 0.002 || this.#out > 0.004) {
      // nothing runs over the frame, and what a disc pushes aside stays off the title and the line of time
      const top = mix(0, 22, clamp(Math.max(this.#deep, this.#out) * 60));
      g.beginPath();
      g.rect(0, top, W, mix(H - 26, FRAME[1] + FRAME[3] + 1, clamp(this.#deep * 60)) - top);
      g.clip();
    }
    drawChart(g, scene);
    g.restore();
    if (!this.#room.bare) drawTime(g, scene);
    this.#time.hidden = !!this.#room.bare;
    this.#hitting(scene);
    this.#labels(state);
    this.#pictures(fine, scene);
  }
  #lens(): Lens | undefined {
    const from = this.#held && this.#home(this.#held);
    if (!from || this.#out < 0.004) return undefined;
    const o = soft(this.#out);
    return { from, to: [mix(from[0], MIDDLE[0], o), mix(from[1], MIDDLE[1], o)], r: DISC, open: o };
  }
  #over(): boolean {
    const p = this.#pointer;
    const l = this.#shown ? this.#lens() : undefined;
    return !!p && !!l && Math.hypot(p[0] - l.to[0], p[1] - l.to[1]) < DISC * l.open + 5;
  }
  /** Where the middle of a type, a field or the circle is now. */
  #home(id: string): Point | undefined {
    const places = placesAt(this.#deep);
    if (id === 'rules') return circleIn(places, this.#deep).at;
    const t = TYPES.find((x) => x.id === id);
    if (t) return carried(SKY, places.mind, [along(t.size), up(t.level)]);
    const f = this.#asks.fields.find((x) => x.id === id);
    return f && inside(places.mind, f.at);
  }

  /** Puts a button wherever something can be touched. */
  #hitting(s: Scene): void {
    for (const x of this.#spots.values()) x.used = false;
    const put = (
      id: string,
      label: string,
      [x, y, w, h]: readonly [number, number, number, number],
      act: () => void,
      disc = false,
    ): void => {
      let spot = this.#spots.get(id);
      if (!spot) {
        const b = button('minimap-spot');
        const own: Spot = { button: b, act, disc, used: true };
        b.addEventListener('click', () => own.act());
        b.addEventListener('pointerenter', (e) => {
          if (e.pointerType === 'mouse') [this.#hot, this.#since] = [id, this.#sec];
        });
        b.addEventListener('pointerleave', () => {
          if (this.#hot === id) this.#hot = undefined;
        });
        b.addEventListener('focus', () => {
          if (!b.matches(':focus-visible')) return;
          this.#hot = id;
          if (own.disc) {
            this.#pinned = true;
            this.#show(id);
          }
        });
        this.#hits.append(b);
        this.#spots.set(id, own);
        spot = own;
      }
      Object.assign(spot, { act, disc, used: true });
      const { style } = spot.button;
      spot.button.setAttribute('aria-label', label);
      style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      style.width = `${w.toFixed(1)}px`;
      style.height = `${h.toFixed(1)}px`;
    };
    const open = (id: string) => (): void => {
      if (this.#shown === id && this.#out > 0.6 && !this.#pinned) {
        this.#pinned = true;
        return;
      }
      this.#pinned = true;
      this.#show(this.#shown === id && this.#out > 0.6 ? undefined : id);
    };
    const places = placesAt(s.deep);
    const minds = deepOf(s.ago) < 4.9;
    if (this.#gone >= 1 && s.scale > 0.8) {
      const { at, r } = circleIn(places, s.deep);
      if (this.#goal === 0) {
        if (minds) {
          put('mind', 'Go into the mind', SKY, () => this.go('mind'));
          put('mathematics', 'Go into mathematics', places.maths, () => this.go('maths'));
        }
        for (const t of TYPES) {
          if (s.ago > t.from) continue;
          const [x, y] = [along(t.size), up(t.level)];
          const parts = t.name.split('\n');
          const w = 14 + Math.max(...parts.map((p) => p.length)) * 7;
          const h = 7 + parts.length * 11;
          const left = t.side === 'left' ? x - w : t.side === 'above' ? x - w / 2 : x - 9;
          put(
            t.id,
            parts.join(' '),
            [
              left,
              y + (t.side === 'above' ? 6 : 9) - h - (t.side === 'above' ? 3 : 0),
              t.side === 'above' ? w : w + 9,
              h + (t.side === 'above' ? 3 : 0),
            ],
            open(t.id),
            true,
          );
        }
      } else if (this.#goal === 1) {
        for (const f of this.#asks.fields) {
          if (s.ago > f.from || f.id === 'mathematics') continue;
          const [x, y] = inside(places.mind, f.at);
          const w = 18 + f.name.length * 7;
          put(f.id, f.name, [x - w / 2, y - 12, w, 24], open(f.id), true);
        }
        put('mathematics', 'Go into mathematics', places.maths, () => this.go('maths'));
      } else
        for (const f of this.#asks.subjects) {
          if (s.ago > f.from) continue;
          const [x, y] = inside(places.maths, f.at);
          const parts = f.name.split('\n');
          const w = 14 + Math.max(...parts.map((p) => p.length)) * 6.8;
          const h = 12 + parts.length * 11;
          put(f.id, parts.join(' '), [x - w / 2, y - h / 2, w, h], () => this.#take(`mind:${f.id}`));
        }
      put(
        'rules',
        'The mathematics that matter obeys',
        [at[0] - r - 3, at[1] - r - 3, r * 2 + 6, r * 2 + 6],
        open('rules'),
        true,
      );
    }
    for (const [id, x] of this.#spots) {
      x.button.hidden = !x.used;
      if (!x.used && this.#hot === id) this.#hot = undefined;
      const here = s.with.has(id);
      if (x.button.getAttribute('aria-current') !== String(here))
        x.button.setAttribute('aria-current', String(here));
    }
  }

  #slots: { id: string; x: number; y: number }[] = [];
  #labels(state: MapState): void {
    write(this.#date, state.ago < 0.5 ? 'Today' : state.say);
    this.#crumbs.forEach((b, i) => {
      b.hidden = i > this.#goal;
      b.setAttribute('aria-current', String(i === this.#goal));
      b.classList.toggle('minimap-short', this.#goal === 2 && i === 0);
      write(b, this.#goal === 2 && i === 0 ? 'Physical' : NAMES[i]!);
    });
    this.#time.setAttribute('aria-valuetext', this.#date.textContent!);
    this.#time.setAttribute('aria-valuenow', String(Math.round(100 - deepOf(state.ago) * 10)));
    this.#scale.setAttribute('aria-valuetext', `10 to the power ${Math.round(this.#size)} metres`);
    this.#scale.setAttribute('aria-valuenow', String(Math.round(this.#size)));
    this.#scale.style.display = this.#goal ? 'none' : '';
    const lens = this.#lens();
    const o = lens ? soft(clamp((this.#out - 0.35) / 0.65)) : 0;
    this.#disc.style.visibility = o > 0.01 ? 'visible' : 'hidden';
    this.#slots = [];
    if (!lens || !this.#held || o <= 0.01) return;
    const id = this.#held;
    const all = this.#of(id);
    if (this.#first >= all.length) this.#first = 0;
    const list = all.slice(this.#first, this.#first + MOST);
    const [cx, cy] = lens.to;
    this.#disc.style.opacity = String(o);
    const field = this.#asks.fields.find((f) => f.id === id);
    const type = TYPES.find((t) => t.id === id);
    write(this.#title, field?.name ?? type?.name ?? 'Physics mathematics');
    this.#title.disabled = !!type;
    this.#disc.dataset.world = type ? 'matter' : field ? 'mind' : 'maths';
    this.#kinds.forEach((k, i) => {
      const kind = list[i];
      k.button.hidden = !kind;
      if (!kind) return;
      k.id = kind.id;
      // a long word may be broken where its parts meet
      write(k.name, kind.name.replace('Electromagnetism', 'Electro\u00admagnetism'));
      write(k.gloss, kind.gloss ?? '');
      const drawn = kind.id in LOOKS;
      const a = -Math.PI / 2 + ((i + (list.length % 2 ? 0 : 0.5)) / list.length) * Math.PI * 2;
      const far = DISC * 0.655 * mix(0.6, 1, o);
      const [x, y] = [cx + Math.cos(a) * far, cy + Math.sin(a) * far];
      this.#slots.push({ id: kind.id, x, y });
      k.button.dataset.drawn = String(drawn);
      k.button.setAttribute('aria-current', String(state.at.includes(kind.id)));
      k.button.style.transform = `translate(${(x - 35).toFixed(1)}px, ${(y - (drawn ? 22 : 13)).toFixed(1)}px)`;
    });
    let [note, more] = ['', ''];
    delete this.#more.dataset.to;
    if (!all.length) {
      const to = this.#asks.nearest(id, state.ago);
      note =
        to === undefined
          ? 'There are none to visit yet.'
          : to > state.ago
            ? 'They belong to an earlier time.'
            : 'They come later.';
      if (to !== undefined) {
        more = 'Go to the nearest';
        this.#more.dataset.to = String(to);
      }
    } else if (all.length > MOST) more = 'Show others';
    write(this.#note, note);
    write(this.#more, more);
    this.#more.hidden = !more;
    this.#title.style.transform = `translate(${cx - 36}px, ${cy + (type ? 7 : field ? -7 : -13)}px)`;
    this.#note.style.transform = `translate(${cx - 55}px, ${cy + 34}px)`;
    this.#more.style.transform = `translate(${cx - 55}px, ${cy + (note ? 64 : 89)}px)`;
  }

  #pictures(fine: number, s: Scene): void {
    const e = this.#engraver;
    const { lens } = s;
    this.#canvas.style.visibility = lens ? 'visible' : 'hidden';
    if (!lens) return;
    // the paper of the disc
    const g = this.#chart.getContext('2d')!;
    g.setTransform(fine, 0, 0, fine, 0, 0);
    const { ink, paper, mind, maths } = s.inks;
    const colour =
      this.#held === 'rules' ? maths : this.#asks.fields.some((f) => f.id === this.#held) ? mind : ink;
    const r = DISC * lens.open;
    g.beginPath();
    g.arc(...lens.to, r, 0, Math.PI * 2);
    g.fillStyle = paper;
    g.fill();
    g.strokeStyle = colour;
    g.globalAlpha = clamp(lens.open * 2);
    g.lineWidth = 1.2;
    g.stroke();
    g.beginPath();
    g.arc(...lens.to, Math.max(0, r - 3.5), 0, Math.PI * 2);
    g.lineWidth = 0.5;
    g.stroke();
    g.globalAlpha = 1;
    if (!e) return;
    const ago = Math.max(0, s.ago);
    e.begin(W, H, fine, this.#sec);
    const o = clamp((this.#out - 0.3) / 0.7);
    const fig = this.#held ? FIGURES[this.#held] : undefined;
    if (fig && TYPES.some((t) => t.id === this.#held))
      e.thing(this.#held!, fig.pieces({ ago, sec: this.#sec, px: 40 }), {
        ...{ at: [lens.to[0], lens.to[1] - 15, 200], px: 38 * lens.open, turn: tipOf(fig) },
        ink: lens.open * (this.#of(this.#held!).length ? 1 : 0.42),
      });
    for (const { id, x, y } of o > 0.02 ? this.#slots : []) {
      const l = LOOKS[id];
      if (!l) continue;
      e.thing(`kind-${id}`, l.pieces({ ago, age: AGE[id] ?? 4e9, sec: this.#sec, px: 27 }), {
        ...{ at: [x, y - 8, 400], px: 27, turn: tipOf(l), ink: o },
      });
    }
  }
}
/** A star on the disc is drawn as the kind that it stands for, in the middle of its life. */
const AGE: Readonly<Record<string, number>> = { sun: 4.5e9, supergiant: 9e6 };
