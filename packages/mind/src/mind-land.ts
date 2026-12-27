import './style.css';
import tokens from '@hkp/look/tokens.json' with { type: 'json' };
import { type Eye, Ground, type Hill, levelAt, type Paint } from './ground.ts';
import { type Hold, heightAt, heldAt, type Idea, shareAt, yearWords } from './idea.ts';
import { lay, type Spot } from './lay.ts';
import { share } from './outline.ts';

export interface MindOptions {
  readonly ideas: readonly Idea[];
  /** The reader chose an idea, or nothing. */
  onPick?(idea: string | undefined): void;
  /** The reader leaves through a place where the idea was held. */
  onGoTo?(way: { idea: string; place: string; at: readonly [number, number]; date: number }): void;
  /** The reader touched this world. */
  onTouch?(): void;
}
type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const TINTS: Readonly<Record<string, readonly [paper: string, board: string]>> = {
  law: ['#e9c9a6', '#6d4a30'],
  politics: ['#d9b9c4', '#5e3a4b'],
  economics: ['#ecdc9c', '#645628'],
  philosophy: ['#d3cbef', '#463e72'],
  art: ['#c2dbe6', '#2c4d5e'],
  mathematics: ['#b9ded9', '#235a59'],
};
const HOME: Eye = { x: -0.02, y: 0.02, across: 2.95 };
const NEAREST = 0.09;

interface Name {
  readonly spot: Spot;
  readonly root: HTMLButtonElement;
  readonly gloss: HTMLElement;
  wide: number;
  tall: number;
  seen: number;
}

/** The world of the mind. It draws itself only when something has changed. */
export class MindLand {
  readonly root = document.createElement('section');
  readonly spots: ReadonlyMap<string, Spot>;
  readonly #ground: Ground;
  readonly #ways: SVGSVGElement;
  readonly #names: Name[];
  readonly #foot = document.createElement('div');
  readonly #doors = document.createElement('div');
  readonly #ring = document.createElement('p');
  readonly #options: MindOptions;
  #eye: Eye = HOME;
  #trip: { from: Eye; to: Eye; start: number; long: number } | undefined;
  #picked: string | undefined;
  #year = new Date().getFullYear();
  #dark = false;
  #due = 0;
  #was = 0;
  #width = 0;
  #height = 0;
  #hills: Hill[] = [];
  #posted = '';
  /** Where the names on the posts stand on the page. */
  #stood: [number, number, number, number][] = [];
  /** Where the words under the circle stand on the page. */
  #said: [number, number, number, number] | undefined;
  #came: Hold | undefined;

