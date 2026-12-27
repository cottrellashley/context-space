import { clamp, mix } from '@hkp/engine';
import tokens from '@hkp/look/tokens.json';
import { depthFor, Engraver, type Flow, flowOf, type Lay, laid, type Spring, stretch } from '@hkp/solid';
import { drawSheets, type Frame, frameOf, type Inks, ideaBox } from './chart.ts';
import { FIGURES, tipOf } from './figures.ts';
import { LOOKS } from './looks.ts';
import { surfaceOf } from './surface.ts';
import { ageOf, agoAt, deepOf, type Point, SHEETS, TYPES, type Type } from './types.ts';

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
/** What the universe tells the map on each frame. The map keeps no state of the world for itself. */
export interface MapState {
  /** What the reader is with, in either world: everything that is held or picked. */
  readonly at: readonly string[];
  /** Years before today. */
  readonly ago: number;
  /** The date in words. */
  readonly say: string;
  readonly dark: boolean;
  /** Seconds since the last time. */
  readonly dt: number;
}
export interface MapAsks {
  /** Everything of a type that exists at a date, the most worth choosing first. */
  kinds(type: Type, ago: number): readonly Kind[];
  /** The nearest date at which there is any, for a type that has none now. */
  nearest(type: Type, ago: number): number | undefined;
  /** The reader wants to go there. */
  pick(id: string): void;
  /** The reader wants another date. While they drag it is at once, and otherwise time may run there. */
  date(ago: number, atOnce: boolean): void;
}
/** Where the map is on the page, large and small: left, top, width, height. */
export interface Room {
  readonly large: readonly [number, number, number, number];
  /** Left, foot and height. Its width follows from the large one. */
  readonly small: readonly [left: number, foot: number, height: number];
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
const put = (e: HTMLElement, x: number, y: number): void => {
  e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
};
const soft = (t: number): number => t * t * (3 - 2 * t);

interface Spot {
  readonly type: Type;
  readonly button: HTMLButtonElement;
  readonly label: HTMLSpanElement;
  x: number;
  y: number;
  px: number;
  /** How much of it there is at this date. */
  ink: number;
  /** How far an open disc is over it, from 0 to 1. */
  under: number;
}
/** How many kinds a disc holds at once. */
const MOST = 8;

export class MiniMap {
  readonly #root: HTMLElement;
  readonly #asks: MapAsks;
  readonly #sheets = document.createElement('canvas');
  readonly #canvas = document.createElement('canvas');
  readonly #disc = document.createElement('div');
  readonly #note = document.createElement('p');
  readonly #turn = button('minimap-more');
  readonly #open = button('minimap-open');
  readonly #shut = button('minimap-shut', 'Close');
  readonly #on = button('minimap-on');
  readonly #now = button('minimap-on', 'Today');
  readonly #age = document.createElement('em');
  readonly #date = document.createElement('b');
  readonly #way = document.createElement('span');
  readonly #tabs: readonly HTMLButtonElement[];
  readonly #spots: readonly Spot[];
  readonly #kinds: {
    readonly button: HTMLButtonElement;
    readonly name: HTMLSpanElement;
    readonly gloss: HTMLElement;
    id: string;
  }[];
  readonly #engraver: Engraver | undefined;
  readonly #still = matchMedia('(prefers-reduced-motion: reduce)');
  #room: Room = { large: [0, 0, 1, 1], small: [0, 0, 1] };
  #frame: Frame = frameOf(900, 600);
  #flow: Flow | undefined;
  #laid = '';
  #inks: Inks | undefined;
  #dark: boolean | undefined;
  #sec = 20;
  /** 1 is large, 0 is small. */
  #grown = 1;
  #large = true;
  /** The type whose disc is open, how far, and which of its kinds are on it. */
  #held: Type | undefined;
  #want: Type | undefined;
  #since = 0;
  #out = 0;
  #from = 0;
  #centre: Point = [0, 0];
  #pinned = false;
  #pointer: Point | undefined;
  #ago = 0;
  #high = 1;
  #drawn = '';
  #at: readonly string[] = [];
  onchange: (() => void) | undefined;

