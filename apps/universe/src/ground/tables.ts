import type { LonLat, Nature } from '@hkp/grow';
import {
  type Ages,
  type Cities,
  type CoastMap,
  type CoastSquare,
  type Coasts,
  type GreatRivers,
  greyOf,
  heightsOf,
  type Kind,
  type Lake,
  type Lines,
  OLDER,
  type People,
  riversOf,
  type Scale,
  type Tables,
  townsOf,
  wholeEarth,
} from '@hkp/nature';
import ages from '@hkp/nature/ages.json?url';
import coastMap from '@hkp/nature/coasts.json?url';
import scale from '@hkp/nature/heights.json?url';
import picture from '@hkp/nature/heights.png?url';
import kinds from '@hkp/nature/kinds.json?url';
import lakes from '@hkp/nature/lakes.json?url';
import lines from '@hkp/nature/lines.json?url';
import livings from '@hkp/nature/livings.json?url';
import rivers from '@hkp/nature/rivers.json?url';
import settings from '@hkp/nature/settings.json?url';
import totals from '@hkp/nature/totals.json?url';
import cities from '@hkp/nature/towns.json?url';
import ways from '@hkp/nature/ways.json?url';
import zones from '@hkp/nature/zones.json?url';
// the same coasts as on the globe from far off
import coasts from '../../../../packages/assets/src/earth/data/today.json?url';
import type { models } from './models.ts';

/**
 * What grew and lived everywhere on the Earth, from the tables of `@hkp/nature`. They are large, so they come by themselves
 * once the page is there. The page and the workers that grow the ground both read them here.
 */
const HERE: LonLat = [-75.15, 39.95];
/** The Delaware is known down to its bay. Above that it runs on roughly, so that it does not begin in a field. */
const ABOVE: readonly LonLat[] = [
  [-74.73, 40.24],
  [-74.8, 40.13],
];

export type Drawn = keyof typeof models | 'house' | 'person' | Going;
/** What goes about: like a sheep or a horse, like a lizard or a bird on its feet, and what is in the air. */
export type Going = 'beast' | 'creature' | 'flier';
/** How each kind is drawn. What there is no shape for yet is left out, and so is what is too small to be made out. */
export interface Look {
  readonly shape: Drawn;
  readonly colour: string;
  /** The other colours of a house, or the coats that one of a kind can have. */
  readonly colours: readonly string[];
  /** Metres in a second for what walks, and when it does. */
  readonly pace?: number;
  /** How high it is for its breadth. */
  readonly ratio: number;
  readonly awake?: Kind['awake'];
  /** How many keep together. */
  readonly together?: Kind['together'];
  /** The months in which it is in leaf. */
  readonly months?: readonly number[];
}
export type Looks = Readonly<Record<string, Look>>;
const SHAPES: Partial<Record<Kind['shape'], Drawn>> = {
  ...{ broadleaf: 'broadleaf', conifer: 'conifer', palm: 'palm', 'tree-fern': 'fern', fern: 'fern' },
  ...{ grass: 'grass', reed: 'grass', herb: 'herb', house: 'house', tent: 'house', person: 'person' },
};
/**
 * Which of its colours a whole animal can have. A list also names the colour of a belly or a beak, and those are far from
 * the first one: a penguin is black with a white front, and none is all white.
 */
export function coats(colours: readonly string[]): readonly string[] {
  const parts = (c: string): number[] => [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16) / 255);
  const first = parts(colours[0]!);
  return colours.filter((c) => Math.hypot(...parts(c).map((v, i) => v - first[i]!)) < 0.37);
}
function shapeOf(k: Kind): Drawn | undefined {
  if (k.shape === 'shrub') return k.high[1] > 0.7 ? 'broadleaf' : 'herb';
  if (k.id === 'australopithecus') return 'person';
  if (k.shape === 'bird' && (k.moves ?? 0) > 5) return k.wide[1] < 0.35 ? undefined : 'flier';
  if (k.shape === 'crocodile') return k.wide[1] < 1.4 ? undefined : 'creature';
  if (k.shape !== 'four-legs' && k.shape !== 'two-legs' && k.shape !== 'bird') return SHAPES[k.shape];
  if (k.high[1] < 0.4) return undefined;
  return k.shape === 'four-legs' &&
    (k.made[0] === 'fur' || k.made[0] === 'wool' || k.made[0] === 'skin-mammal')
    ? 'beast'
    : 'creature';
}
export function looksOf(kinds: readonly Kind[]): Looks {
  const looks: Record<string, Look> = {};
  for (const k of kinds) {
    const shape = shapeOf(k);
    if (!shape) continue;
    looks[k.id] = {
      ...{
        shape,
        colour: k.colours[0]!,
        colours: shape === 'creature' || shape === 'flier' ? coats(k.colours) : k.colours,
      },
      ...{ ratio: (k.high[0] + k.high[1]) / (k.wide[0] + k.wide[1]) },
      ...(k.moves && { pace: Math.min(k.moves, 9), awake: k.awake, together: k.together }),
      ...(k.months && (shape === 'broadleaf' || k.id === 'siberian-larch') && { months: k.months }),
    };
  }
  return looks;
}

