import { clamp, mix } from '@hkp/engine';
import tokens from '@hkp/look/tokens.json';
import {
  aboutX,
  depthFor,
  Engraver,
  type Flow,
  flowOf,
  type Lay,
  laid,
  type Spring,
  type Surface,
} from '@hkp/solid';
import { GROUPS, type GroupId, KINDS, type Kind } from './kinds.ts';
import { LOOKS } from './looks.ts';

export { GROUPS, KINDS, type Kind } from './kinds.ts';
export { LOOKS } from './looks.ts';

/** What the universe tells the map on each frame. The map keeps no state of the world for itself. */
export interface MapState {
  /** What the reader is centred on. */
  readonly selected: string;
  /** What they are on the way to, if anything. */
  readonly going?: string | undefined;
  /** Years before today. Less than nothing is the future. */
  readonly ago: number;
  /** The age of what is selected, when it is told by its own clock and not by the date. */
  readonly age?: number | undefined;
  readonly dark: boolean;
  /** Seconds since the last time. */
  readonly dt: number;
}
export interface MapAsks {
  /** The reader wants to go there. */
  pick(id: string): void;
  /** Leaves out what the universe cannot go to. */
  has?(id: string): boolean;
}

type Colour = readonly [number, number, number];
const hex = (s: string): Colour =>
  [1, 3, 5].map((i) => Number.parseInt(s.slice(i, i + 2), 16) / 255) as unknown as Colour;
/** The colours of the two surfaces, for anything else that is drawn in this way. */
export function surfaceOf(dark: boolean): Surface {
  const t = tokens[dark ? 'board' : 'paper'];
  const c = (k: keyof typeof t): Colour => hex(t[k]);
  return {
    dark,
    washes: {
      paper: c('paper'),
      matter: c('th-matter'),
      sea: c('th-sea'),
      // a star gives light, so on the blackboard its yellow is brighter than a wash would be
      warm: dark ? hex('#d6a546') : c('th-warm'),
      life: c('th-life'),
      mind: c('th-mind'),
      maths: c('th-maths'),
      ochre: c('th-ochre'),
      hot: hex(dark ? '#d9713a' : '#e07b3a'),
      ice: hex(dark ? '#dfe7e6' : '#ffffff'),
      ink: c('ink'),
    },
    lines: { ink: c('ink'), mind: c('sx-mind-line'), maths: c('sx-math-line'), ochre: c('th-ochre-line') },
    phases: dark
      ? [hex('#86a9c4'), hex('#a9c592'), hex('#b9a5dc'), hex('#7cc4c0')]
      : [hex('#4f7ea6'), hex('#5f8340'), hex('#7b62ab'), hex('#2b7f7c')],
  };
}

type Point = readonly [number, number];
/** Where each type stands, from the whole to the small. In a low, wide map they stand in a row. */
const TALL: Readonly<Record<GroupId, Point>> = {
  universe: [0.17, 0.27],
  galaxy: [0.5, 0.2],
  stars: [0.84, 0.3],
  'solar-system': [0.29, 0.74],
  planets: [0.7, 0.78],
};
const WIDE: Readonly<Record<GroupId, Point>> = {
  universe: [0.1, 0.36],
  galaxy: [0.3, 0.56],
  stars: [0.5, 0.36],
  'solar-system': [0.7, 0.56],
  planets: [0.9, 0.36],
};
/** Where the kinds of one type stand when the map is open at it. */
const SPREAD: Readonly<Record<'tall' | 'wide', readonly (readonly Point[])[]>> = {
  tall: [
    [],
    [[0.5, 0.5]],
    [
      [0.3, 0.45],
      [0.7, 0.55],
    ],
    [
      [0.2, 0.35],
      [0.52, 0.7],
      [0.8, 0.35],
    ],
    [
      [0.2, 0.28],
      [0.68, 0.27],
      [0.31, 0.74],
      [0.8, 0.74],
    ],
    [
      [0.16, 0.27],
      [0.5, 0.22],
      [0.83, 0.3],
      [0.31, 0.74],
      [0.69, 0.75],
    ],
    [
      [0.16, 0.27],
      [0.5, 0.22],
      [0.84, 0.27],
      [0.17, 0.74],
      [0.5, 0.77],
      [0.81, 0.73],
    ],
  ],
  wide: [
    [],
    [[0.5, 0.45]],
    [
      [0.3, 0.45],
      [0.7, 0.45],
    ],
    [
      [0.18, 0.42],
      [0.5, 0.42],
      [0.82, 0.42],
    ],
    [
      [0.13, 0.36],
      [0.38, 0.55],
      [0.62, 0.36],
      [0.87, 0.55],
    ],
    [
      [0.1, 0.36],
      [0.3, 0.56],
      [0.5, 0.36],
      [0.7, 0.56],
      [0.9, 0.36],
    ],
    [
      [0.09, 0.36],
      [0.25, 0.57],
      [0.41, 0.36],
      [0.58, 0.57],
      [0.74, 0.36],
      [0.9, 0.57],
    ],
  ],
};

