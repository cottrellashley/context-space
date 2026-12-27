import '@hkp/look/tokens.css';
import '@hkp/look/faces.css';
import '@hkp/minimap/style.css';
import '@hkp/pages/style.css';
import './style.css';
import { fieldOf, inCircle, isRule, ruleOf, subjects } from '@hkp/border';
import { clamp } from '@hkp/engine';
import tokens from '@hkp/look/tokens.json';
import { ideas, MindLand } from '@hkp/mind';
import { MiniMap, type World } from '@hkp/minimap';
import { SidePage } from '@hkp/pages';
import { subjectOf as subjectWith, under } from '@hkp/portals';
import type { Inside, Now } from '../../universe/src/inside.ts';
import { kindsAt, leans, mathematics, minds, nearestTo, thereAt } from '../../universe/src/kinds.ts';
import { places } from '../../universe/src/places.ts';
import { plainPage } from '../../universe/src/plain.ts';
import { Site } from '../../universe/src/site.ts';
import { NOW, SECOND, Tape } from '../../universe/src/tape.ts';
import { inMind, ofMind, placeFor, subjectOf } from '../../universe/src/together.ts';
import { universe as atlas } from '../../universe/src/universe.ts';
import { el, write } from './el.ts';
import { Floor, roomFor, standsAt } from './floor.ts';
import { lifeOf, type Moment, records } from './moments.ts';
import { DEEP, EventPage } from './page.ts';

const $ = <T extends HTMLElement = HTMLElement>(q: string): T => document.querySelector<T>(q)!;
const root = document.documentElement;
const stage = $('#stage');

// ----------------------------------------------------------------------------------------------------------- the surface
const kept = localStorage.getItem('ts.surface.v1');
root.dataset.surface = kept ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'board' : 'paper');
const isDark = (): boolean => root.dataset.surface === 'board';
function turnSurface(): void {
  root.dataset.surface = isDark() ? 'paper' : 'board';
  localStorage.setItem('ts.surface.v1', root.dataset.surface);
  inside?.surface(isDark());
  land.setDark(isDark());
  site.wear();
}
$('#surface').addEventListener('click', turnSurface);

// ---------------------------------------------------------------------------------------------------------- the universe
/** The universe that is there already, in a frame, without anything round it. */
const frame = el('iframe');
frame.title = 'The universe';
frame.src = `/universe/?inside${location.hash.startsWith('#pages/') ? '' : location.hash}`;
$('#matter').append(frame);
let inside: Inside | undefined;
let now: Now | undefined;

/** Which world the reader touched last. It has more of the screen, and the page is about what is in it. */
let last: 'matter' | 'mind' = 'matter';
/** What the reader looks at in the mind. */
let thought: string | undefined;
let folded = false;

function touch(world: 'matter' | 'mind'): void {
  if (last === world) return;
  last = world;
  lay();
}
function goTo(id: string, year?: number): void {
  side.turn(undefined);
  touch('matter');
  inside?.goTo(id, year);
}
/** The hill in the land of ideas for something: the idea itself, or the one that lies beside a subject. */
const hillOf = (id: string): string | undefined =>
  (
    ideas.find((i) => i.id === id) ??
    ideas.find((i) => i.beside === id) ??
    ideas.find((i) => i.id === FIELDS[id])
  )?.id;
/** The fields of study, by the names that they have in the land. */
const FIELDS: Readonly<Record<string, string>> = { arts: 'art', society: 'politics' };
/** The subject of study that an idea lies beside, for its place on the small map. */
const besideOf = (id: string): string => ideas.find((i) => i.id === id)?.beside ?? id;

