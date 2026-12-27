import { type Fit, fits, HOME, type Moment } from './assets.ts';
import { cometSay, MADE } from './comet.ts';
import { moments, say } from './data.ts';
import { FIRST_STATE, PEOPLE } from './earth.ts';
import { called, own } from './kin.ts';
import { type PlaceId, places } from './places.ts';
import { isStar, lives, sayOf } from './stars.ts';
import { storySay, type WorldId } from './worlds.ts';

/** What the head of the page says, and where in the universe it says it. The first that fits is used. */
interface Telling extends Fit {
  readonly name: string;
  readonly say: string | ((s: Moment) => string);
}
const FAR = Number.POSITIVE_INFINITY;
const NOT_YET = 'It has not been made yet.';
const planet = (id: PlaceId, name: string, born: number, rows: readonly Telling[]): Telling[] => {
  const here = { with: [id], high: [0, Math.max(3e8, places[id].radius * 12)] as const };
  return [{ ...here, when: [FAR, born], name, say: NOT_YET }, ...rows.map((r) => ({ ...here, ...r }))];
};
const world = (id: WorldId, name: string, born: number): Telling[] =>
  planet(id, name, born, [{ name, say: (s) => storySay(id, s.ago) }]);
const milkyWay: readonly Telling[] = [
  { when: [FAR, 1.36e10], name: 'The Milky Way', say: NOT_YET },
  {
    with: HOME,
    when: [9e9, 4.62e9],
    name: 'The Milky Way',
    say: 'The Sun and the Earth have not been made yet.',
  },
  { name: 'The Milky Way', say: (s) => say(moments.galaxy, s.ago, 1e8) },
];

const tellings: readonly Telling[] = [
  {
    high: [7e22, FAR],
    name: 'The universe',
    say: (s) => say(moments.universe, s.ago, 2e8) || 'Each stroke is a galaxy.',
  },
  ...milkyWay.map((t) => ({ ...t, high: [2e18, FAR] as const })),
  ...milkyWay.filter((t) => !t.with).map((t) => ({ ...t, with: ['galaxy'] as const })),
  {
    with: ['sagittarius-a'],
    high: [3e12, FAR],
    when: [FAR, 6e6],
    name: 'Sagittarius A*',
    say: 'A black hole in the middle of the galaxy. The stars near it now are too young to be there yet.',
  },
  {
    with: ['sagittarius-a'],
    high: [3e12, FAR],
    name: 'Sagittarius A*',
    say: 'A black hole as heavy as four million Suns. Each path has been measured.',
  },
  {
    with: ['sagittarius-a'],
    name: 'Sagittarius A*',
    say: 'Its pull bends light, so the far side of the ring of gas is seen above the hole. The gas is drawn thinner than it is.',
  },
  { with: ['sun'], when: [4.5665e9, -FAR], name: 'The Sun', say: (s) => sayOf('sun', s.ago) },
  {
    with: ['exoplanet'],
    name: 'A small red star',
    say: 'One of its planets is held here.',
  },
  {
    with: ['comet'],
    high: [0, 1e15],
    when: [MADE, -FAR],
    name: 'Halley’s Comet',
    say: (s) =>
      s.high > 1e11 && s.ago < 39 && s.ago > -100
        ? s.ago > 2.4
          ? 'It is on its way out again, past Neptune.'
          : s.ago > -35.57
            ? 'It is on its way back, and will be here in July 2061.'
            : 'It has been here, and goes out again.'
        : cometSay(s.ago),
  },
  { with: HOME, when: [FAR, 4.6e9], name: 'Empty space', say: 'The Sun has not been made yet.' },
  ...world('moon', 'The Moon', 4.5e9),
  ...world('venus', 'Venus', 4.55e9),
  ...world('mars', 'Mars', 4.56e9),
  ...world('mercury', 'Mercury', 4.55e9),
  ...world('jupiter', 'Jupiter', 4.5671e9),
  ...world('saturn', 'Saturn', 4.5665e9),
  ...world('uranus', 'Uranus', 4.566e9),
  ...world('neptune', 'Neptune', 4.566e9),
  ...planet('earth', 'The Earth', 4.567e9, [
    {
      when: [PEOPLE, FIRST_STATE],
      states: true,
      name: 'The Earth',
      say: 'People begin to farm. Each small mark is land that is ploughed or grazed.',
    },
    {
      when: [FIRST_STATE, -FAR],
      states: true,
      name: 'The Earth',
      say: 'States come and go. Historians dispute many of these borders.',
    },
    // through a lens without states there is nothing to add to what is on the ground
    { when: [FIRST_STATE, -FAR], name: 'The Earth', say: '' },
    {
      when: [4.3e9, 1.8e9],
      name: 'The Earth',
      say: (s) => `${say(moments.earth, s.ago, 2e7)} Nobody knows where the land lay this long ago.`.trim(),
    },
    { name: 'The Earth', say: (s) => say(moments.earth, s.ago, Math.min(2e7, s.ago * 0.1)) },
  ]),
  {
    with: ['earth', 'moon'],
    high: [0, 5e10],
    when: [4.3e9, -1e5],
    name: 'The Earth and the Moon',
    say: 'The distances are true.',
  },
  { when: [-1e5, -FAR], name: 'The Solar System', say: (s) => sayOf('sun', s.ago) },
  { when: [FAR, 4.3e9], name: 'The Solar System', say: (s) => say(moments.sun, s.ago, 1e5) },
  {
    name: 'The Solar System',
    say: 'The distances are true. The planets are too small to see, so each is drawn as a dot.',
  },
];
/** A star may be another of its kind at another date, so what is said of it is not known until it is asked for. */
function ofKin(s: Moment): { readonly name: string; readonly say: string } | undefined {
  const { at, ago, high } = s;
  if (at === 'sun' || high > 2e18) return undefined;
  if (isStar(at)) return { name: called(at), say: ago >= lives[at].born ? NOT_YET : sayOf(at, ago) };
  if (at !== 'exoplanet' || high > Math.max(3e8, places[at].radius * 12)) return undefined;
  return { name: called(at), say: own(at, ago) >= 7.6e9 ? NOT_YET : storySay(at, ago) };
}
export function telling(s: Moment): { readonly name: string; readonly say: string } {
  const kin = ofKin(s);
  if (kin) return kin;
  const t = tellings.find((x) => fits(x, s))!;
  return { name: t.name, say: typeof t.say === 'string' ? t.say : t.say(s) };
}