interface Spot {
  readonly kind: Kind;
  readonly button: HTMLButtonElement;
  readonly label: HTMLSpanElement;
  readonly lead: boolean;
  /** Where it stands when the map is open at its type. */
  spread: Point;
  /** Its place in the space, and where that is on the map now. */
  home: Point;
  x: number;
  y: number;
  px: number;
  ink: number;
  /** How far it has gone from its place in the space to its place among its kind, from 0 to 1. */
  apart: number;
  /** How much larger it is for being the one that is selected, from 0 to 1. */
  held: number;
}

export class MiniMap {
  readonly #root: HTMLElement;
  readonly #asks: MapAsks;
  readonly #engraver: Engraver | undefined;
  readonly #canvas = document.createElement('canvas');
  readonly #way = document.createElement('nav');
  readonly #all = document.createElement('button');
  readonly #type = document.createElement('button');
  readonly #spots: Spot[];
  readonly #still = matchMedia('(prefers-reduced-motion: reduce)');
  #w = 0;
  #h = 0;
  #box: Lay['box'] = [0, 0, 1, 1];
  #flow: Flow | undefined;
  #at: Readonly<Record<GroupId, Point>> = TALL;
  /** The type that the map is open at, or none when it shows every type. */
  #open: GroupId | undefined;
  #was: GroupId = 'universe';
  #deep = 0;
  #focus: Point = [0, 0];
  #dark: boolean | undefined;
  #sec = 20;
  #chosen = '';

