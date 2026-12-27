import '../../public/fonts.css';
import './near.css';
import {
  dateOf,
  fromGlobe,
  type Globe,
  type Moment,
  moment,
  onDate,
  onGlobe,
  order,
  secondsBetween,
  secondsLater,
  stretchOf,
  upAt,
} from '@hkp/contract';
import {
  Block,
  type Group,
  type Kept,
  type Loaded,
  type Look,
  lookAt,
  near,
  sayFar,
  sayLeft,
  sayNear,
  sayNumber,
  saySpan,
  sayValue,
  sayWhen,
  unwritten,
} from '@hkp/data';
import earthFile from '../../content/frames/earth.json';
import { Plate } from './map.ts';

const earth = earthFile as unknown as Globe & { radii: readonly [number, number] };
const get = <T extends Element>(what: string): T => document.querySelector<T>(what)!;
const plate = new Plate(get('canvas'));
const [when, slide] = [get<HTMLInputElement>('h1 input'), get<HTMLInputElement>('.date input')];

/** Where the reader is. It is in the address, so that a place and a date can be sent to somebody. */
let [lon, lat, across, date] = [-73.97, 40.75, 60_000, '1912'];
let chosen: string | undefined;
function readAddress(): void {
  const [x, y, km, text] = decodeURIComponent(location.hash.slice(1)).split(',');
  if (!text) return;
  [lon, lat, across, date] = [Number(x), Number(y), Number(km) * 1000, text];
}
const writeAddress = (): void =>
  history.replaceState(
    null,
    '',
    `#${lon.toFixed(3)},${lat.toFixed(3)},${Number((across / 1000).toPrecision(3))},${date}`,
  );

const block = await Block.open('/block');
const words = new Map<string, readonly string[]>();
plate.areasOf = (t) => words.get(t.id) ?? [];

/** How many years round the date to look, less when the date is a day. */
const stretch = (): number => (date.length > 6 ? 2 : 3);
const view = (): Look => {
  let when = moment('1912');
  try {
    // the end of what was written, so that 1912 knows all that happened in that year
    const [a, b] = stretchOf(date);
    when = secondsLater(b, -0.01 * secondsBetween(a, b));
  } catch {
    // what is being typed is not a date yet
  }
  return lookAt({ in: 'earth', at: [lon, lat, 0], across, when }, earth, { stretch: stretch() });
};

/** Which set a tile belongs to. The pack knows it, and what is known is drawn. */
const setOf = new Map<string, string>();
function draw(): void {
  plate.draw(view(), lon, lat, ground, block.tiles(view()), (t) => !!chosen && setOf.get(t.id) === chosen);
  const metre = plate.metre(across);
  const nice = [1, 2, 5]
    .flatMap((n) => Array.from({ length: 8 }, (_, e) => n * 10 ** e))
    .sort((a, b) => a - b);
  const long = nice.findLast((n) => n / metre < 160) ?? 1;
  get('.scale span').textContent = sayFar(long);
  get<HTMLElement>('.scale i').style.width = `${long / metre}px`;
}

/** What has to be here before the areas can be drawn: their names, and their outlines. */
async function learn(tiles: readonly Loaded[]): Promise<void> {
  const v = view();
  await Promise.all(
    tiles.map(async (t) => {
      setOf.set(t.id, block.sortOf(t.line).set);
      if (!t.columns.area || words.has(t.id)) return;
      words.set(t.id, (await block.words(t)).areas);
    }),
  );
  await outlines(tiles, v);
}

/** The outlines of the areas in a view, rough ones when they are small in it. */
async function outlines(tiles: readonly Loaded[], v: Look): Promise<void> {
  const need = new Map<string, 'rough' | 'fine'>();
  for (const t of tiles) {
    const areas = words.get(t.id);
    t.columns.area?.forEach((a, i) => {
      if (!a || t.columns.widestOf[i]! < v.across) return;
      const off = Math.hypot(
        ...[0, 1, 2].map((d) => t.columns.place[i * 3 + d]! + t.head.middle[d]! - v.at[d]!),
      );
      const radius = t.columns.radius![i]!;
      if (off - radius < v.across) need.set(areas![a - 1]!, radius * 6 < v.across ? 'rough' : 'fine');
    });
  }
  await Promise.all(
    [...need].map(async ([id, how]) => {
      if (plate.knows(id, how)) return;
      const outline = await block.outline(id, how);
      if (outline) plate.learn(id, how, outline, earth);
    }),
  );
}

