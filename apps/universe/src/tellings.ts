import { type Fit, fits, HOME, type Moment } from './assets.ts';
import { moments, say } from './data.ts';
import { FIRST_STATE, PEOPLE } from './earth.ts';
import type { PlaceId } from './places.ts';
import { isStar, lives, sayOf } from './stars.ts';

/** What the head of the page says, and where in the universe it says it. The first that fits is used. */
interface Telling extends Fit {
  readonly name: string;
  readonly say: string | ((s: Moment) => string);
}
const FAR = Number.POSITIVE_INFINITY;
const NOT_YET = 'It has not been made yet.';
const planet = (id: PlaceId, name: string, born: number, rows: readonly Telling[]): Telling[] => {
  const here = { with: [id], high: [0, 3e8] as const };
  return [{ ...here, when: [FAR, born], name, say: NOT_YET }, ...rows.map((r) => ({ ...here, ...r }))];
};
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
    with: ['black-hole'],
    high: [3e12, FAR],
    when: [FAR, 6e6],
    name: 'Sagittarius A*',
    say: 'A black hole in the middle of the galaxy. The stars near it now are too young to be there yet.',
  },
  {
    with: ['black-hole'],
    high: [3e12, FAR],
    name: 'Sagittarius A*',
    say: 'A black hole as heavy as four million Suns. Each path has been measured.',
  },
  {
    with: ['black-hole'],
    name: 'Sagittarius A*',
    say: 'Its pull bends light, so the far side of the ring of gas is seen above the hole. The gas is drawn thinner than it is.',
  },
  ...Object.entries(lives).flatMap(([id, l]): Telling[] => {
    if (!isStar(id as PlaceId)) return [];
    const star = id as keyof typeof lives;
    if (star === 'sun')
      return [{ with: ['sun'], when: [4.5665e9, -FAR], name: l.name, say: (s) => sayOf(star, s.ago) }];
    return [
      { with: [star], when: [FAR, l.born], name: l.name, say: NOT_YET },
      { with: [star], name: l.name, say: (s) => sayOf(star, s.ago) },
    ];
  }),
  ...planet('exoplanet', 'TRAPPIST-1 e', 7.6e9, [
    {
      name: 'TRAPPIST-1 e',
      say: 'A planet about as large as the Earth, round another star. Nobody has seen its ground, so the drawing is left unfinished.',
    },
  ]),
  {
    with: ['exoplanet'],
    name: 'TRAPPIST-1',
    say: 'A small red star. One of its seven planets is held here.',
  },
  { with: HOME, when: [FAR, 4.6e9], name: 'Empty space', say: 'The Sun has not been made yet.' },
  ...planet('moon', 'The Moon', 4.5e9, [{ name: 'The Moon', say: '' }]),
  ...planet('venus', 'Venus', 4.55e9, [
    { when: [FAR, 4.44e9], name: 'Venus', say: 'Its ground is still melted.' },
    { name: 'Venus', say: 'Only its clouds can be seen. The ground below them is hot enough to melt lead.' },
  ]),
  ...planet('mars', 'Mars', 4.56e9, [
    { when: [FAR, 4.44e9], name: 'Mars', say: 'Its ground is still melted.' },
    { when: [4.44e9, 4.05e9], name: 'Mars', say: 'Rocks from the young Solar System strike it.' },
    {
      when: [4.05e9, 3.5e9],
      name: 'Mars',
      say: 'Rivers run on it. There may have been a sea in the north, and that is disputed.',
    },
    { when: [3.5e9, 3e9], name: 'Mars', say: 'Its air thins, and the water freezes or is lost.' },
    { name: 'Mars', say: 'A cold desert, with ice at the poles.' },
  ]),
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
export function telling(s: Moment): { readonly name: string; readonly say: string } {
  const t = tellings.find((x) => fits(x, s))!;
  return { name: t.name, say: typeof t.say === 'string' ? t.say : t.say(s) };
}