function think(id: string, came?: { place: string; at: readonly [number, number] }): void {
  side.turn(undefined);
  last = 'mind';
  const asset = records.get(id);
  const hill = hillOf(id) ?? (asset && hillOf(subjectOf(id, asset.tags) ?? ''));
  const shut = $('#mind').hidden;
  $('#mind').hidden = false;
  lay();
  if (hill) {
    const here = shut && now?.object === 'earth' && now.across < 2e7 ? inside!.universe.state.at : undefined;
    const from = came ?? (here && { place: placeName(), at: [here[0], here[1]] as const });
    land.open(hill, NOW - (now?.ago ?? 0), from);
  } else land.home();
  thought = id;
  colour(hill);
}
/** What the Earth was coloured for before an idea did it. */
let plainly: string | undefined;
/** The Earth shows where an idea holds, for as long as the idea is open beside it. */
function colour(idea: string | undefined): void {
  const u = inside?.universe;
  if (!u || now?.object !== 'earth' || now.ago > 1e4) return;
  const lens = (under(idea ?? '') ?? subjectWith(idea))?.id;
  if (lens === undefined) return;
  plainly ??= u.state.lens;
  const picked = under(idea ?? '') ? idea! : null;
  if (u.state.lens !== lens || (u.state.picked ?? null) !== picked) u.go({ lens, picked });
}
function uncolour(): void {
  const u = inside?.universe;
  if (plainly !== undefined && u) u.go({ lens: plainly, picked: null });
  plainly = undefined;
}
const placeName = (): string => (now ? nestOf(now).at(-1)!.name.replace('near ', '') : '');
/** The mind opens at the idea nearest to what is in view, or on the whole land where no hill stands for it. */
function openMind(): void {
  const id = DEEP[now?.type ?? ''] ?? (now && subjectOf(now.with, atlas.asset(now.with)?.tags));
  if (id !== undefined && hillOf(id)) {
    think(id);
    return;
  }
  side.turn(undefined);
  thought = undefined;
  last = 'mind';
  $('#mind').hidden = false;
  land.home();
  lay();
}
function closeMind(): void {
  land.close();
  $('#mind').hidden = true;
  last = 'matter';
  lay();
  uncolour();
}

// -------------------------------------------------------------------------------------------------------------- the mind
const land = new MindLand({
  ideas,
  onPick: (idea) => {
    thought = idea;
    touch('mind');
    colour(idea);
  },
  onGoTo: ({ idea, at, date }) => {
    touch('matter');
    inside?.universe.go({
      object: 'earth',
      at: [at[0], at[1]],
      across: 3e6,
      year: date,
      running: false,
      picked: under(idea) ? idea : null,
    });
  },
  onTouch: () => touch('mind'),
});
land.setDark(isDark());
$('#mind').append(land.root);
$('#cross').addEventListener('click', () => {
  if (!$('#mind').hidden) closeMind();
  else openMind();
});

// -------------------------------------------------------------------------------------------------------------- the page
const page = new EventPage($('#page'), {
  goTo,
  moment: (m: Moment) => {
    touch('matter');
    if (m.go) inside?.goTo(m.go, NOW - m.ago);
    else inside?.date(m.ago, false);
  },
  date: (ago) => inside?.date(ago, true),
  scale: (across) => {
    touch('matter');
    inside?.scale(across);
  },
  goBack: (at, year) => {
    touch('matter');
    inside?.universe.go({
      ...{ object: 'earth', at: [at[0], at[1]], across: 3e6, year, running: false },
      picked: thought !== undefined && under(thought) ? thought : null,
    });
  },
  think,
  read: (id) => side.turn(id),
  lesson: (id) => site.open(`plate-${id}`),
  written: (id) => side.has(id),
  plain: plainPage,
  subjectOf: (id) => subjectOf(id, atlas.asset(id)?.tags),
  placeOf: placeFor,
});
/** A page that somebody wrote lies over the one that is made, and can grow over the worlds. */
const side = new SidePage(stage, {
  go: (id, t) => goTo(id, t === undefined ? undefined : NOW - t),
  page: (id) => side.turn(id),
  read: plainPage,
  here: () => undefined,
  find: () => [],
});
$('#fold').addEventListener('click', () => {
  folded = !folded;
  lay();
});

/** The whole site, with every plate and lesson. It opens over everything, and the small map goes to its corner. */
const site = new Site(stage, {
  surface: turnSurface,
  turned: () => {},
  more: (words) =>
    records
      .search(words)
      .slice(0, 6)
      .map((e) => ({
        title: e.name,
        sub: records.tags[e.tags?.[0] ?? '']?.name ?? '',
        go: () => {
          site.close();
          goTo(e.id);
        },
      })),
});
const first = Site.read(location.hash);
if (first) site.open(first, true);
addEventListener('popstate', () => {
  const to = Site.read(location.hash);
  if (to) site.open(to, true);
  else site.close(true);
});