/** Countries lie under everything, at every date. They are only there to say where a place is. */
const countries = block.only('countries');
let ground: readonly string[] = [];
async function lay(v: Look): Promise<void> {
  const today = { ...v, when: onDate(2025), across: v.across * 1.5 };
  const tiles = await block.reach(today, { only: countries });
  await Promise.all(tiles.map(async (t) => words.set(t.id, (await block.words(t)).areas)));
  await outlines(tiles, v);
  ground = tiles.flatMap((t) => words.get(t.id) ?? []);
}

let turn = 0;
async function look(): Promise<void> {
  const mine = ++turn;
  const v = view();
  draw();
  const wide = { ...v, across: across * 1.5 };
  const [tiles] = await Promise.all([block.reach(wide), lay(v)]);
  if (mine !== turn) return;
  await learn(tiles);
  const groups = await near(block, earth, v);
  const pages = await Promise.all(
    groups.map((g) => Promise.all(g.best.map((b) => block.record(b.pack, b.key)))),
  );
  const place = await called(groups, pages);
  if (mine !== turn) return;
  if (!groups.some((g) => g.about.id === chosen))
    chosen = groups.find((g) => g.best[0]!.value !== undefined)?.about.id;
  write(groups, pages, place);
  draw();
}

const make = <K extends keyof HTMLElementTagNameMap>(
  name: K,
  text = '',
  ...inside: readonly Node[]
): HTMLElementTagNameMap[K] => {
  const e = document.createElement(name);
  e.textContent = text;
  e.append(...inside);
  return e;
};

/** The smallest place that the middle of the view lies in. */
async function called(
  groups: readonly Group[],
  pages: readonly (readonly Kept[])[],
): Promise<string | undefined> {
  const inside = groups
    .flatMap((g, k) => g.best.map((b, i) => ({ b, record: pages[k]![i]! })))
    .filter(({ b, record }) => b.far === 0 && (b.area || record.kind === 'province'))
    .sort((x, y) => x.b.radius - y.b.radius)[0];
  if (!inside) return undefined;
  return inside.b.area ? (await block.find(inside.b.area))?.name : inside.record.name;
}