  constructor(root: HTMLElement, asks: MapAsks) {
    this.#root = root;
    this.#asks = asks;
    root.classList.add('minimap');
    this.#sheets.setAttribute('aria-hidden', 'true');
    this.#canvas.setAttribute('aria-hidden', 'true');
    this.#engraver = Engraver.on(this.#canvas, surfaceOf(false));
    if (this.#engraver) this.#engraver.onrestored = () => this.#layField();
    const head = document.createElement('div');
    head.className = 'minimap-head';
    head.append(this.#age, this.#date);
    const later = document.createElement('div');
    later.className = 'minimap-later';
    later.append(this.#on, this.#now);
    this.#on.addEventListener('click', () =>
      this.#asks.date(SHEETS[Number(this.#on.dataset.to)]!.ago, false),
    );
    this.#now.addEventListener('click', () => this.#asks.date(0, false));
    this.#way.className = 'minimap-time';
    this.#way.innerHTML = 'Time <i>how long ago</i>';
    this.#tabs = SHEETS.map((s) => {
      const b = button('minimap-tab');
      const [n, w] = [document.createElement('span'), document.createElement('span')];
      n.textContent = s.name;
      w.textContent = s.when;
      b.append(n, w);
      b.addEventListener('click', () => this.#asks.date(s.ago, false));
      return b;
    });
    this.#spots = TYPES.map((type) => {
      const b = button('minimap-type');
      const label = document.createElement('span');
      label.textContent = type.name;
      b.append(label);
      b.addEventListener('click', () => {
        this.#pinned = true;
        this.#show(this.#held === type && this.#out > 0.6 ? undefined : type);
      });
      b.addEventListener('focus', () => {
        if (b.matches(':focus-visible')) this.#show(type);
      });
      b.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return;
        [this.#want, this.#since] = [type, this.#sec];
      });
      b.addEventListener('pointerleave', () => {
        this.#want = undefined;
      });
      return { type, button: b, label, x: 0, y: 0, px: 0, ink: 0, under: 0 };
    });
    this.#disc.className = 'minimap-disc';
    this.#kinds = Array.from({ length: MOST }, () => {
      const b = button('minimap-kind');
      const [name, gloss] = [document.createElement('span'), document.createElement('i')];
      b.append(name, gloss);
      this.#disc.append(b);
      const k = { button: b, name, gloss, id: '' };
      b.addEventListener('click', () => {
        this.#asks.pick(k.id);
        this.large = false;
      });
      return k;
    });
    this.#turn.addEventListener('click', () => {
      if (this.#turn.dataset.to) this.#asks.date(Number(this.#turn.dataset.to), false);
      else this.#from += this.#most;
    });
    this.#disc.append(this.#note, this.#turn);
    this.#open.setAttribute('aria-label', 'Open the map');
    this.#open.addEventListener('click', () => {
      this.large = true;
    });
    this.#shut.setAttribute('aria-label', 'Close the map');
    this.#shut.addEventListener('click', () => {
      this.large = false;
    });
    root.append(this.#sheets, this.#canvas, this.#way, ...[...this.#tabs].reverse(), head, later);
    root.append(...this.#spots.map((s) => s.button), this.#disc, this.#shut, this.#open);
    root.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.#pointer = this.#inside(e);
    });
    root.addEventListener('pointerleave', () => {
      this.#pointer = undefined;
      if (!this.#pinned) this.#show(undefined);
    });
    root.addEventListener('pointerdown', (e) => {
      if (!(e.target as Element).closest('button')) this.#show(undefined);
    });
    root.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (this.#held) this.#show(undefined);
      else this.large = false;
    });
    // turning the wheel goes down through the sheets
    root.addEventListener(
      'wheel',
      (e) => {
        if (!this.#large) return;
        e.preventDefault();
        const by = e.deltaMode ? e.deltaY * 18 : e.deltaY;
        this.#asks.date(agoAt(deepOf(this.#ago) + clamp(by, -120, 120) * 0.0022), true);
      },
      { passive: false },
    );
    document.fonts?.addEventListener('loadingdone', () => {
      this.#drawn = '';
    });
    for (const f of ['TS Display', 'TS Small', 'TS Caps']) void document.fonts?.load(`16px "${f}"`);
    void document.fonts?.load('italic 16px "TS Small"');
  }

  get large(): boolean {
    return this.#large;
  }
  set large(on: boolean) {
    if (on === this.#large) return;
    this.#large = on;
    if (!on) this.#show(undefined);
    this.onchange?.();
  }
  set room(room: Room) {
    this.#room = room;
    const key = room.large.slice(2).map(Math.round).join();
    if (key === this.#laid || room.large[2] < 200 || room.large[3] < 200) return;
    this.#laid = key;
    this.#frame = frameOf(room.large[2], room.large[3]);
    this.#root.toggleAttribute('data-narrow', room.large[2] < 350);
    this.#layField();
  }

  #inside(e: PointerEvent): Point {
    const b = this.#root.getBoundingClientRect();
    const k = this.#frame.w / b.width;
    return [(e.clientX - b.left) * k, (e.clientY - b.top) * k];
  }
  #show(type: Type | undefined): void {
    if (type) {
      if (type !== this.#held) [this.#from, this.#out] = [0, 0];
      this.#held = type;
    } else this.#pinned = false;
    this.#shown = type;
  }
  #shown: Type | undefined;

  /** Where a type stands on the front sheet. */
  #home(t: Type): Point {
    const { x, y, sw, sh, head, tall } = this.#frame;
    const [u, v] = tall ? t.tall : t.wide;
    if (t.id === 'ideas') {
      const [bx, by, bw, bh] = ideaBox(this.#frame);
      return [bx + bw / 2, by + bh * 0.5];
    }
    // its name stays above the axis
    return [x + u * sw, Math.min(y + sh - v * (sh - head), y + sh - this.#unit * t.size * 0.53 - 25)];
  }
  get #unit(): number {
    const { sw, sh, tall } = this.#frame;
    return tall ? Math.min(sw * 0.2, sh * 0.13) : Math.min(sw * 0.1, sh * 0.17);
  }
  get #box(): Lay['box'] {
    const { x, y, sw, sh, head } = this.#frame;
    return [x, y + head, sw, sh - head];
  }
  /** The space goes on beyond the edge of the sheet, so that when it opens round a thing no edge of it comes in. */
  get #space(): Lay['box'] {
    const [x, y, w, h] = this.#box;
    return [x - w * 0.12, y - h * 0.16, w * 1.24, h * 1.32];
  }
  #layField(): void {
    const box = this.#space;
    const homes = new Map(TYPES.map((t) => [t.id, this.#home(t)]));
    const springs: Spring[] = TYPES.map((t) => ({
      at: homes.get(t.id)!,
      r: this.#unit * 0.5,
      phase: t.phase,
      pull: t.pull ?? 0.15,
      turn: t.turn ?? 0,
    }));
    const links = TYPES.flatMap((t) => t.out.map((o) => [...homes.get(o)!, ...homes.get(t.id)!] as const));
    if (this.#flow) this.#engraver?.forget(this.#flow.key);
    const near = this.#frame.tall ? 7 : 8;
    this.#flow = flowOf({ key: this.#laid, box, links, springs, near, far: near * 1.9 });
    this.#drawn = '';
  }
  /** How wide a disc is, from its middle to its edge. */
  get #reach(): number {
    const [, , w, h] = this.#box;
    return this.#frame.tall ? Math.min(w * 0.49, h * 0.4) : Math.min(h * 0.44, 212);
  }

  show(state: MapState): void {
    const { dt, dark, ago } = state;
    if (!this.#flow) return;
    this.#sec += this.#still.matches ? 0 : dt;
    this.#ago = ago;
    this.#at = state.at;
    if (this.#dark !== dark) {
      this.#dark = dark;
      this.#drawn = '';
      const t = tokens[dark ? 'board' : 'paper'];
      this.#inks = {
        ...{ ink: t.ink, muted: t['ink-2'], rule: t['rule-2'], paper: t.paper, mind: t['sx-mind-line'] },
        under: `color-mix(in srgb, ${t.ink} 5%, ${t.paper})`,
        mindWash: `color-mix(in srgb, ${t['th-mind']} ${dark ? 22 : 26}%, ${t.paper})`,
      };
      if (this.#engraver) this.#engraver.surface = surfaceOf(dark);
    }
    const k = (rate: number): number => (this.#still.matches ? 1 : 1 - Math.exp(-dt * rate));
    this.#grown += ((this.#large ? 1 : 0) - this.#grown) * k(9);
    if (Math.abs(this.#grown - (this.#large ? 1 : 0)) < 0.002) this.#grown = this.#large ? 1 : 0;
    // a pointer that only goes by opens nothing, and one on an open disc keeps it
    if (this.#want && this.#large && this.#sec - this.#since > 0.13 && !this.#over()) this.#show(this.#want);
    else if (this.#shown && !this.#pinned && this.#pointer && !this.#over() && this.#want !== this.#shown)
      this.#show(undefined);
    this.#out += ((this.#shown ? 1 : 0) - this.#out) * k(this.#shown ? 7 : 11);
    if (!this.#shown && this.#out < 0.01) [this.#held, this.#out] = [undefined, 0];
    this.#place();
    const lay = this.#move(k(6));
    this.#write(state);
    this.#draw(lay);
  }
  #over(): boolean {
    const p = this.#pointer;
    if (!p || !this.#held || !this.#shown) return false;
    return Math.hypot(p[0] - this.#centre[0], p[1] - this.#centre[1]) < this.#reach + 14;
  }
  /** The whole map is one page that is made smaller, so everything on it stays where it was. */
  #scale = 1;
  #place(): void {
    const { large, small } = this.#room;
    const g = soft(this.#grown);
    const s = small[2] / large[3];
    this.#scale = Math.exp(mix(Math.log(s), 0, g));
    const [x, y] = [mix(small[0], large[0], g), mix(small[1] - small[2], large[1], g)];
    const r = this.#root;
    r.style.width = `${large[2]}px`;
    r.style.height = `${large[3]}px`;
    r.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${this.#scale.toFixed(4)})`;
    r.dataset.size = this.#grown > 0.97 ? 'large' : 'small';
    this.#open.style.display = this.#large ? 'none' : '';
  }

  #move(k: number): Lay {
    const box = this.#box;
    const held = this.#held;
    const o = this.#out;
    const space = this.#space;
    let lay: Lay = { box: space, focus: [0, 0], centre: [0, 0], depth: 0 };
    const R = this.#reach;
    if (held) {
      const focus = this.#home(held);
      // the disc is moved in from the edge of the sheet, and the space goes with it
      const fit = (v: number, a: number, long: number): number =>
        long < 2 * R + 8 ? a + long / 2 : clamp(v, a + R + 4, a + long - R - 4);
      const goal: Point = [
        fit(focus[0], box[0], box[2]),
        fit(focus[1], box[1], box[3] - (this.#most < MOST ? 27 : 0)),
      ];
      this.#centre = [mix(focus[0], goal[0], o), mix(focus[1], goal[1], o)];
      const rest = { box: space, focus, centre: this.#centre };
      lay = { ...rest, depth: depthFor(rest, 1) * (1 - o) + depthFor(rest, 3.6) * o };
      if (o < 0.02) lay = { ...lay, depth: 0, centre: focus };
    }
    let high = 0.2;
    for (const s of this.#spots) {
      const there = this.#ago <= s.type.from;
      s.ink += ((there ? 1 : 0) - s.ink) * k;
      if (s.ink < 0.01 && !there) s.ink = 0;
      if (there) high = Math.max(high, (this.#frame.tall ? s.type.tall : s.type.wide)[1] + 0.12);
      const home = this.#home(s.type);
      let [x, y] = held ? laid(lay, ...home) : home;
      const grow = held ? Math.min(1, stretch(lay, ...home)) : 1;
      let px = this.#unit * s.type.size * soft(s.ink) * mix(1, clamp(grow, 0.45, 0.75), o);
      if (s.type === held) px = mix(px, R * 0.44 * Math.min(1.1, s.type.size) * soft(s.ink), o);
      else if (held) {
        // nothing else stands on the disc
        const [dx, dy] = [x - this.#centre[0], y - this.#centre[1]];
        const d = Math.hypot(dx, dy) || 1;
        const clear = (R + px * 0.45) * o;
        if (d < clear) [x, y] = [this.#centre[0] + (dx / d) * clear, this.#centre[1] + (dy / d) * clear];
        x = clamp(x, box[0] + px * 0.4, box[0] + box[2] - px * 0.4);
        y = clamp(y, box[1] + px * 0.4, box[1] + box[3] - px * 0.5 - 24);
      }
      const off = Math.hypot(x - this.#centre[0], y - this.#centre[1]) - R;
      s.under = held && s.type !== held ? o * clamp(1 - off / (px * 0.45)) : 0;
      [s.x, s.y, s.px] = [x, y, px];
    }
    this.#high += (Math.min(1, high) - this.#high) * k;
    return lay;
  }

  #write({ say }: MapState): void {
    const f = this.#frame;
    const { x, y, sw, back, tall } = f;
    const deep = deepOf(this.#ago);
    write(this.#age, ageOf(this.#ago));
    write(this.#date, this.#ago < 0.5 ? 'Today' : say);
    const head = this.#date.parentElement!;
    put(head, x, y);
    head.style.width = `${sw}px`;
    head.style.height = `${f.head}px`;
    this.#tabs.forEach((b, i) => {
      const d = i - deep;
      const there = d > 0.35 && back[2] > 9;
      b.style.visibility = there ? 'visible' : 'hidden';
      if (!there) return;
      b.style.opacity = String(clamp((d - 0.35) * 2));
      b.style.width = `${sw - back[0] * d + back[1] * d}px`;
      b.style.height = `${back[2]}px`;
      put(b, x + back[0] * d, y - back[2] * d);
    });
    // the sheets that lie in front have been laid aside, so there is a way back to the next of them and to today
    const next = Math.ceil(deep - 0.02) - 1;
    this.#on.hidden = next < 1;
    this.#now.hidden = deep < 0.02;
    if (next > 0) write(this.#on, `On to ${SHEETS[next]!.name}`);
    this.#on.dataset.to = String(next);
    put(this.#on.parentElement!, x, y + f.sh + (tall ? 20 : 27));
    this.#on.parentElement!.style.width = `${sw}px`;
    const left = SHEETS.length - 1 - deep;
    this.#way.style.visibility = left > 4 && !tall && back[2] > 9 ? 'visible' : 'hidden';
    this.#way.style.transform = `translate(${x - 2}px, ${y - 40}px) rotate(${-Math.atan2(back[2], back[0])}rad)`;
    put(this.#shut, 0, 0);
    const o = this.#out;
    for (const s of this.#spots) {
      const own = s.type === this.#held;
      const b = s.button;
      b.style.visibility = s.ink > 0.4 ? 'visible' : 'hidden';
      const covered = this.#held && !own ? o : 0;
      b.style.opacity = String((s.ink * 2 - 1) * (1 - covered * 0.75) * (1 - s.under));
      const wide = Math.max(s.px * 0.9, 46);
      b.style.width = `${wide}px`;
      b.style.height = `${s.px * 0.98 + 21}px`;
      put(b, s.x - wide / 2, s.y - s.px * 0.45);
      const here = this.#ofType(s.type);
      b.setAttribute('aria-current', String(here));
      b.setAttribute('aria-expanded', String(own && !!this.#shown));
    }
    this.#disc.style.visibility = o > 0.3 && this.#held ? 'visible' : 'hidden';
    if (this.#held && o > 0.3) this.#fill(this.#held);
  }
  #kept = new Map<string, readonly Kind[]>();
  #keptAt = Number.NaN;
  #of(type: Type): readonly Kind[] {
    if (this.#keptAt !== this.#ago) {
      this.#kept.clear();
      this.#keptAt = this.#ago;
    }
    let list = this.#kept.get(type.id);
    if (!list) {
      list = this.#asks.kinds(type, this.#ago);
      this.#kept.set(type.id, list);
    }
    return list;
  }
  #ofType(type: Type): boolean {
    return this.#of(type).some((k) => this.#at.includes(k.id));
  }
  /** A narrow disc has room for fewer. */
  get #most(): number {
    return this.#reach < 180 ? 6 : MOST;
  }
  #slots: { id: string; x: number; y: number }[] = [];
  #fill(type: Type): void {
    const all = this.#of(type);
    if (this.#from >= all.length) this.#from = 0;
    const list = all.slice(this.#from, this.#from + this.#most);
    const [cx, cy] = this.#centre;
    const R = this.#reach;
    const o = soft(clamp((this.#out - 0.3) / 0.7));
    this.#disc.style.opacity = String(o);
    this.#slots = [];
    this.#kinds.forEach((k, i) => {
      const kind = list[i];
      k.button.hidden = !kind;
      if (!kind) return;
      k.id = kind.id;
      write(k.name, kind.name);
      write(k.gloss, kind.gloss ?? '');
      const a = -Math.PI / 2 + ((i + (list.length % 2 ? 0 : 0.5)) / list.length) * Math.PI * 2;
      const r = R * 0.7 * mix(0.5, 1, o);
      const [x, y] = [cx + Math.cos(a) * r * 1.02, cy + Math.sin(a) * r];
      this.#slots.push({ id: kind.id, x, y });
      k.button.setAttribute('aria-current', String(this.#at.includes(kind.id)));
      const drawn = kind.id in LOOKS;
      k.button.dataset.drawn = String(drawn);
      const w = Math.min(124, R * (this.#most < MOST ? 0.66 : 0.56));
      k.button.style.width = `${w}px`;
      put(k.button, x - w / 2, drawn ? y - R * 0.17 : y - k.button.offsetHeight / 2);
      k.button.style.paddingTop = drawn ? `${R * 0.29}px` : '0';
    });
    const more = all.length - this.#most;
    let note = '';
    let turn = '';
    delete this.#turn.dataset.to;
    if (!all.length) {
      const to = this.#asks.nearest(type, this.#ago);
      note =
        to === undefined
          ? 'There are none to visit yet.'
          : to > this.#ago
            ? 'They belong to an earlier time.'
            : 'They come later.';
      if (to !== undefined) {
        turn = 'Go to the nearest';
        this.#turn.dataset.to = String(to);
      }
    } else if (more > 0) turn = 'Show others';
    write(this.#note, note);
    write(this.#turn, turn);
    this.#turn.hidden = !turn;
    this.#note.style.width = this.#turn.style.width = `${R}px`;
    // under the name in the middle
    const own = this.#spots.find((s) => s.type === type)!;
    const foot = own.y + own.px * 0.53 + 24;
    put(this.#note, cx - R / 2, foot);
    // a narrow disc is full, so this stands under it
    const low = all.length > 0 && this.#most < MOST;
    put(
      this.#turn,
      cx - R / 2,
      low
        ? Math.min(cy + R + 3, this.#box[1] + this.#box[3] - 24)
        : foot + (note ? this.#note.offsetHeight + 3 : 0),
    );
  }

  #draw(lay: Lay): void {
    const f = this.#frame;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    // while it grows it is drawn as fine as it will be
    const fine = dpr * (this.#grown === 0 ? this.#scale : 1);
    const deep = deepOf(this.#ago);
    const idea = this.#spots.find((s) => s.type.id === 'ideas')!.ink * (1 - 0.8 * this.#out);
    const scale = this.#grown === 0 ? this.#scale : 1;
    const key = `${deep.toFixed(4)} ${fine} ${this.#high.toFixed(3)} ${idea.toFixed(3)} ${this.#laid} ${this.#dark} ${this.#out.toFixed(3)} ${this.#centre.map(Math.round)}`;
    if (key !== this.#drawn) {
      this.#drawn = key;
      const c = this.#sheets;
      const [w, h] = [Math.round(f.w * fine), Math.round(f.h * fine)];
      if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h];
      const g = c.getContext('2d')!;
      g.setTransform(fine, 0, 0, fine, 0, 0);
      drawSheets(g, f, deep, this.#inks!, scale, this.#high, idea);
      if (this.#held && this.#out > 0.02) {
        g.beginPath();
        g.arc(...this.#centre, this.#reach * soft(this.#out), 0, Math.PI * 2);
        g.fillStyle = this.#inks!.paper;
        g.fill();
        g.globalAlpha = this.#out;
        g.strokeStyle = this.#inks!.ink;
        g.lineWidth = 1.2;
        g.stroke();
        g.beginPath();
        g.arc(...this.#centre, Math.max(0, this.#reach * soft(this.#out) - 4), 0, Math.PI * 2);
        g.lineWidth = 0.5;
        g.stroke();
        g.globalAlpha = 1;
      }
    }
    const e = this.#engraver;
    if (!e || !this.#flow) return;
    e.begin(f.w, f.h, fine, this.#sec);
    // no line of the field runs over the edge of the sheet
    e.within(this.#box);
    const strong = (this.#dark ? 0.27 : 0.3) * (scale < 0.6 ? 0.7 : 1);
    e.field([[this.#flow, 1]], lay, [], { strong, tint: this.#dark ? 0.09 : 0.075 });
    e.within(undefined);
    const ago = Math.max(0, this.#ago);
    for (const s of this.#spots) {
      if (s.ink < 0.02) continue;
      const own = s.type === this.#held;
      const fig = FIGURES[s.type.id]!;
      const empty = this.#of(s.type).length === 0;
      e.thing(s.type.id, fig.pieces({ ago, sec: this.#sec, px: s.px }), {
        at: [s.x, s.y, own ? 200 : 0],
        px: s.px,
        turn: tipOf(fig),
        ink: s.ink * (empty ? 0.42 : 1) * (this.#held && !own ? (1 - 0.72 * this.#out) * (1 - s.under) : 1),
      });
    }
    const o = clamp((this.#out - 0.3) / 0.7);
    for (const { id, x, y } of o > 0.02 ? this.#slots : []) {
      const l = LOOKS[id];
      if (!l) continue;
      const px = this.#reach * 0.3;
      e.thing(`kind-${id}`, l.pieces({ ago, age: AGE[id] ?? 4e9, sec: this.#sec, px }), {
        ...{ at: [x, y - this.#reach * 0.05, 400], px, turn: tipOf(l), ink: o },
      });
    }
  }
}
/** A star on the disc is drawn as the kind that it stands for, in the middle of its life. */
const AGE: Readonly<Record<string, number>> = { sun: 4.5e9, supergiant: 9e6 };