// --------------------------------------------------------------------------------------------------------------- the map
function worldOf(id: string): World {
  const own = ofMind(id);
  if (own === undefined) return 'matter';
  return isRule(own) || (fieldOf(own)?.id === 'mathematics' && own !== 'mathematics') ? 'maths' : 'mind';
}
/** A date that is asked for on the map moves everything on the screen. */
const map = new MiniMap($('#mini'), {
  ...{ fields: minds, subjects: mathematics, links: leans, kinds: kindsAt, nearest: nearestTo },
  pick: (id) => {
    const own = ofMind(id);
    if (site.view && own && subjects.has(own)) {
      site.open(`plates--${own}`);
      return;
    }
    site.close();
    if (own !== undefined) think(own);
    else goTo(id, id in places || thereAt(id, now?.ago ?? 0) ? NOW - (now?.ago ?? 0) : undefined);
  },
  date: (ago, atOnce) => inside?.date(ago, atOnce),
  size: (across) => {
    touch('matter');
    inside?.scale(across);
  },
});
const floor = new Floor($<HTMLCanvasElement>('#floor'), (ago) => inside?.date(ago, true));

// ------------------------------------------------------------------------------------------------------------ the layout
const PAGE = 384;
const FOOT = 84;
let [shares, wide] = [{ matter: 1, mind: 0 }, PAGE];
let mapScale = 0.94;
function lay(): void {
  const { clientWidth: w, clientHeight: h } = stage;
  wide = Math.max(folded ? 0 : PAGE, side.room.right);
  const room = w - wide;
  const both = !$('#mind').hidden;
  shares = !both
    ? { matter: 1, mind: 0 }
    : last === 'mind'
      ? { matter: 0.4, mind: 0.6 }
      : { matter: 0.6, mind: 0.4 };
  stage.style.setProperty('--page', `${wide}px`);
  stage.style.setProperty('--matter', `${room * shares.matter}px`);
  stage.style.setProperty('--mind', `${room * shares.mind}px`);
  stage.dataset.both = String(both);
  stage.dataset.last = last;
  mapScale = clamp((h - 260) / 560, 0.85, both ? 0.86 : 0.98);
  $('#cross').textContent = both ? 'Close the mind' : 'Open the mind';
  $('#fold').textContent = folded ? 'Read about it' : 'Fold away';
  $('#page').inert = folded;
}
addEventListener('resize', lay);

/** What the view is inside of, from the widest to the closest. Each can be gone back to. */
function nestOf(n: Now): { name: string; go: () => void }[] {
  const out: { name: string; go: () => void }[] = [];
  const put = (id: string, name: string): void => {
    // what has not been made yet is not anywhere
    if (id !== 'universe' && !thereAt(id, n.ago)) return;
    out.push({ name, go: () => goTo(id) });
  };
  put('universe', 'The universe');
  if (n.object === 'universe') return out;
  put('galaxy', 'the Milky Way');
  if (n.object === 'galaxy') return out;
  const near = atlas.objects[n.object]?.within;
  if (near && near !== 'galaxy' && near !== 'universe') put('solar-system', 'the Solar System');
  if (n.object === 'moon') put('earth', 'the Earth');
  if (n.object !== 'solar-system')
    put(n.object, (places[n.object as keyof typeof places]?.name ?? n.object).replace(/^The /, 'the '));
  if (n.object === 'earth' && n.across < 3e6 && n.ago < 5000) {
    const [lon, lat] = inside!.universe.state.at;
    const by = records.all
      .filter((e) => e.type === 'place')
      .flatMap((e) => {
        const p = atlas.where(e.id, NOW - n.ago);
        return p
          ? [
              {
                e,
                d:
                  (e.tags?.includes('city') ? 0.3 : 1) *
                  Math.hypot((p[0] - lon) * Math.cos((lat * Math.PI) / 180), p[1] - lat) *
                  111e3,
              },
            ]
          : [];
      })
      .sort((a, b) => a.d - b.d)[0];
    if (by && by.d < Math.max(6e4, n.across * 0.5))
      out.push({ name: `near ${by.e.name}`, go: () => goTo(by.e.id, NOW - n.ago) });
  }
  if (n.type === 'cells') out.push({ name: 'inside a living thing', go: () => {} });
  if (n.type === 'particles') out.push({ name: 'inside an atom', go: () => {} });
  return out;
}
let nested = '';
/** The idea or the subject that the Earth is coloured for. */
function ideaIn(): string | undefined {
  const { picked, lens } = inside!.universe.state;
  return under(picked ?? '') ? picked : now?.object === 'earth' ? subjectWith(lens)?.id : undefined;
}
/** What the page is about: the thing that the reader is with, or the object, where that thing is not there at this date. */
function aboutOf(n: Now): string {
  const life = lifeOf(atlas.asset(n.with), n.with);
  // an idea lies in the land beside it, and here it is told of what it does to the Earth
  if (under(n.with)) return n.object;
  // nobody has a story of their own long before they were born
  return life && (n.ago > life.from + 1 || n.ago < life.to - 1) ? n.object : n.with;
}
function drawNest(n: Now): void {
  // the widest are left out where there are too many, because one can always go out from the next
  const list = nestOf(n).slice(shares.mind ? -3 : -4);
  const key = list.map((x) => x.name).join();
  if (key === nested) return;
  nested = key;
  $('#nest').replaceChildren(
    ...list.map((x, i) => {
      const b = el('button', '', x.name);
      b.type = 'button';
      if (i === list.length - 1) b.setAttribute('aria-current', 'location');
      b.addEventListener('click', x.go);
      return b;
    }),
  );
}