function write(
  groups: readonly Group[],
  pages: readonly (readonly Kept[])[],
  place: string | undefined,
): void {
  const v = view();
  const north = `${Math.abs(lat).toFixed(2)}° ${lat < 0 ? 'south' : 'north'}`;
  const east = `${Math.abs(lon).toFixed(2)}° ${lon < 0 ? 'west' : 'east'}`;
  get('.where').textContent =
    `${place ? `${place}. ` : ''}${north}, ${east}, in a view ${sayFar(across)} wide`;
  get('.more').textContent = sayMore(v);
  get('.sets').replaceChildren(
    ...groups.map(({ about, best, count }, g) => {
      const pick = make('button', '', make('span', about.name));
      pick.ariaPressed = String(about.id === chosen);
      pick.onclick = () => {
        chosen = about.id;
        for (const b of document.querySelectorAll('h2 button')) b.ariaPressed = String(b === pick);
        draw();
      };
      const list = best.map((b, i) => {
        const record = pages[g]![i]!;
        const value = sayValue(b);
        // a date that is known only roughly is told in the words of the source
        const rough = record.dates?.length === 1 ? record.dates[0] : undefined;
        const name = make(
          'span',
          `${record.name}${value && `: ${value}`}, ${rough ?? saySpan(b.from, b.to)}. `,
        );
        const row = make('li', '', name, make('em', `${capital(sayNear(b, v))}.`));
        const line =
          i === 0 && record.values && record.values.steps.length > 4 ? course(record, v.when) : undefined;
        if (line) row.append(line);
        return row;
      });
      const more = count - best.length;
      const { source, mind } = about;
      const foot = make('small', more > 0 ? `And ${sayNumber(more)} more. ` : '');
      if (source) {
        const link = make('a', source.title);
        link.href = source.url;
        foot.append(
          'From ',
          link,
          `${source.by ? `, ${source.by}` : ''}, ${licence(source.licence)}. `,
          [mind, sayLeft(about)].filter(Boolean).join(' '),
        );
      }
      return make('section', '', make('h2', '', pick), make('ul', '', ...list), foot);
    }),
  );
}
/** What the view does not show one by one, so that nothing is missing without a word. */
function sayMore(v: Look): string {
  const counts = new Map<string, number>();
  for (const { why, count } of block.gathered(v)) counts.set(why, (counts.get(why) ?? 0) + count);
  return [...counts]
    .map(([why, n]) => `Up to ${sayNumber(n)} more ${n === 1 ? 'is' : 'are'} ${why} to be shown here.`)
    .join(' ');
}
const licence = (id: string): string =>
  id.startsWith('PDM') ? 'public domain' : id.replace('CC-', 'CC ').replace(/-(?=\d)/, ' ');
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** How a count went through the years, with the date marked on it. */
function course({ values }: Kept, when: Moment): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const [w, h] = [300, 34];
  const steps = values!.steps.map((s) => [unwritten(s[0], -1), unwritten(s[1], 1), s[2]] as const);
  const [first, last] = [steps[0]![0], steps.at(-1)![1]];
  const most = Math.max(...steps.map((s) => s[2] ?? 0));
  const x = (m: Moment): number => (secondsBetween(first, m) / secondsBetween(first, last)) * w;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h + 16}`);
  const put = (name: string, set: Record<string, string | number>, text = ''): void => {
    const e = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(set)) e.setAttribute(k, String(v));
    e.textContent = text;
    svg.append(e);
  };
  put('line', { x1: 0, x2: w, y1: h, y2: h, stroke: '#1d1b18', 'stroke-width': 0.8 });
  for (const [a, b, v] of steps) {
    const here = order(a, when) <= 0 && order(when, b) < 0;
    if (v == null) {
      // no number is not a zero, so it is a gap in the line below as well
      put('line', { x1: x(a), x2: x(b), y1: h, y2: h, stroke: '#fbf8f1', 'stroke-width': 3 });
      continue;
    }
    const high = Math.max(0.5, (v / most) * h);
    put('rect', {
      ...{ x: x(a), y: h - high, width: Math.max(1, x(b) - x(a) - 1), height: high },
      ...{ fill: here ? '#f6d94c' : '#d9d2c3', stroke: here ? '#1d1b18' : 'none', 'stroke-width': 0.8 },
    });
  }
  const small = { y: h + 13, 'font-size': 13, fill: '#6d675d' };
  put('text', { x: 0, ...small }, sayWhen(first));
  put('text', { x: w, 'text-anchor': 'end', ...small }, sayWhen(secondsLater(last, -1)));
  return svg;
}

let waiting = 0;
function moved(): void {
  writeAddress();
  if (document.activeElement !== when) when.value = told();
  slide.value = String(dateOf(view().when).year);
  draw();
  clearTimeout(waiting);
  waiting = window.setTimeout(() => void look(), 120);
}

slide.oninput = () => {
  date = slide.value;
  moved();
};
/** The date in words. It turns into what can be typed when somebody goes there. */
function told(): string {
  try {
    return saySpan(...stretchOf(date));
  } catch {
    return date;
  }
}
when.onfocus = () => {
  when.value = date;
};
when.onblur = () => {
  when.value = told();
};
when.onchange = () => {
  date = when.value.trim();
  moved();
};
const canvas = get<HTMLCanvasElement>('canvas');
canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
canvas.onpointermove = (e) => {
  if (!canvas.hasPointerCapture(e.pointerId)) return;
  shift(-e.movementX, e.movementY);
};
/** Moves the place by so many pixels to the east and to the north. */
function shift(x: number, y: number): void {
  const m = plate.metre(across);
  const at = onGlobe(upAt(lon, lat), earth.radii, 0);
  const [a, b] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180];
  const [e, n] = [x * m, y * m];
  const to = fromGlobe(
    [
      at[0] - Math.sin(a) * e - Math.sin(b) * Math.cos(a) * n,
      at[1] + Math.cos(a) * e - Math.sin(b) * Math.sin(a) * n,
      at[2] + Math.cos(b) * n,
    ],
    earth.radii,
  );
  [lon, lat] = [to[0], Math.max(-85, Math.min(85, to[1]))];
  moved();
}
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    across = Math.min(1.4e7, Math.max(2000, across * 1.0015 ** e.deltaY));
    moved();
  },
  { passive: false },
);
canvas.onkeydown = (e) => {
  const by = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
  if (!by) return;
  e.preventDefault();
  shift(by[0]!, by[1]!);
};
window.onhashchange = () => {
  readAddress();
  chosen = undefined;
  moved();
};
new ResizeObserver(draw).observe(canvas);
readAddress();
moved();