/** The same line with fewer points, none of them further than `off` metres from where it ran. */
function plainer(line: readonly LonLat[], off: number): readonly LonLat[] {
  const [a, b] = [line[0]!, line[line.length - 1]!];
  const [kx, ky] = [111_320 * Math.cos((HERE[1] * Math.PI) / 180), 111_320];
  const [dx, dy] = [(b[0] - a[0]) * kx, (b[1] - a[1]) * ky];
  let [far, at] = [off, -1];
  for (let i = 1; i < line.length - 1; i++) {
    const [x, y] = [(line[i]![0] - a[0]) * kx, (line[i]![1] - a[1]) * ky];
    const u = Math.min(1, Math.max(0, (x * dx + y * dy) / Math.max(dx * dx + dy * dy, 1)));
    const d = Math.hypot(x - dx * u, y - dy * u);
    if (d > far) [far, at] = [d, i];
  }
  if (at < 0) return [a, b];
  return [...plainer(line.slice(0, at + 1), off).slice(0, -1), ...plainer(line.slice(at), off)];
}
/** How far the nearest point of a line is from the town, in metres. What is far off can be drawn with less care. */
const near = (line: readonly LonLat[]): number =>
  111_320 * Math.min(...line.map((p) => Math.hypot((p[0] - HERE[0]) * 0.77, p[1] - HERE[1])));
const lengthened = (id: string, along: readonly LonLat[]): readonly LonLat[] =>
  id === 'delaware-river-1' ? [...ABOVE, ...along] : along;

/** Leaves out what nobody can draw yet. */
type Holder = { readonly patches: readonly { readonly holds: readonly { readonly kind: string }[] }[] };
const drawnOnly = <S extends Holder>(s: S, looks: Looks): S => ({
  ...s,
  patches: s.patches.map((p) => ({ ...p, holds: p.holds.filter((h) => looks[h.kind]) })),
});

export interface Read extends Tables {
  readonly people: People;
  readonly looks: Looks;
}
/** They are read as files, so that the page and both workers have the same ones and nothing comes twice. */
export async function fromFile<T>(url: string): Promise<T> {
  return (await fetch(url)).json();
}
// what the tables say is checked where they are written, by tools/nature/check.ts
export async function read(): Promise<Read> {
  const [own, all, land, lived, common, many] = await Promise.all([
    fromFile<Tables['settings']>(settings),
    fromFile<readonly Kind[]>(kinds),
    fromFile<Tables['zones']>(zones),
    fromFile<People['livings']>(livings),
    fromFile<People['ways']>(ways),
    fromFile<People['totals']>(totals),
  ]);
  const people = { livings: lived, ways: common, totals: many, kinds: all };
  return { settings: own, kinds: all, zones: land, people, looks: looksOf(all) };
}

/** The settings with only what can be drawn, and with lines that the ground can draw. */
export const drawn = (t: Read): Tables => ({
  ...t,
  settings: t.settings.map((s) => ({
    ...drawnOnly(s, t.looks),
    lines: (s.lines ?? []).map((l) => ({
      ...l,
      along: plainer(lengthened(l.id, l.along), 45 + 0.012 * near(l.along)),
    })),
  })),
});

/** How high the land really lies. */
async function highland(): Promise<ReturnType<typeof heightsOf>> {
  const [how, greys, some] = await Promise.all([
    fromFile<Scale>(scale),
    fetch(picture).then((r) => r.arrayBuffer()),
    fromFile<Lines>(lines),
  ]);
  return heightsOf(how, (await greyOf(new Uint8Array(greys))).grey, some);
}

/** Which parts of the Earth have a fine shore, and one square of it. A shore stays as it is, so none is ever asked for twice. */
export const shoreMap = (): Promise<CoastMap> => fromFile<CoastMap>(coastMap);
/** Another number whenever they have been made anew. */
const made = [...coastMap].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7).toString(36);
export async function shoreIn(row: number, column: number): Promise<CoastSquare> {
  const url = `${import.meta.env.BASE_URL}coasts/${row}-${column}.json?${made}`;
  return (await fetch(url, { cache: 'force-cache' })).json();
}
/** The lakes that have a name, how salt they are, and since when those are there that people have made. */
export const lakeNames = (): Promise<readonly Lake[]> => fromFile<readonly Lake[]>(lakes);

/** Where the land lay before the ice ages. It is large, and only read when somebody goes so far back. */
export const older = (): Promise<Ages> => fromFile<Ages>(ages);

/** The cities that are known, by their numbers. The ground is grown from the same list. */
export const cityList = (): Promise<Cities> => fromFile<Cities>(cities);

/** The rules that the whole Earth is grown from. */
export async function rules(): Promise<Nature> {
  const [t, shores, map, named, heights, streams, built] = await Promise.all([
    read(),
    fromFile<Coasts>(coasts),
    shoreMap(),
    lakeNames(),
    highland(),
    fromFile<GreatRivers>(rivers),
    cityList(),
  ]);
  const own = {
    ...{ coasts: shores, fine: { ...map, read: shoreIn }, lakes: named },
    ...{ people: t.people, heights, rivers: riversOf(streams), towns: townsOf(built) },
  };
  const all = (more?: Ages): Nature => {
    const nature = wholeEarth(drawn(t), { ...own, ...(more && { ages: more }) });
    const late = nature.late!;
    // how many houses there were follows from the people in them, so nothing may be left out before those are counted
    return { ...nature, late: { ...late, made: (n) => late.made(n).map((s) => drawnOnly(s, t.looks)) } };
  };
  return { ...all(), older: { before: OLDER, read: async () => all(await older()) } };
}