// ------------------------------------------------------------------------------------------------------- the line of time
const tapeAt = $<HTMLCanvasElement>('#tape');
const tape = new Tape(tapeAt);
let tug: number | undefined;
let ran = false;
tapeAt.addEventListener('pointerdown', (e) => {
  if (!inside || !now) return;
  tapeAt.setPointerCapture(e.pointerId);
  [tug, ran] = [e.clientX, now.running];
  inside.run(false);
});
tapeAt.addEventListener('pointermove', (e) => {
  if (tug === undefined) return;
  inside?.nudge((e.clientX - tug) / SECOND);
  tug = e.clientX;
});
const letGo = (): void => {
  if (tug !== undefined) inside?.run(ran);
  tug = undefined;
};
tapeAt.addEventListener('pointerup', letGo);
tapeAt.addEventListener('pointercancel', letGo);
$('#run').addEventListener('click', () => inside?.run());
addEventListener('keydown', (e) => {
  if (site.view || (e.target as Element).matches('input, textarea')) return;
  if (document.activeElement === tapeAt && (e.key === 'ArrowLeft' || e.key === 'ArrowRight'))
    inside?.nudge(e.key === 'ArrowLeft' ? 0.5 : -0.5);
  else if (e.key === ' ' && document.activeElement?.tagName !== 'BUTTON') inside?.run();
  else return;
  e.preventDefault();
});