  constructor(options: MindOptions) {
    this.#options = options;
    this.spots = lay(options.ideas);
    this.root.className = 'mind-land';
    this.root.setAttribute('aria-label', 'The mind');
    const canvas = document.createElement('canvas');
    this.#ground = new Ground(canvas);
    this.#ways = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const names = document.createElement('div');
    names.className = 'mind-names';
    this.#names = [...this.spots.values()].map((spot) => {
      const root = document.createElement('button');
      root.type = 'button';
      root.className = spot.depth ? 'mind-name' : 'mind-name mind-subject';
      const name = document.createElement('span');
      name.textContent = spot.idea.name;
      const gloss = document.createElement('i');
      root.append(name, gloss);
      root.addEventListener('click', () => this.open(spot.idea.id));
      names.append(root);
      return { spot, root, gloss, wide: 0, tall: 0, seen: 0 };
    });
    this.#foot.className = 'mind-foot';
    this.#doors.className = 'mind-doors';
    this.#ring.className = 'mind-ring';
    this.#ring.textContent = 'the physical world follows these';
    this.root.append(canvas, this.#ways, this.#ring, names, this.#doors, this.#foot);
    this.#hands(canvas);
    new ResizeObserver(() => this.resize()).observe(this.root);
    void document.fonts?.ready.then(() => this.#measure());
  }

  get idea(): string | undefined {
    return this.#picked;
  }
  get date(): number {
    return this.#year;
  }
  /** Where the reader is looking, from 0 to 1 over the whole land. */
  get at(): [across: number, down: number] {
    return share(this.#eye.x, this.#eye.y);
  }
  /** How much of the land is seen across, from 0 to 1. */
  get across(): number {
    return Math.min(1, this.#eye.across / HOME.across);
  }
  /** Whether it is still moving. */
  get going(): boolean {
    return !!this.#trip;
  }

  /** Goes to an idea, and to a date if one is given. The place that the reader came from stays there as a way back. */
  open(id: string, date?: number, from?: Pick<Hold, 'place' | 'at'>): boolean {
    const spot = this.spots.get(id);
    if (date !== undefined) this.setDate(date);
    if (!spot) return false;
    this.#picked = id;
    this.#came = from && { ...from, from: Number.NEGATIVE_INFINITY };
    const kids = [...this.spots.values()].some((s) => s.idea.in === id);
    this.#go({
      x: spot.x,
      y: spot.y + spot.r * 0.12,
      across: clamp(spot.r * (kids ? 2.9 : 5.4), NEAREST, 1.7),
    });
    this.#options.onPick?.(id);
    this.#ask();
    return true;
  }
  /** Lets go of the idea in view. The land stays where it is. */
  close(): void {
    if (!this.#picked) return;
    this.#picked = undefined;
    this.#came = undefined;
    this.#options.onPick?.(undefined);
    this.#ask();
  }
  home(): void {
    this.close();
    this.#go(HOME);
  }
  setDate(year: number): void {
    if (year === this.#year) return;
    this.#year = year;
    this.#ask();
  }
  setDark(dark: boolean): void {
    this.#dark = dark;
    this.root.classList.toggle('mind-dark', dark);
    this.#ask();
  }
  resize(): void {
    const { width, height } = this.root.getBoundingClientRect();
    if (!width || !height || (width === this.#width && height === this.#height)) return;
    this.#width = width;
    this.#height = height;
    this.#ground.resize(width, height, Math.min(2, devicePixelRatio));
    this.#measure();
    this.#draw(performance.now());
  }

  #measure(): void {
    for (const n of this.#names) {
      n.wide = n.root.offsetWidth;
      n.tall = n.root.offsetHeight;
    }
    this.#ask();
  }
  #go(to: Eye): void {
    const far = Math.hypot(to.x - this.#eye.x, to.y - this.#eye.y) / Math.max(to.across, this.#eye.across);
    const deep = Math.abs(Math.log(to.across / this.#eye.across));
    this.#trip = {
      from: this.#eye,
      to,
      start: performance.now(),
      long: clamp(500 + far * 700 + deep * 420, 500, 2600),
    };
    this.#ask();
  }
  #ask(): void {
    this.#due ||= requestAnimationFrame((now) => {
      this.#due = 0;
      this.#draw(now);
    });
  }

  #move(now: number): void {
    const trip = this.#trip;
    if (!trip) return;
    const t = clamp((now - trip.start) / trip.long, 0, 1);
    const s = t * t * t * (t * (t * 6 - 15) + 10);
    const { from, to } = trip;
    const across = Math.exp(mix(Math.log(from.across), Math.log(to.across), s));
    // The place moves with the zoom, so that the goal stays in view all the way.
    const k =
      Math.abs(to.across - from.across) > 1e-3 * from.across
        ? (across - from.across) / (to.across - from.across)
        : s;
    this.#eye = { x: mix(from.x, to.x, k), y: mix(from.y, to.y, k), across };
    if (t >= 1) this.#trip = undefined;
    else this.#ask();
  }

  #draw(now: number): void {
    if (!this.#width) return;
    this.#move(now);
    const look = tokens[this.#dark ? 'board' : 'paper'];
    const paint: Paint = { paper: rgb(look.paper), ink: rgb(look.ink), sea: rgb(look['th-sea']) };
    const heights = new Map<string, number>();
    const hills: Hill[] = [];
    for (const { idea, x, y, r, depth, root } of this.spots.values()) {
      const high = heightAt(idea, this.#year);
      heights.set(idea.id, high);
      if (high > 0.001)
        hills.push({
          x,
          y,
          r: r * (depth ? 1 : 0.8),
          high: high * (depth ? 1 : 0.3),
          tint: rgb((TINTS[root] ?? TINTS.law!)[this.#dark ? 1 : 0]),
        });
    }
    this.#hills = hills;
    this.#ground.draw(this.#eye, hills, paint, this.#dark);
    const step = this.#was ? Math.min(0.1, (now - this.#was) / 1000) : 1;
    this.#was = now;
    this.#paths(heights);
    this.#circle(heights);
    this.#posts();
    this.#write(heights, step);
    this.#tell();
  }

  /** The top of a hill, on the page. */
  #top(spot: Spot): [number, number, number] {
    return this.#on(spot.x, spot.y, spot.depth ? 0.12 * Math.min(1, 0.5 / this.#eye.across) : 0);
  }
  #on(x: number, y: number, over = 0): [number, number, number] {
    const level = Math.max(0, levelAt(this.#hills, x, y)) + over;
    return this.#ground.put(this.#eye, x, y, level * this.#ground.tall(this.#eye));
  }

  #write(heights: ReadonlyMap<string, number>, step: number): void {
    // the corner at the top right belongs to whoever closes this world, and the words of the circle to the circle
    const taken: [number, number, number, number][] = [[this.#width - 160, 0, this.#width, 48]];
    if (this.#said) taken.push(this.#said);
    taken.push(...this.#stood);
    const picked = this.#picked ? this.spots.get(this.#picked) : undefined;
    const rank = (n: Name) => {
      const { idea, r, depth } = n.spot;
      if (idea.id === this.#picked) return 100;
      const near = picked && (idea.in === picked.idea.id || picked.idea.from?.includes(idea.id));
      const size = r / this.#eye.across;
      return (near ? 20 : 0) + (depth ? size * 10 : size > 0.75 ? 0 : 8) + (heights.get(idea.id) ?? 0);
    };
    let moving = false;
    for (const n of [...this.#names].sort((a, b) => rank(b) - rank(a))) {
      const { idea, r, depth } = n.spot;
      const high = heights.get(idea.id) ?? 0;
      const size = r / this.#eye.across;
      const [x, top, far] = this.#top(n.spot);
      const y = top - (depth ? 7 : 5);
      const on = idea.id === this.#picked;
      let want = high > 0.05 && far < 1.7 && far > 0.5 && (on || (depth ? size > 0.035 : size < 0.75));
      const box = [x - n.wide / 2 - 6, y - n.tall - 2, x + n.wide / 2 + 6, y + 6] as const;
      if (box[0] < 4 || box[2] > this.#width - 4 || box[1] < 4 || box[3] > this.#height - 60) want = false;
      if (want && !on && taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]))
        want = false;
      if (want) taken.push([...box]);
      const seen = clamp(n.seen + (want ? step : -step) * 5, 0, 1);
      if (seen !== n.seen && seen > 0 && seen < 1) moving = true;
      n.seen = seen;
      n.root.style.visibility = seen ? 'visible' : 'hidden';
      n.root.style.opacity = String(seen * clamp((1.75 - far) * 3, 0, 1));
      n.root.classList.toggle('mind-on', on);
      n.root.style.transform = `translate(${(x - n.wide / 2).toFixed(1)}px, ${(y - n.tall).toFixed(1)}px)`;
    }
    if (moving) this.#ask();
  }

  /** What an idea grew out of and what grew out of it, as paths over the ground. */
  #paths(heights: ReadonlyMap<string, number>): void {
    const id = this.#picked;
    const spot = id ? this.spots.get(id) : undefined;
    const lines: string[] = [];
    if (spot && (heights.get(spot.idea.id) ?? 0) > 0.05) {
      const others = [...this.spots.values()].filter(
        (s) => spot.idea.from?.includes(s.idea.id) || s.idea.from?.includes(spot.idea.id),
      );
      for (const other of others) {
        const high = heights.get(other.idea.id) ?? 0;
        if (high < 0.05) continue;
        const a = this.#top(spot);
        const b = this.#top(other);
        const lift = Math.min(90, Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.22);
        const older = spot.idea.from?.includes(other.idea.id);
        lines.push(
          `<path class="${older ? 'mind-older' : 'mind-newer'}" d="M${a[0].toFixed(1)} ${(a[1] + 4).toFixed(1)}Q${((a[0] + b[0]) / 2).toFixed(1)} ${(Math.min(a[1], b[1]) - lift).toFixed(1)} ${b[0].toFixed(1)} ${(b[1] + 4).toFixed(1)}"/>`,
        );
      }
    }
    this.#ways.innerHTML = lines.join('');
  }

  /** The places that hold the idea in view, as posts round its hill. Each is a way back to the Earth. */
  #posts(): void {
    const spot = this.#picked ? this.spots.get(this.#picked) : undefined;
    const came = spot && this.#came;
    const places = spot?.depth ? heldAt(spot.idea, this.#year).filter((h) => h.place !== came?.place) : [];
    const most = this.#width < 700 ? 5 : 9;
    const held = came ? [came, ...places.slice(0, most - 1)] : places.slice(0, most);
    const key = spot ? `${spot.idea.id}|${held.map((h) => h.place + h.from).join()}` : '';
    if (key !== this.#posted) {
      this.#posted = key;
      this.#doors.replaceChildren(
        ...held.map((hold) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mind-door';
          b.textContent = hold.place;
          b.title = `Go to ${hold.place} on the Earth`;
          b.addEventListener('click', () =>
            this.#options.onGoTo?.({ idea: spot!.idea.id, place: hold.place, at: hold.at, date: this.#year }),
          );
          return b;
        }),
      );
    }
    this.#stood = [];
    const lines: string[] = [];
    const near = spot ? clamp((spot.r / this.#eye.across - 0.1) * 12, 0, 1) : 0;
    this.#doors.style.opacity = String(near);
    this.#doors.style.visibility = near ? 'visible' : 'hidden';
    [...this.#doors.children].forEach((b, i, all) => {
      const a = Math.PI * (all.length === 1 ? 0.5 : 0.02 + (0.96 * i) / (all.length - 1));
      const far = spot!.r * (i % 2 ? 0.86 : 0.62);
      const [x, y] = this.#on(spot!.x + Math.cos(a) * far, spot!.y + Math.sin(a) * far);
      const el = b as HTMLElement;
      el.style.transform = `translate(${x.toFixed(1)}px, ${(y - 40).toFixed(1)}px)`;
      if (near) this.#stood.push([x, y - 40, x + el.offsetWidth, y - 18]);
      lines.push(
        `<path class="mind-post" style="opacity:${near}" d="M${x.toFixed(1)} ${y.toFixed(1)}v-38"/>`,
      );
    });
    this.#ways.insertAdjacentHTML('beforeend', lines.join(''));
  }

  /** The circle round the rules that things follow, and its line to the physical world on the other side of the divide. */
  #circle(heights: ReadonlyMap<string, number>): void {
    const rules = [...this.spots.values()].filter((s) => s.idea.rule && (heights.get(s.idea.id) ?? 0) > 0.05);
    this.#ring.style.visibility = rules.length ? 'visible' : 'hidden';
    this.#said = undefined;
    if (!rules.length) return;
    const x = rules.reduce((n, s) => n + s.x, 0) / rules.length;
    const y = rules.reduce((n, s) => n + s.y, 0) / rules.length;
    const r = Math.max(...rules.map((s) => Math.hypot(s.x - x, s.y - y) + s.r * 0.72));
    const round = Array.from({ length: 49 }, (_, i) => {
      const a = (i / 48) * Math.PI * 2;
      return this.#on(x + Math.cos(a) * r, y + Math.sin(a) * r);
    });
    const [left] = [...round].sort((a, b) => a[0] - b[0]);
    const d = round.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join('');
    const down = this.#height * 0.9;
    const on = this.#picked ? this.spots.get(this.#picked)?.root === 'mathematics' : false;
    this.#ways.insertAdjacentHTML('beforeend', `<path class="mind-circle" d="${d}"/>`);
    if (on)
      this.#ways.insertAdjacentHTML(
        'beforeend',
        `<path class="mind-circle" d="M${left![0].toFixed(1)} ${left![1].toFixed(1)}C${(left![0] * 0.6).toFixed(1)} ${left![1].toFixed(1)} ${(left![0] * 0.3).toFixed(1)} ${down.toFixed(1)} 0 ${down.toFixed(1)}"/>`,
      );
    const [px, top] = this.#on(x, y - r);
    const py = top - 30;
    this.#ring.style.transform = `translate(${px.toFixed(1)}px, ${(py + 5).toFixed(1)}px) translateX(-50%)`;
    const seen = clamp((r / this.#eye.across - 0.08) * 20, 0, 1);
    this.#ring.style.opacity = String(seen);
    const half = this.#ring.offsetWidth / 2;
    if (seen) this.#said = [px - half - 4, py + 2, px + half + 4, py + 26];
  }

  #told = '';
  /** The words at the foot: what the idea is, and how far it was held in this year. */
  #tell(): void {
    const year = Math.round(this.#year);
    const spot = this.#picked ? this.spots.get(this.#picked) : undefined;
    const key = `${spot?.idea.id}|${year}`;
    if (key === this.#told) return;
    this.#told = key;
    this.#foot.replaceChildren();
    if (!spot?.depth) return;
    const { idea } = spot;
    const p = document.createElement('p');
    const part = shareAt(idea, year);
    p.textContent = this.#words(idea, year, part);
    this.#foot.append(p);
  }
  #words(idea: Idea, year: number, part: number | undefined): string {
    const { since } = idea;
    if (since !== undefined && year < since)
      return `There is no record of it yet. The first is from ${yearWords(since)}.`;
    if (part !== undefined) {
      const n = part * 100;
      const [there] = heldAt(idea, year);
      if (!n && there)
        return `No whole state is counted for it in ${yearWords(year)}, but it was known in ${there.place}.`;
      if (!n) return `None of the ${idea.of} had it in ${yearWords(year)}.`;
      return `${n < 1 ? 'Less than 1' : Math.round(n)}% of the ${idea.of} had it in ${yearWords(year)}.`;
    }
    return 'How many people held it has not been counted, so every such hill has the same height.';
  }

  #hands(canvas: HTMLCanvasElement): void {
    let last: [number, number] | undefined;
    let moved = 0;
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      last = [e.offsetX, e.offsetY];
      moved = 0;
      this.#trip = undefined;
      this.#options.onTouch?.();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!last) return;
      const a = this.#ground.under(this.#eye, ...last);
      const b = this.#ground.under(this.#eye, e.offsetX, e.offsetY);
      moved += Math.hypot(e.offsetX - last[0], e.offsetY - last[1]);
      last = [e.offsetX, e.offsetY];
      this.#look(this.#eye.x + a[0] - b[0], this.#eye.y + a[1] - b[1], this.#eye.across);
    });
    const up = (e: PointerEvent) => {
      if (last && moved < 4) this.#touch(e.offsetX, e.offsetY);
      last = undefined;
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', () => {
      last = undefined;
    });
    this.root.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.#trip = undefined;
        this.#options.onTouch?.();
        const box = canvas.getBoundingClientRect();
        const at = [e.clientX - box.left, e.clientY - box.top] as const;
        const before = this.#ground.under(this.#eye, ...at);
        const across = clamp(
          this.#eye.across * Math.exp(clamp(e.deltaY, -120, 120) * (e.ctrlKey ? 0.01 : 0.0018)),
          NEAREST,
          3.4,
        );
        const after = this.#ground.under({ ...this.#eye, across }, ...at);
        this.#look(this.#eye.x + before[0] - after[0], this.#eye.y + before[1] - after[1], across);
      },
      { passive: false },
    );
  }
  #look(x: number, y: number, across: number): void {
    this.#eye = { x: clamp(x, -1.7, 1.7), y: clamp(y, -1.15, 1.15), across };
    this.#ask();
  }
  /** The hill that was touched, or the sea. */
  #touch(px: number, py: number): void {
    let best: Spot | undefined;
    let least = 1;
    for (const spot of this.spots.values()) {
      const high = heightAt(spot.idea, this.#year);
      if (high < 0.05 || !spot.depth) continue;
      const [x, y] = this.#top(spot);
      const d =
        Math.hypot(px - x, py - y - (spot.r / this.#eye.across) * this.#width * 0.12) /
        Math.max(14, (spot.r / this.#eye.across) * this.#width * 0.45);
      if (d < least) {
        least = d;
        best = spot;
      }
    }
    if (best) this.open(best.idea.id);
    else this.close();
  }
}