  constructor(root: HTMLElement, asks: MapAsks) {
    this.#root = root;
    this.#asks = asks;
    root.classList.add('minimap');
    this.#canvas.setAttribute('aria-hidden', 'true');
    this.#way.className = 'minimap-way';
    this.#way.setAttribute('aria-label', 'What the map shows');
    for (const b of [this.#all, this.#type]) {
      b.type = 'button';
      this.#way.append(b);
    }
    this.#all.textContent = 'All types';
    this.#all.addEventListener('click', () => this.#look(undefined));
    this.#type.addEventListener('click', () => this.#look(this.#was));
    root.append(this.#canvas, this.#way);
    this.#engraver = Engraver.on(this.#canvas, surfaceOf(false));
    if (this.#engraver) this.#engraver.onrestored = () => this.#lay();
    this.#spots = KINDS.filter((k) => asks.has?.(k.id) ?? true).map((kind) => {
      const button = document.createElement('button');
      const label = document.createElement('span');
      button.type = 'button';
      button.className = 'minimap-kind';
      button.append(label);
      button.addEventListener('click', () => this.#touch(kind));
      root.append(button);
      return {
        kind,
        button,
        label,
        lead: false,
        spread: [0, 0],
        home: [0, 0],
        x: 0,
        y: 0,
        px: 0,
        ink: 0,
        apart: 0,
        held: 0,
      };
    });
    // the one that stands for its type is the first that can be gone to, if the usual one cannot
    this.#spots = this.#spots.map((s) => {
      const own = this.#in(s.kind.group);
      const lead = own.find((o) => o.kind.id === GROUPS.find((g) => g.id === s.kind.group)!.lead) ?? own[0];
      return { ...s, lead: lead?.kind.id === s.kind.id };
    });
    new ResizeObserver(() => this.#lay()).observe(root);
    this.#lay();
  }

  #in(group: GroupId): readonly Spot[] {
    return this.#spots.filter((s) => s.kind.group === group);
  }
  /** Opens at a type, or at all of them. This is only looking: the reader goes nowhere. */
  #look(group: GroupId | undefined): void {
    this.#open = group && this.#in(group).length > 1 ? group : undefined;
  }
  #touch(kind: Kind): void {
    // from outside, a type that has several kinds is opened first
    if (this.#open !== kind.group && this.#in(kind.group).length > 1) this.#look(kind.group);
    else this.#asks.pick(kind.id);
  }

  #lay(): void {
    const [w, h] = [this.#root.clientWidth, this.#root.clientHeight];
    if (w < 20 || h < 20) return;
    [this.#w, this.#h] = [w, h];
    this.#box = [-w * 0.16, -h * 0.2, w * 1.32, h * 1.4];
    const wide = this.#wide;
    this.#root.toggleAttribute('data-wide', wide);
    this.#at = wide ? WIDE : TALL;
    const top = this.#top;
    const place = ([x, y]: Point): Point => [x * w, top + y * (h - top)];
    for (const g of GROUPS) {
      const own = this.#in(g.id);
      const c = place(this.#at[g.id]);
      own.forEach((s, i) => {
        const [u, v] = SPREAD[wide ? 'wide' : 'tall'][Math.min(6, own.length)]![i] ?? [0.5, 0.5];
        s.spread = place([u, v]);
        // they are close together until the map opens there
        s.home = [c[0] + (u - 0.5) * w * 0.24, c[1] + (v - 0.5) * (h - top) * 0.26];
      });
    }
    if (this.#flow) this.#engraver?.forget(this.#flow.key);
    const homes = GROUPS.map((g) => place(this.#at[g.id]));
    const links = homes.slice(1).map((b, i) => [...homes[i]!, ...b] as const);
    const springs: Spring[] = GROUPS.map((g, i) => ({
      at: homes[i]!,
      r: h * 0.1,
      phase: g.id === 'planets' ? 1 : 0,
      pull: g.id === 'stars' ? 0.7 : 0.3,
      turn: g.id === 'galaxy' || g.id === 'solar-system' ? 1.1 : 0,
    }));
    this.#flow = flowOf({ key: `${w}x${h}`, box: this.#box, links, springs, near: 7, far: 13 });
    this.#focus = [w / 2, top + (h - top) / 2];
  }
  /** A low, wide map has room for one row only, and for shorter names. */
  get #wide(): boolean {
    return this.#w > this.#h * 2.1;
  }
  get #top(): number {
    return this.#h > 170 ? 30 : 22;
  }

  show(state: MapState): void {
    const { dt, dark, ago } = state;
    if (!this.#w || !this.#root.getClientRects().length) return;
    this.#sec += this.#still.matches ? 0 : dt;
    if (this.#dark !== dark) {
      this.#dark = dark;
      if (this.#engraver) this.#engraver.surface = surfaceOf(dark);
    }
    const chosen = state.going ?? state.selected;
    if (chosen !== this.#chosen) {
      this.#chosen = chosen;
      const kind = this.#spots.find((s) => s.kind.id === chosen)?.kind;
      if (kind) {
        this.#was = kind.group;
        this.#look(kind.group);
      }
    }
    this.#move(dt);
    this.#write(ago);
    this.#draw(state);
  }

  #move(dt: number): void {
    const [w, h] = [this.#w, this.#h];
    const top = this.#top;
    const middle: Point = [w / 2, top + (h - top) / 2];
    const open = this.#open;
    const k = this.#still.matches ? 1 : 1 - Math.exp(-dt * 5.5);
    // it goes to another type by way of the whole, so that the reader sees where that type is
    const goal = open ? ([this.#at[open][0] * w, top + this.#at[open][1] * (h - top)] as const) : middle;
    const off = Math.hypot(goal[0] - this.#focus[0], goal[1] - this.#focus[1]) / w;
    this.#deep += ((open ? clamp(1 - off * 2.2) : 0) - this.#deep) * k;
    this.#focus = [mix(this.#focus[0], goal[0], k), mix(this.#focus[1], goal[1], k)];
    const lay = this.#layNow();
    const unit = Math.min(w * (this.#wide ? 0.17 : 0.25), (h - top) * (this.#wide ? 0.56 : 0.4));
    for (const s of this.#spots) {
      const mine = s.kind.id === this.#chosen;
      s.held += ((mine ? 1 : 0) - s.held) * k;
      const inside = s.kind.group === open;
      const want = open ? (inside ? 1 : 0) : s.lead ? 1 : 0;
      s.ink += (want - s.ink) * k;
      const from = s.lead
        ? ([this.#at[s.kind.group][0] * w, top + this.#at[s.kind.group][1] * (h - top)] as const)
        : s.home;
      const at: Point = [mix(from[0], s.home[0], this.#deep), mix(from[1], s.home[1], this.#deep)];
      const px =
        unit *
        mix(1, this.#wide ? Math.min(s.kind.size, 1.05) : s.kind.size, this.#deep) *
        mix(1, 1.22, s.held);
      const [x, y] = laid(lay, ...at);
      const apart = s.kind.group === open ? this.#deep : 0;
      s.apart += (apart - s.apart) * k;
      [s.x, s.y] = [mix(x, s.spread[0], s.apart), mix(y, s.spread[1], s.apart)];
      s.px += (px - (s.px || px)) * k + (s.px ? 0 : px);
      // whatever is shown stays on the map, with its name
      const half = Math.max(s.px * 0.5, s.label.offsetWidth / 2) + 1;
      if (want) {
        s.x = mix(s.x, clamp(s.x, half, w - half), s.ink);
        s.y = mix(s.y, clamp(s.y, top + s.px * 0.42, h - s.px * 0.5 - 15), s.ink);
      }
    }
  }
  #layNow(): Lay {
    const [w, h] = [this.#w, this.#h];
    const top = this.#top;
    const rest = { box: this.#box, focus: this.#focus, centre: [w / 2, top + (h - top) / 2] as const };
    return { ...rest, depth: depthFor(rest, 1 + 3.4 * this.#deep) };
  }

  #write(ago: number): void {
    const several = this.#in(this.#was).length > 1;
    const name = GROUPS.find((g) => g.id === this.#was)!.name;
    if (this.#type.textContent !== name) this.#type.textContent = name;
    this.#type.hidden = !several;
    this.#all.setAttribute('aria-current', String(!this.#open));
    this.#type.setAttribute('aria-current', String(!!this.#open));
    if (this.#open && this.#open !== this.#was) {
      this.#was = this.#open;
    }
    for (const s of this.#spots) {
      const full = !this.#open && s.lead ? GROUPS.find((g) => g.id === s.kind.group)!.name : s.kind.name;
      const type = this.#wide ? full.replace(/^The (.)/, (_, c: string) => c.toUpperCase()) : full;
      if (s.label.textContent !== type) s.label.textContent = type;
      const there = s.ink > 0.5;
      s.button.style.visibility = there ? 'visible' : 'hidden';
      s.button.style.opacity = String(clamp(s.ink * 2 - 1) * (ago > s.kind.from ? 0.62 : 1));
      const [bw, bh] = [Math.max(s.px * 0.9, 44), Math.max(s.px * 0.9, 44) + 17];
      s.button.style.width = `${bw.toFixed(1)}px`;
      s.button.style.height = `${bh.toFixed(1)}px`;
      const low = s.kind.id === 'solar-system' ? 0.32 : s.kind.id === 'black-hole' ? 0.3 : 0.44;
      const foot = s.y + s.px * low + 18;
      s.button.style.transform = `translate(${(s.x - bw / 2).toFixed(1)}px, ${(foot - bh).toFixed(1)}px)`;
      const on = this.#open
        ? s.kind.id === this.#chosen
        : this.#spots.find((o) => o.kind.id === this.#chosen)?.kind.group === s.kind.group;
      s.button.setAttribute('aria-current', String(on));
    }
  }

  #draw({ ago, age, selected, dark }: MapState): void {
    const e = this.#engraver;
    if (!e || !this.#flow) return;
    e.begin(this.#w, this.#h, Math.min(devicePixelRatio || 1, 2), this.#sec);
    e.field([[this.#flow, 1]], this.#layNow(), [], { strong: dark ? 0.42 : 0.5, tint: dark ? 0.03 : 0.025 });
    for (const s of this.#spots) {
      if (s.ink < 0.02) continue;
      const own = s.kind.id === selected && age !== undefined ? age : s.kind.from - ago;
      const look = LOOKS[s.kind.id];
      if (!look) continue;
      // what is not there yet is drawn as it will be, and pale
      const early = own < 0;
      const told = { ago: early ? 0 : ago, age: early ? s.kind.from : own, sec: this.#sec, px: s.px };
      e.thing(s.kind.id, look.pieces(told), {
        at: [s.x, s.y, 0],
        px: s.px,
        turn: aboutX(look.tip ?? 0.1),
        ink: s.ink * (early ? 0.34 : 1),
      });
    }
  }
}