// --------------------------------------------------------------------------------------------------------------- the beat
/** The map stands at the bottom right of the universe, and on the line between the two worlds when both are there. */
function layMap(ago: number): void {
  const { clientWidth: w, clientHeight: h } = stage;
  const { slot } = site;
  $('#floor').hidden = !!slot || !!site.view;
  $('#nest').hidden = !!slot || !!site.view;
  if (slot) {
    map.room = { where: 'page', full: 330, rest: slot.rest, top: slot.top, right: slot.right, foot: 0 };
    return;
  }
  const { w: mw, h: mh } = roomFor(mapScale);
  const line = (w - wide) * shares.matter;
  const x = shares.mind ? line - mw * 0.76 : line - mw - 20;
  const y = h - FOOT - mh - 40;
  $('#floor').style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  $('#nest').style.transform = `translate(${x.toFixed(1)}px, ${(y + mh - 1).toFixed(1)}px)`;
  $('#nest').style.width = `${shares.mind ? line - x - 8 : mw}px`;
  inside?.cover(shares.mind ? line * 0.22 : mw * 0.9);
  const [dx, dy] = standsAt(ago);
  const full = 330 * mapScale;
  map.room = {
    ...{ where: 'stage', full, rest: full, bare: true },
    right: x + dx + full,
    foot: y + dy + 306 * mapScale,
  };
}
let before = 0;
let slow = 0;
let address = '';
function beat(t: number): void {
  requestAnimationFrame(beat);
  const dt = Math.min(0.1, (t - before) / 1000);
  before = t;
  if (!inside) {
    const w = frame.contentWindow;
    if (!w?.inside) return;
    inside = w.inside;
    inside.surface(isDark());
    inside.ontouch = () => touch('matter');
    inside.onidea = think;
    stage.dataset.ready = 'true';
  }
  const n = inside.now();
  now = n;
  const dark = isDark();
  const inks = tokens[dark ? 'board' : 'paper'];
  const dpr = Math.min(devicePixelRatio || 1, 2);
  layMap(n.ago);
  const reads = site.view?.subject;
  const on = (id: string): string => {
    const rule = isRule(id) ? ruleOf(id) : undefined;
    return rule && !inCircle(rule) ? inMind('mathematics') : inMind(id);
  };
  const inThought = site.view ? reads : last === 'mind' ? thought : undefined;
  const minded = shares.mind ? thought : undefined;
  const both = [inThought, minded].flatMap((own) => {
    if (!own) return [];
    const id = besideOf(own);
    return [on(id), on(fieldOf(id)?.id ?? id)];
  });
  // the mark stands at the subject that the idea belongs to: the land and the small map are not laid out alike
  const beside = minded && ofMind(on(besideOf(minded)));
  const field =
    beside &&
    beside !== 'mathematics' &&
    (minds.find((f) => f.id === beside) ??
      minds.find((f) => f.id === fieldOf(besideOf(minded))?.id) ??
      mathematics.find((f) => f.id === beside));
  map.show({
    at: site.view
      ? both
      : [
          under(inside.universe.state.picked ?? '') ? '' : (inside.universe.state.picked ?? ''),
          inside.universe.state.track ?? '',
          n.object,
          ...both,
        ],
    ...{ across: n.across, ago: Math.max(0, n.ago), say: n.say, dark, dt },
    on: site.view ? undefined : n.type,
    world: inThought
      ? worldOf(inMind(besideOf(inThought)))
      : last === 'mind' && !site.view
        ? 'mind'
        : 'matter',
    ...(field && !site.view && { thought: { at: [field.at[0], field.at[1] + 0.07], wide: 0.2 } }),
  });
  const asset = atlas.asset(n.with);
  const life = lifeOf(asset, n.with);
  const colours = { ...inks, mind: inks['sx-mind-line'] };
  if (!site.view)
    floor.draw({
      ...{ ago: Math.max(0, n.ago), across: n.across, scale: mapScale, dpr, inks: colours },
      life: life && { ...life, size: Math.log10(sizeOf(n.with, asset?.across ?? n.across)) },
    });
  tape.draw({
    ...{ line: inside.line, ago: n.ago, first: inside.youngest(), last: 1.3787e10, marks: [] },
    ...{ speed: (a: number) => inside!.speedAt(a), ink: inks.ink, muted: inks['ink-2'], hi: inks.hi, dpr },
  });
  write($('#when b'), n.say);
  write($('#when span'), n.running ? n.speed : 'Time is held');
  write($('#run'), n.running ? 'Hold time' : 'Let time run');
  side.show({ ago: n.ago, dark, dt });
  if (Math.abs(Math.max(folded ? 0 : PAGE, side.room.right) - wide) > 1) lay();
  land.setDate(NOW - n.ago);
  slow -= dt;
  if (slow > 0 || site.view) return;
  slow = 0.12;
  drawNest(n);
  if (last === 'mind' && thought !== undefined) page.idea(thought, NOW - n.ago);
  else if (last === 'mind') page.shore();
  else {
    const nest = nestOf(n);
    page.event({
      ...{ id: aboutOf(n), name: n.name, say: n.told, object: n.object, ago: n.ago, date: said(n.say) },
      ...{
        across: n.across,
        place: said(nest.at(-1)!.name),
        seen: inside.seen(),
        going: n.going,
        type: n.type,
        idea: ideaIn(),
      },
    });
  }
  const link = inside.universe.address;
  if (link === address || n.going) return;
  address = link;
  history.replaceState(history.state, '', link);
}
const said = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
/** How large a thing is, for its place on the floor of the map. */
function sizeOf(id: string, else_: number): number {
  const p = places[id as keyof typeof places];
  return p?.radius ? p.radius * 2 : (records.get(id)?.size ?? clamp(else_ * 0.1, 1, 1e27));
}
lay();
requestAnimationFrame(beat);
/** For looking at a moment without waiting for it. */
Object.assign(window, {
  screen_: {
    think,
    goTo,
    closeMind,
    get inside() {
      return inside;
    },
  },
});
